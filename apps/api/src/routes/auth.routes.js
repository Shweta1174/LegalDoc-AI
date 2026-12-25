import argon2 from 'argon2'
import { randomBytes, randomUUID } from 'node:crypto'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { createOpaqueToken, hashToken, issueAccessToken } from '../auth/tokens.js'
import { withTransaction } from '../db/transaction.js'
import { createAuthenticate } from '../middleware/auth.js'

const passwordOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
}
const verificationTokenTtlMs = 30 * 60 * 1000
const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(1024),
})
const registrationSchema = z
  .object({
    fullName: z.string().trim().min(1).max(200),
    email: z.string().trim().email().max(254),
    password: z.string().min(8).max(1024),
    confirmPassword: z.string().min(1).max(1024),
  })
  .refine((body) => body.password === body.confirmPassword)
const verificationSchema = z.object({
  token: z.string().min(32).max(128),
})

class AuthError extends Error {
  constructor(statusCode, message) {
    super(message)
    this.statusCode = statusCode
  }
}

function limiter(limit) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_request, response) => {
      response.status(429).json({
        error: { message: 'Too many authentication attempts. Try again later.' },
      })
    },
  })
}

function normalizeEmail(email) {
  return email.trim().toLowerCase()
}

function cookieOptions(env, maxAge) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
    path: '/api/auth',
    maxAge,
  }
}

function requireAllowedOrigin(env) {
  const expectedOrigin = new URL(env.CORS_ORIGIN).origin
  return (request, response, next) => {
    const origin = request.get('origin')
    if (!origin || origin === 'null') {
      return response.status(403).json({ error: { message: 'Request origin is not allowed.' } })
    }

    try {
      if (new URL(origin).origin !== expectedOrigin) {
        return response.status(403).json({ error: { message: 'Request origin is not allowed.' } })
      }
    } catch {
      return response.status(403).json({ error: { message: 'Request origin is not allowed.' } })
    }
    return next()
  }
}

function makeOrganizationSlug() {
  return `personal-${randomBytes(8).toString('hex')}`
}

async function addRefreshSession(client, userId, familyId, env) {
  const token = createOpaqueToken()
  const expiresAt = new Date(
    Date.now() + env.AUTH_REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  )
  await client.query(
    `INSERT INTO auth_refresh_tokens
       (user_id, family_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [userId, familyId, hashToken(token), expiresAt],
  )
  return token
}

let dummyPasswordHashPromise
function getDummyPasswordHash() {
  dummyPasswordHashPromise ??= argon2.hash(
    randomBytes(32).toString('hex'),
    passwordOptions,
  )
  return dummyPasswordHashPromise
}

export function createAuthRouter({ pool, env }) {
  const router = Router()
  const authenticate = createAuthenticate({ pool, env })
  const csrfOrigin = requireAllowedOrigin(env)
  const refreshCookieName = 'legal_doc_refresh'

  router.post('/register', limiter(5), async (request, response, next) => {
    const parsed = registrationSchema.safeParse(request.body)
    if (!parsed.success) {
      return response.status(400).json({
        error: { message: 'Invalid registration details.' },
      })
    }

    const { fullName, password } = parsed.data
    const email = normalizeEmail(parsed.data.email)
    const passwordHash = await argon2.hash(password, passwordOptions)
    const verificationToken = createOpaqueToken()
    const verificationHash = hashToken(verificationToken)
    const expiresAt = new Date(Date.now() + verificationTokenTtlMs)

    try {
      await withTransaction(pool, async (client) => {
        const user = await client.query(
          `INSERT INTO users (email, password_hash, display_name, status)
           VALUES ($1, $2, $3, 'pending_verification')
           RETURNING id`,
          [email, passwordHash, fullName],
        )
        const id = user.rows[0].id
        const organization = await client.query(
          `INSERT INTO organizations (name, slug, created_by_user_id)
           VALUES ($1, $2, $3)
           RETURNING id`,
          [`${fullName}'s Organization`, makeOrganizationSlug(), id],
        )
        const organizationId = organization.rows[0].id
        await client.query(
          `INSERT INTO organization_memberships (organization_id, user_id, role)
           VALUES ($1, $2, 'owner')`,
          [organizationId, id],
        )
        const workspace = await client.query(
          `INSERT INTO workspaces (organization_id, name, slug, created_by_user_id)
           VALUES ($1, 'Personal Workspace', 'personal', $2)
           RETURNING id`,
          [organizationId, id],
        )
        await client.query(
          `INSERT INTO workspace_memberships
             (organization_id, workspace_id, user_id, role)
           VALUES ($1, $2, $3, 'manager')`,
          [organizationId, workspace.rows[0].id, id],
        )
        await client.query(
          `INSERT INTO auth_verification_tokens (user_id, token_hash, expires_at)
           VALUES ($1, $2, $3)`,
          [id, verificationHash, expiresAt],
        )
        return id
      })

      const body = {
        message: 'If the account can be registered, verification instructions will be provided.',
      }
      if (env.AUTH_DEV_VERIFICATION_ENABLED) {
        body.developmentVerificationToken = verificationToken
      }
      return response.status(202).json(body)
    } catch (error) {
      if (
        error.code === '23505' &&
        error.constraint === 'users_email_lower_uidx'
      ) {
        return response.status(202).json({
          message: 'If the account can be registered, verification instructions will be provided.',
        })
      }
      return next(error)
    }
  })

  router.post('/verify-email', limiter(10), async (request, response, next) => {
    const parsed = verificationSchema.safeParse(request.body)
    if (!parsed.success) {
      return response.status(400).json({
        error: { message: 'Verification token is invalid or expired.' },
      })
    }

    try {
      const verified = await withTransaction(pool, async (client) => {
        const token = await client.query(
          `SELECT t.id, t.user_id, t.expires_at, t.consumed_at, u.status
           FROM auth_verification_tokens t
           JOIN users u ON u.id = t.user_id
           WHERE t.token_hash = $1
           FOR UPDATE OF t, u`,
          [hashToken(parsed.data.token)],
        )
        const row = token.rows[0]
        if (
          !row ||
          row.consumed_at ||
          new Date(row.expires_at).getTime() <= Date.now() ||
          row.status !== 'pending_verification'
        ) {
          throw new AuthError(400, 'Verification token is invalid or expired.')
        }

        await client.query(
          `UPDATE auth_verification_tokens
           SET consumed_at = now()
           WHERE id = $1 AND consumed_at IS NULL`,
          [row.id],
        )
        const activation = await client.query(
          `UPDATE users
           SET status = 'active', email_verified_at = now(), updated_at = now()
           WHERE id = $1 AND status = 'pending_verification'
           RETURNING id`,
          [row.user_id],
        )
        if (activation.rowCount !== 1) {
          throw new AuthError(400, 'Verification token is invalid or expired.')
        }
        return true
      })
      if (!verified) {
        return response.status(400).json({
          error: { message: 'Verification token is invalid or expired.' },
        })
      }
      return response.status(200).json({ status: 'verified' })
    } catch (error) {
      if (error instanceof AuthError) {
        return response.status(error.statusCode).json({
          error: { message: error.message },
        })
      }
      return next(error)
    }
  })

  router.post('/login', limiter(10), async (request, response, next) => {
    const parsed = loginSchema.safeParse(request.body)
    if (!parsed.success) {
      return response.status(401).json({
        error: { message: 'Invalid email or password.' },
      })
    }

    try {
      const email = normalizeEmail(parsed.data.email)
      const result = await pool.query(
        `SELECT id, password_hash, status, email_verified_at
         FROM users WHERE email = $1`,
        [email],
      )
      const user = result.rows[0]
      const hash = user?.password_hash || (await getDummyPasswordHash())
      const passwordValid = await argon2.verify(hash, parsed.data.password)
      if (
        !user ||
        !passwordValid ||
        user.status !== 'active' ||
        !user.email_verified_at
      ) {
        return response.status(401).json({
          error: { message: 'Invalid email or password.' },
        })
      }

      const familyId = randomUUID()
      const accessToken = await issueAccessToken(user.id, env)
      const refreshToken = await withTransaction(pool, (client) =>
        addRefreshSession(client, user.id, familyId, env),
      )
      response.cookie(
        refreshCookieName,
        refreshToken,
        cookieOptions(
          env,
          env.AUTH_REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
        ),
      )
      return response.status(200).json({ accessToken })
    } catch (error) {
      return next(error)
    }
  })

  router.post(
    '/refresh',
    csrfOrigin,
    limiter(30),
    async (request, response, next) => {
      const presentedToken = request.cookies?.[refreshCookieName]
      if (!presentedToken) {
        return response.status(401).json({
          error: { message: 'Refresh session is invalid or expired.' },
        })
      }

      try {
        const rotated = await withTransaction(pool, async (client) => {
          const result = await client.query(
            `SELECT rt.id, rt.user_id, rt.family_id, rt.expires_at,
                    rt.used_at, rt.revoked_at, u.status, u.email_verified_at
             FROM auth_refresh_tokens rt
             JOIN users u ON u.id = rt.user_id
             WHERE rt.token_hash = $1
             FOR UPDATE OF rt, u`,
            [hashToken(presentedToken)],
          )
          const row = result.rows[0]
          if (!row) return null

          const expired = new Date(row.expires_at).getTime() <= Date.now()
          const unusable =
            row.used_at ||
            row.revoked_at ||
            expired ||
            row.status !== 'active' ||
            !row.email_verified_at
          if (unusable) {
            await client.query(
              `UPDATE auth_refresh_tokens
               SET revoked_at = COALESCE(revoked_at, now())
               WHERE family_id = $1 AND revoked_at IS NULL`,
              [row.family_id],
            )
            return null
          }

          const newToken = createOpaqueToken()
          const newTokenId = randomUUID()
          const newExpiresAt = new Date(
            Date.now() +
              env.AUTH_REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
          )
          const accessToken = await issueAccessToken(row.user_id, env)
          await client.query(
            `UPDATE auth_refresh_tokens SET used_at = now() WHERE id = $1`,
            [row.id],
          )
          await client.query(
            `INSERT INTO auth_refresh_tokens
               (id, user_id, family_id, token_hash, expires_at)
             VALUES ($1, $2, $3, $4, $5)`,
            [
              newTokenId,
              row.user_id,
              row.family_id,
              hashToken(newToken),
              newExpiresAt,
            ],
          )
          return { refreshToken: newToken, accessToken }
        })

        if (!rotated) {
          return response.status(401).json({
            error: { message: 'Refresh session is invalid or expired.' },
          })
        }
        response.cookie(
          refreshCookieName,
          rotated.refreshToken,
          cookieOptions(
            env,
            env.AUTH_REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
          ),
        )
        return response.status(200).json({ accessToken: rotated.accessToken })
      } catch (error) {
        return next(error)
      }
    },
  )

  router.post('/logout', csrfOrigin, limiter(30), async (request, response, next) => {
    const presentedToken = request.cookies?.[refreshCookieName]
    try {
      if (presentedToken) {
        await pool.query(
          `UPDATE auth_refresh_tokens
           SET revoked_at = COALESCE(revoked_at, now())
           WHERE family_id = (
             SELECT family_id FROM auth_refresh_tokens WHERE token_hash = $1
           )
           AND revoked_at IS NULL`,
          [hashToken(presentedToken)],
        )
      }
      response.clearCookie(refreshCookieName, cookieOptions(env))
      return response.status(204).end()
    } catch (error) {
      return next(error)
    }
  })

  router.get('/me', authenticate, async (request, response, next) => {
    try {
      const result = await pool.query(
        `SELECT id, email, display_name, status
         FROM users
         WHERE id = $1 AND status = 'active' AND email_verified_at IS NOT NULL`,
        [request.auth.userId],
      )
      if (result.rowCount !== 1) {
        return response.status(401).json({
          error: { message: 'Authentication required.' },
        })
      }
      return response.status(200).json({ user: result.rows[0] })
    } catch (error) {
      return next(error)
    }
  })

  return router
}

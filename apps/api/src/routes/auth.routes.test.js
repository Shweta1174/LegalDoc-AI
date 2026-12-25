import assert from 'node:assert/strict'
import argon2 from 'argon2'
import cookieParser from 'cookie-parser'
import express from 'express'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { hashToken } from '../auth/tokens.js'
import { createAuthRouter } from './auth.routes.js'

const env = {
  NODE_ENV: 'development',
  CORS_ORIGIN: 'http://localhost:5173',
  AUTH_ACCESS_TOKEN_SECRET: Buffer.alloc(32, 9).toString('base64url'),
  AUTH_ACCESS_TOKEN_ISSUER: 'legal-doc-api-test',
  AUTH_ACCESS_TOKEN_AUDIENCE: 'legal-doc-app-test',
  AUTH_ACCESS_TOKEN_TTL_SECONDS: 600,
  AUTH_REFRESH_TOKEN_TTL_DAYS: 30,
  AUTH_DEV_VERIFICATION_ENABLED: true,
}

function testApp(pool, config = env) {
  const app = express()
  app.use(express.json())
  app.use(cookieParser())
  app.use('/api/auth', createAuthRouter({ pool, env: config }))
  return app
}

async function withServer(app, callback) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    await callback(`http://127.0.0.1:${server.address().port}`)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

function registrationPool() {
  const calls = []
  const ids = {
    user: randomUUID(),
    organization: randomUUID(),
    workspace: randomUUID(),
  }
  return {
    calls,
    ids,
    async connect() {
      return {
        async query(sql, params = []) {
          calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params })
          if (sql.includes('INSERT INTO users')) {
            return { rowCount: 1, rows: [{ id: ids.user }] }
          }
          if (sql.includes('INSERT INTO organizations')) {
            return { rowCount: 1, rows: [{ id: ids.organization }] }
          }
          if (sql.includes('INSERT INTO workspaces')) {
            return { rowCount: 1, rows: [{ id: ids.workspace }] }
          }
          return { rowCount: 1, rows: [] }
        },
        release() {},
      }
    },
  }
}

test('registration creates the personal tenant in one transaction with an Argon2id hash', async () => {
  const pool = registrationPool()
  await withServer(testApp(pool), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Owner',
        email: 'Owner@Example.invalid',
        password: 'TestPassphrase42!',
        confirmPassword: 'TestPassphrase42!',
      }),
    })
    const body = await response.json()

    assert.equal(response.status, 202)
    assert.equal(typeof body.developmentVerificationToken, 'string')
    assert.equal(pool.calls[0].sql, 'BEGIN')
    assert.equal(pool.calls.at(-1).sql, 'COMMIT')
    const statements = pool.calls.map(({ sql }) => sql)
    assert.ok(statements.some((sql) => sql.includes('INSERT INTO organization_memberships')))
    assert.ok(statements.some((sql) => sql.includes('INSERT INTO workspace_memberships')))
    assert.ok(statements.some((sql) => sql.includes('INSERT INTO auth_verification_tokens')))
    const userInsert = pool.calls.find(({ sql }) => sql.includes('INSERT INTO users'))
    assert.equal(userInsert.params[0], 'owner@example.invalid')
    assert.match(userInsert.params[1], /^\$argon2id\$/)
    assert.equal(
      await argon2.verify(userInsert.params[1], 'TestPassphrase42!'),
      true,
    )
    assert.equal(userInsert.params.includes('TestPassphrase42!'), false)
    const verificationInsert = pool.calls.find(({ sql }) =>
      sql.includes('INSERT INTO auth_verification_tokens'),
    )
    assert.ok(Buffer.isBuffer(verificationInsert.params[1]))
    assert.equal(verificationInsert.params[1].length, 32)
    assert.equal(
      verificationInsert.params[1].equals(
        hashToken(body.developmentVerificationToken),
      ),
      true,
    )
  })
})

test('registration omits the development token when its setting is disabled', async () => {
  const pool = registrationPool()
  const disabledEnv = { ...env, AUTH_DEV_VERIFICATION_ENABLED: false }
  await withServer(testApp(pool, disabledEnv), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Private Developer',
        email: 'private@example.invalid',
        password: 'TestPassphrase42!',
        confirmPassword: 'TestPassphrase42!',
      }),
    })
    const body = await response.json()
    assert.equal(response.status, 202)
    assert.equal('developmentVerificationToken' in body, false)
  })
})

test('email verification cannot activate a suspended account', async () => {
  const queries = []
  const pool = {
    async connect() {
      return {
        async query(sql) {
          queries.push(sql.replace(/\s+/g, ' ').trim())
          if (sql.includes('FROM auth_verification_tokens')) {
            return {
              rowCount: 1,
              rows: [{
                id: randomUUID(),
                user_id: randomUUID(),
                expires_at: new Date(Date.now() + 60_000),
                consumed_at: null,
                status: 'suspended',
              }],
            }
          }
          return { rowCount: 1, rows: [] }
        },
        release() {},
      }
    },
  }

  await withServer(testApp(pool), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'x'.repeat(43) }),
    })
    assert.equal(response.status, 400)
    assert.equal(queries.some((sql) => sql.startsWith('UPDATE users')), false)
    assert.equal(queries.at(-1), 'ROLLBACK')
  })
})

test('expired email verification tokens cannot activate accounts', async () => {
  const queries = []
  const pool = {
    async connect() {
      return {
        async query(sql) {
          queries.push(sql.replace(/\s+/g, ' ').trim())
          if (sql.includes('FROM auth_verification_tokens')) {
            return {
              rowCount: 1,
              rows: [{
                id: randomUUID(),
                user_id: randomUUID(),
                expires_at: new Date(Date.now() - 1000),
                consumed_at: null,
                status: 'pending_verification',
              }],
            }
          }
          return { rowCount: 1, rows: [] }
        },
        release() {},
      }
    },
  }

  await withServer(testApp(pool), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'e'.repeat(43) }),
    })
    assert.equal(response.status, 400)
    assert.equal(queries.some((sql) => sql.startsWith('UPDATE users')), false)
    assert.equal(queries.at(-1), 'ROLLBACK')
  })
})

test('email verification activates a pending account once', async () => {
  const queries = []
  let consumedAt = null
  let status = 'pending_verification'
  const pool = {
    async connect() {
      return {
        async query(sql) {
          queries.push(sql.replace(/\s+/g, ' ').trim())
          if (sql.includes('FROM auth_verification_tokens')) {
            return {
              rowCount: 1,
              rows: [{
                id: 'verification-row',
                user_id: 'pending-user',
                expires_at: new Date(Date.now() + 60_000),
                consumed_at: consumedAt,
                status,
              }],
            }
          }
          if (sql.includes('UPDATE auth_verification_tokens')) {
            consumedAt = new Date()
          }
          if (sql.includes('UPDATE users')) {
            status = 'active'
            return { rowCount: 1, rows: [{ id: 'pending-user' }] }
          }
          return { rowCount: 1, rows: [] }
        },
        release() {},
      }
    },
  }

  await withServer(testApp(pool), async (baseUrl) => {
    const verify = () =>
      fetch(`${baseUrl}/api/auth/verify-email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: 'v'.repeat(43) }),
      })
    assert.equal((await verify()).status, 200)
    assert.equal((await verify()).status, 400)
    assert.equal(
      queries.filter((sql) => sql.startsWith('UPDATE users')).length,
      1,
    )
  })
})

test('concurrent refresh replay is serialized and revokes the token family', async () => {
  let lockPending = false
  const waiting = []
  const initialToken = 'initial-refresh-token-with-enough-randomness'
  const familyId = randomUUID()
  const userId = randomUUID()
  const records = [{
    id: randomUUID(),
    user_id: userId,
    family_id: familyId,
    token_hash: hashToken(initialToken),
    expires_at: new Date(Date.now() + 60_000),
    used_at: null,
    revoked_at: null,
    status: 'active',
    email_verified_at: new Date(),
  }]

  const pool = {
    async connect() {
      let unlock
      return {
        async query(sql, params = []) {
          if (sql.trim() === 'BEGIN') return { rowCount: 0, rows: [] }
          if (sql.includes('FROM auth_refresh_tokens rt')) {
            if (lockPending) {
              await new Promise((resolve) => waiting.push(resolve))
            }
            lockPending = true
            unlock = () => {
              lockPending = false
              waiting.shift()?.()
            }
            const row = records.find((item) =>
              item.token_hash.equals(params[0]),
            )
            return { rowCount: row ? 1 : 0, rows: row ? [{ ...row }] : [] }
          }
          if (sql.includes('SET used_at = now()')) {
            const row = records.find((item) => item.id === params[0])
            row.used_at = new Date()
            return { rowCount: 1, rows: [] }
          }
          if (sql.includes('INSERT INTO auth_refresh_tokens')) {
            records.push({
              id: params[0],
              user_id: params[1],
              family_id: params[2],
              token_hash: params[3],
              expires_at: params[4],
              used_at: null,
              revoked_at: null,
            })
            return { rowCount: 1, rows: [] }
          }
          if (sql.includes('SET revoked_at = COALESCE')) {
            for (const row of records) {
              if (row.family_id === params[0]) row.revoked_at = new Date()
            }
            return { rowCount: records.length, rows: [] }
          }
          if (sql.trim() === 'COMMIT' || sql.trim() === 'ROLLBACK') {
            unlock?.()
            unlock = undefined
            return { rowCount: 0, rows: [] }
          }
          throw new Error('Unexpected query in refresh concurrency test.')
        },
        release() {
          unlock?.()
          unlock = undefined
        },
      }
    },
  }

  await withServer(testApp(pool), async (baseUrl) => {
    const makeRefreshRequest = () =>
      fetch(`${baseUrl}/api/auth/refresh`, {
        method: 'POST',
        headers: {
          cookie: `legal_doc_refresh=${initialToken}`,
          origin: env.CORS_ORIGIN,
        },
      })
    const responses = await Promise.all([
      makeRefreshRequest(),
      makeRefreshRequest(),
    ])
    assert.deepEqual(
      responses.map((response) => response.status).sort(),
      [200, 401],
    )
    assert.ok(records.every((row) => row.revoked_at))
  })
})

test('logout rejects missing and untrusted origins before revoking sessions', async () => {
  let queries = 0
  const pool = {
    async query() {
      queries += 1
      return { rowCount: 0, rows: [] }
    },
  }

  await withServer(testApp(pool), async (baseUrl) => {
    const missingOrigin = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
    })
    const wrongOrigin = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { origin: 'https://attacker.example' },
    })
    const invalidRefreshOrigin = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: {
        origin: 'https://attacker.example',
        cookie: 'legal_doc_refresh=not-a-valid-token',
      },
    })
    assert.equal(missingOrigin.status, 403)
    assert.equal(wrongOrigin.status, 403)
    assert.equal(invalidRefreshOrigin.status, 403)
    assert.equal(queries, 0)
  })
})

test('logout revokes by token hash and clears the refresh cookie', async () => {
  const token = 'opaque-refresh-token-that-is-never-stored-in-plaintext'
  let queryParams
  const pool = {
    async query(_sql, params) {
      queryParams = params
      return { rowCount: 1, rows: [] }
    },
  }

  await withServer(testApp(pool), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        origin: env.CORS_ORIGIN,
        cookie: `legal_doc_refresh=${token}`,
      },
    })
    assert.equal(response.status, 204)
    assert.ok(Buffer.isBuffer(queryParams[0]))
    assert.equal(queryParams[0].equals(hashToken(token)), true)
    assert.match(response.headers.get('set-cookie'), /legal_doc_refresh=;/)
  })
})

test('login returns the same error for unknown email and incorrect password', async () => {
  const passwordHash = await argon2.hash('CorrectPassphrase42!', {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  })
  let queryNumber = 0
  const pool = {
    async query() {
      queryNumber += 1
      return queryNumber === 1
        ? { rowCount: 0, rows: [] }
        : {
            rowCount: 1,
            rows: [{
              id: randomUUID(),
              password_hash: passwordHash,
              status: 'active',
              email_verified_at: new Date(),
            }],
          }
    },
  }

  await withServer(testApp(pool), async (baseUrl) => {
    const login = (email, password) =>
      fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
    const unknown = await login('unknown@example.invalid', 'Guess42!')
    const incorrect = await login('user@example.invalid', 'Incorrect42!')
    assert.equal(unknown.status, 401)
    assert.equal(incorrect.status, 401)
    assert.deepEqual(await unknown.json(), await incorrect.json())
  })
})

test('authentication endpoints apply the registration rate limit', async () => {
  const pool = {
    async connect() {
      throw new Error('Rate-limited request unexpectedly reached the database.')
    },
  }
  await withServer(testApp(pool), async (baseUrl) => {
    const send = () =>
      fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      })
    const responses = []
    for (let index = 0; index < 6; index += 1) {
      responses.push(await send())
    }
    assert.equal(responses.slice(0, 5).every((response) => response.status === 400), true)
    assert.equal(responses[5].status, 429)
  })
})

test('production login cookies are Secure, HttpOnly, and SameSite=Strict', async () => {
  const passwordHash = await argon2.hash('TestPassphrase42!', {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  })
  const pool = {
    async query(sql) {
      assert.match(sql, /FROM users/)
      return {
        rowCount: 1,
        rows: [{
          id: randomUUID(),
          password_hash: passwordHash,
          status: 'active',
          email_verified_at: new Date(),
        }],
      }
    },
    async connect() {
      return {
        async query(sql) {
          if (sql.includes('INSERT INTO auth_refresh_tokens')) {
            return { rowCount: 1, rows: [] }
          }
          return { rowCount: 0, rows: [] }
        },
        release() {},
      }
    },
  }
  const productionEnv = { ...env, NODE_ENV: 'production' }

  await withServer(testApp(pool, productionEnv), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'user@example.invalid',
        password: 'TestPassphrase42!',
      }),
    })
    const cookie = response.headers.get('set-cookie')
    assert.equal(response.status, 200)
    assert.match(cookie, /HttpOnly/i)
    assert.match(cookie, /Secure/i)
    assert.match(cookie, /SameSite=Strict/i)
    assert.match(cookie, /Path=\/api\/auth/i)
    assert.ok((await response.json()).accessToken)
  })
})

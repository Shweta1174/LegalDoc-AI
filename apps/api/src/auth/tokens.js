import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'

export function createOpaqueToken() {
  return randomBytes(32).toString('base64url')
}

export function hashToken(token) {
  return createHash('sha256').update(token, 'utf8').digest()
}

export async function issueAccessToken(userId, env) {
  const key = Buffer.from(env.AUTH_ACCESS_TOKEN_SECRET, 'base64url')
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setJti(randomUUID())
    .setIssuer(env.AUTH_ACCESS_TOKEN_ISSUER)
    .setAudience(env.AUTH_ACCESS_TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${env.AUTH_ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(key)
}

export async function verifyAccessToken(token, env) {
  const key = Buffer.from(env.AUTH_ACCESS_TOKEN_SECRET, 'base64url')
  const { payload } = await jwtVerify(token, key, {
    algorithms: ['HS256'],
    issuer: env.AUTH_ACCESS_TOKEN_ISSUER,
    audience: env.AUTH_ACCESS_TOKEN_AUDIENCE,
  })
  return payload
}

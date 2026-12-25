import assert from 'node:assert/strict'
import { test } from 'node:test'

const baseEnvironment = {
  DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
  AUTH_ACCESS_TOKEN_SECRET: Buffer.alloc(32, 3).toString('base64url'),
}
process.env.DATABASE_URL ??= baseEnvironment.DATABASE_URL
process.env.AUTH_ACCESS_TOKEN_SECRET ??= baseEnvironment.AUTH_ACCESS_TOKEN_SECRET
const { envSchema } = await import('./env.js')

test('development verification-token output is disabled by default', () => {
  const result = envSchema.safeParse(baseEnvironment)
  assert.equal(result.success, true)
  assert.equal(result.data.AUTH_DEV_VERIFICATION_ENABLED, false)
})

test('production rejects development verification-token output', () => {
  const result = envSchema.safeParse({
    ...baseEnvironment,
    NODE_ENV: 'production',
    AUTH_DEV_VERIFICATION_ENABLED: 'true',
  })
  assert.equal(result.success, false)
  assert.ok(
    result.error.issues.some(
      (issue) =>
        issue.path[0] === 'AUTH_DEV_VERIFICATION_ENABLED' &&
        issue.message === 'must be false in production',
    ),
  )
})

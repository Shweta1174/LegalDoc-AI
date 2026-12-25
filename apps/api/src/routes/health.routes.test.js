import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
process.env.AUTH_ACCESS_TOKEN_SECRET ??= Buffer.alloc(32, 7).toString('base64url')

const [{ default: app }, { pool }] = await Promise.all([
  import('../app.js'),
  import('../config/database.js'),
])

async function withServer(callback) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')

  try {
    const { port } = server.address()
    await callback(`http://127.0.0.1:${port}`)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

test('GET /api/health remains available', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`)
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.status, 'ok')
    assert.equal(body.service, 'legal-doc-api')
    assert.equal(typeof body.timestamp, 'string')
  })
})

test('GET /api/health/db returns connected after SELECT 1', async () => {
  const originalQuery = pool.query
  pool.query = async (query) => {
    assert.equal(query, 'SELECT 1')
    return { rows: [{ '?column?': 1 }] }
  }

  try {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health/db`)
      const body = await response.json()

      assert.equal(response.status, 200)
      assert.deepEqual(body, {
        status: 'connected',
        service: 'database',
      })
    })
  } finally {
    pool.query = originalQuery
  }
})

test('GET /api/health/db hides database errors and returns unavailable', async () => {
  const originalQuery = pool.query
  const originalConsoleError = console.error
  pool.query = async () => {
    throw new Error('private database detail')
  }
  console.error = () => {}

  try {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health/db`)
      const body = await response.json()

      assert.equal(response.status, 503)
      assert.deepEqual(body, {
        status: 'unavailable',
        service: 'database',
      })
      assert.equal(JSON.stringify(body).includes('private database detail'), false)
    })
  } finally {
    pool.query = originalQuery
    console.error = originalConsoleError
  }
})

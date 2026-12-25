import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withTransaction } from './transaction.js'

function mockPool({ failOn } = {}) {
  const queries = []
  const releases = []
  const client = {
    async query(statement) {
      queries.push(statement)
      if (failOn && statement === failOn.statement) throw failOn.error
      return { rows: [], rowCount: 0 }
    },
    release(...args) {
      releases.push(args)
    },
  }

  return {
    queries,
    releases,
    async connect() {
      return client
    },
  }
}

test('successful transaction releases the client exactly once', async () => {
  const pool = mockPool()
  const result = await withTransaction(pool, async () => 'committed')

  assert.equal(result, 'committed')
  assert.deepEqual(pool.queries, ['BEGIN', 'COMMIT'])
  assert.equal(pool.releases.length, 1)
  assert.deepEqual(pool.releases[0], [undefined])
})

test('operation failure rolls back and preserves the original error', async () => {
  const pool = mockPool()
  const operationError = new Error('operation failed')

  await assert.rejects(
    withTransaction(pool, async () => {
      throw operationError
    }),
    (error) => error === operationError,
  )

  assert.deepEqual(pool.queries, ['BEGIN', 'ROLLBACK'])
  assert.equal(pool.releases.length, 1)
  assert.deepEqual(pool.releases[0], [undefined])
})

test('rollback failure destroys the client and preserves the operation error', async () => {
  const rollbackError = new Error('rollback failed')
  const pool = mockPool({
    failOn: { statement: 'ROLLBACK', error: rollbackError },
  })
  const operationError = new Error('operation failed')

  await assert.rejects(
    withTransaction(pool, async () => {
      throw operationError
    }),
    (error) => error === operationError,
  )

  assert.deepEqual(pool.queries, ['BEGIN', 'ROLLBACK'])
  assert.equal(pool.releases.length, 1)
  assert.equal(pool.releases[0].length, 1)
  assert.equal(pool.releases[0][0], rollbackError)
})

test('failed BEGIN still attempts rollback and destroys the uncertain client if needed', async () => {
  const beginError = new Error('begin failed')
  const rollbackError = new Error('rollback failed')
  const pool = mockPool({
    failOn: { statement: 'BEGIN', error: beginError },
  })
  const originalQuery = pool.connect
  pool.connect = async () => {
    const client = await originalQuery()
    const query = client.query
    client.query = async (statement) => {
      if (statement === 'ROLLBACK') {
        pool.queries.push(statement)
        throw rollbackError
      }
      return query(statement)
    }
    return client
  }

  await assert.rejects(
    withTransaction(pool, async () => 'unreachable'),
    (error) => error === beginError,
  )
  assert.deepEqual(pool.queries, ['BEGIN', 'ROLLBACK'])
  assert.equal(pool.releases.length, 1)
  assert.equal(pool.releases[0][0], rollbackError)
})

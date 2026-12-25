import { Pool } from 'pg'
import { env } from './env.js'

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
})

export async function testDatabaseConnection() {
  await pool.query('SELECT 1')
}

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.code || 'unknown')
})

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { pool } from '../src/config/database.js'
import { withTransaction } from '../src/db/transaction.js'

const migrations = [
  {
    version: '001',
    name: '001_initial_schema.sql',
    path: fileURLToPath(
      new URL('../db/migrations/001_initial_schema.sql', import.meta.url),
    ),
  },
  {
    version: '002',
    name: '002_add_foreign_key_indexes.sql',
    path: fileURLToPath(
      new URL('../db/migrations/002_add_foreign_key_indexes.sql', import.meta.url),
    ),
  },
  {
    version: '003',
    name: '003_auth_verification_tokens.sql',
    path: fileURLToPath(
      new URL('../db/migrations/003_auth_verification_tokens.sql', import.meta.url),
    ),
  },
  {
    version: '004',
    name: '004_auth_refresh_tokens.sql',
    path: fileURLToPath(
      new URL('../db/migrations/004_auth_refresh_tokens.sql', import.meta.url),
    ),
  },
]

const targetArgument = process.argv
  .slice(2)
  .find((argument) => argument.startsWith('--target='))
const expectedDatabase = targetArgument?.slice('--target='.length)

if (!expectedDatabase) {
  console.error('Refusing to migrate without an explicit --target=<database>.')
  await pool.end()
  process.exitCode = 1
} else {
  try {
    await withTransaction(pool, async (client) => {
      const target = await client.query('SELECT current_database() AS name')

      if (target.rows[0].name !== expectedDatabase) {
        throw new Error(
          'Connected database does not match the requested target.',
        )
      }

      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('legaldoc-api-migrations', 0))",
      )
      await client.query(`
        CREATE TABLE IF NOT EXISTS public.schema_migrations (
          version text PRIMARY KEY,
          name text NOT NULL,
          applied_at timestamptz NOT NULL DEFAULT now()
        )
      `)

      for (const migration of migrations) {
        const existing = await client.query(
          'SELECT 1 FROM public.schema_migrations WHERE version = $1',
          [migration.version],
        )

        if (existing.rowCount > 0) {
          console.info(`Migration ${migration.version} is already applied.`)
          continue
        }

        const sql = await readFile(migration.path, 'utf8')
        await client.query(sql)
        await client.query(
          'INSERT INTO public.schema_migrations (version, name) VALUES ($1, $2)',
          [migration.version, migration.name],
        )
        console.info(`Applied migration ${migration.version}.`)
      }
    })
  } catch {
    console.error('Migration failed; no changes were committed.')
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

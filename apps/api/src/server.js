import { createServer } from 'node:http'
import app from './app.js'
import { pool } from './config/database.js'
import { env } from './config/env.js'

const server = createServer(app)
let shuttingDown = false

server.on('error', (error) => {
  console.error('HTTP server error:', error)
  process.exitCode = 1
})

server.listen(env.PORT, () => {
  console.info(`LegalDoc API listening on port ${env.PORT}`)
})

function shutdown(signal) {
  if (shuttingDown) return
  shuttingDown = true
  console.info(`Received ${signal}; closing the API server.`)

  const shutdownTimeout = setTimeout(() => {
    console.error('Graceful shutdown timed out.')
    process.exit(1)
  }, 10_000)
  shutdownTimeout.unref()

  server.close(async (error) => {
    if (error) {
      console.error('Error closing the HTTP server:', error)
      process.exitCode = 1
    }

    try {
      await pool.end()
      console.info('PostgreSQL connection pool closed.')
    } catch (poolError) {
      console.error('Error closing the PostgreSQL connection pool:', poolError)
      process.exitCode = 1
    } finally {
      clearTimeout(shutdownTimeout)
    }
  })
}

process.once('SIGINT', () => shutdown('SIGINT'))
process.once('SIGTERM', () => shutdown('SIGTERM'))

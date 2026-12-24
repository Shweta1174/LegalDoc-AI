import { Router } from 'express'
import { testDatabaseConnection } from '../config/database.js'

const router = Router()

router.get('/health', (_request, response) => {
  response.status(200).json({
    status: 'ok',
    service: 'legal-doc-api',
    timestamp: new Date().toISOString(),
  })
})

router.get('/health/db', async (_request, response) => {
  try {
    await testDatabaseConnection()
    response.status(200).json({
      status: 'connected',
      service: 'database',
    })
  } catch (error) {
    console.error('Database health check failed:', error)
    response.status(503).json({
      status: 'unavailable',
      service: 'database',
    })
  }
})

export default router

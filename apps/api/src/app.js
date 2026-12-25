import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { pool } from './config/database.js'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { createAuthRouter } from './routes/auth.routes.js'
import healthRoutes from './routes/health.routes.js'

const app = express()

app.use(helmet())
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }))
app.use(cookieParser())
app.use(express.json({ limit: '1mb' }))

app.use('/api', healthRoutes)
app.use('/api/auth', createAuthRouter({ pool, env }))
app.use(notFoundHandler)
app.use(errorHandler)

export default app

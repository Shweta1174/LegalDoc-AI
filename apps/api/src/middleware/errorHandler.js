import { env } from '../config/env.js'

export function notFoundHandler(request, _response, next) {
  const error = new Error(
    `Route ${request.method} ${request.originalUrl} was not found.`,
  )
  error.statusCode = 404
  next(error)
}

export function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    return next(error)
  }

  const status = Number(error.statusCode || error.status)
  const statusCode =
    Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500

  if (statusCode >= 500) {
    console.error(error)
  }

  const message =
    statusCode >= 500 && env.NODE_ENV === 'production'
      ? 'Internal server error.'
      : error.message || 'Request failed.'

  response.status(statusCode).json({
    error: { message },
  })
}

import mongoose from 'mongoose'
import ApiError from '../utils/ApiError.js'

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`))
}

/** Convert known library errors into ApiErrors so clients get a useful status and message. */
function normalise(err) {
  if (err instanceof ApiError) return err

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }))
    return ApiError.badRequest('Validation failed', details)
  }
  if (err instanceof mongoose.Error.CastError) {
    return ApiError.badRequest(`Invalid value for ${err.path}`)
  }
  if (err?.code === 11000) {
    return ApiError.conflict('A record with these details already exists')
  }
  // Malformed JSON body or body too large (from express.json)
  if (err?.type === 'entity.parse.failed') return ApiError.badRequest('Request body is not valid JSON')
  if (err?.type === 'entity.too.large') return new ApiError(413, 'Request body is too large')
  // Other client mistakes from body-parser (unsupported charset or encoding, aborted body)
  // carry a 4xx status and a message that is safe to show.
  const status = err?.status ?? err?.statusCode
  if (Number.isInteger(status) && status >= 400 && status < 500 && err.expose !== false) {
    return new ApiError(status, err.message || 'Bad request')
  }

  return null
}

// Express recognises error middleware by its four arguments, so `_next` must stay.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  const known = normalise(err)
  if (!known) console.error(err)

  const status = known?.statusCode ?? 500
  const body = {
    success: false,
    error: { message: known?.message ?? 'Something went wrong. Please try again.' },
  }
  if (known?.details) body.error.details = known.details

  res.status(status).json(body)
}

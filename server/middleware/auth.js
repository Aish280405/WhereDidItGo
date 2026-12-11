import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import { verifyToken } from '../services/token.service.js'

/**
 * Require a valid "Authorization: Bearer <token>" header.
 * Sets req.user (the user document) and req.token (the decoded payload).
 */
export default async function requireAuth(req, _res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ')
  if (scheme !== 'Bearer' || !token) return next(ApiError.unauthorized())

  let payload
  try {
    payload = await verifyToken(token)
  } catch {
    return next(ApiError.unauthorized('Your session is invalid or has expired. Please log in again.'))
  }

  const user = await User.findById(payload.sub)
  if (!user) return next(ApiError.unauthorized('Your session is invalid or has expired. Please log in again.'))

  req.user = user
  req.token = payload
  next()
}

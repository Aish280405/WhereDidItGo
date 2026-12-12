import { ipKeyGenerator, rateLimit } from 'express-rate-limit'

const message = (text) => ({ success: false, error: { message: text } })
const skip = () => process.env.NODE_ENV === 'test'

/** Per-user limiter for authenticated routes (falls back to IP before auth). */
export function userLimiter({ windowMs, limit, text }) {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator: (req) => (req.user ? `user:${req.user._id}` : `ip:${ipKeyGenerator(req.ip)}`),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip,
    message: message(text),
  })
}

/** Loose per-IP ceiling for the whole API, against floods rather than normal use. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1500,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: message('Too many requests. Please slow down and try again shortly.'),
})

/** Login and register: 20 attempts per IP per 15 minutes, to slow password guessing. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: message('Too many attempts. Please try again in a few minutes.'),
})

// Each of these makes an outbound request (page fetch) or stores a file, so they are capped per user.
export const previewLimiter = userLimiter({ windowMs: 60 * 1000, limit: 30, text: 'Too many previews. Please wait a minute and try again.' })
export const createLimiter = userLimiter({ windowMs: 60 * 1000, limit: 60, text: 'You are saving very quickly. Please wait a minute and try again.' })
export const uploadLimiter = userLimiter({ windowMs: 60 * 60 * 1000, limit: 60, text: 'Upload limit reached. You can upload up to 60 files an hour.' })

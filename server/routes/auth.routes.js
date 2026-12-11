import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import * as auth from '../controllers/auth.controller.js'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import { registerSchema, loginSchema } from '../validators/auth.validators.js'

const router = Router()

// Slows down password guessing. 20 attempts per IP per 15 minutes.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, error: { message: 'Too many attempts. Please try again in a few minutes.' } },
})

router.post('/register', authLimiter, validate({ body: registerSchema }), auth.register)
router.post('/login', authLimiter, validate({ body: loginSchema }), auth.login)
router.get('/me', requireAuth, auth.me)
router.post('/logout', requireAuth, auth.logout)

export default router

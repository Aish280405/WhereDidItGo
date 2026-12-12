import { Router } from 'express'
import { authLimiter } from '../middleware/rateLimit.js'
import * as auth from '../controllers/auth.controller.js'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import { registerSchema, loginSchema } from '../validators/auth.validators.js'

const router = Router()


router.post('/register', authLimiter, validate({ body: registerSchema }), auth.register)
router.post('/login', authLimiter, validate({ body: loginSchema }), auth.login)
router.get('/me', requireAuth, auth.me)
router.post('/logout', requireAuth, auth.logout)

export default router

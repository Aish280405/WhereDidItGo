import { Router } from 'express'
import * as dashboard from '../controllers/dashboard.controller.js'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import { limitQuery } from '../validators/dashboard.validators.js'

const router = Router()
router.use(requireAuth)

router.get('/stats', dashboard.stats)
router.get('/recent', validate({ query: limitQuery }), dashboard.recent)
router.get('/favourites', validate({ query: limitQuery }), dashboard.favourites)

export default router

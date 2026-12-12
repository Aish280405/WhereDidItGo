import { Router } from 'express'
import authRoutes from './auth.routes.js'
import resourceRoutes from './resource.routes.js'
import collectionRoutes from './collection.routes.js'
import dashboardRoutes from './dashboard.routes.js'

const router = Router()

router.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }))
router.use('/auth', authRoutes)
router.use('/resources', resourceRoutes)
router.use('/collections', collectionRoutes)
router.use('/dashboard', dashboardRoutes)

export default router

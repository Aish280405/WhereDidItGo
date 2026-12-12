import { Router } from 'express'
import * as resources from '../controllers/resource.controller.js'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import { handleUpload } from '../middleware/upload.js'
import { rateLimit } from 'express-rate-limit'
import { idParams } from '../validators/common.js'
import {
  createResourceSchema,
  updateResourceSchema,
  favouriteSchema,
  searchResourcesQuery,
  uploadResourceSchema,
  linkPreviewSchema,
} from '../validators/resource.validators.js'

const router = Router()
router.use(requireAuth)

// Each preview makes an outbound request, so limit how often one user can trigger them.
const previewLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, error: { message: 'Too many previews. Please wait a minute and try again.' } },
})

const searchQuery = validate({ query: searchResourcesQuery })

router.get('/', searchQuery, resources.search)
// Must come before '/:id' so "search" is not treated as an id.
router.get('/search', searchQuery, resources.search)
router.post('/', validate({ body: createResourceSchema }), resources.create)
// Images and PDFs: multipart/form-data with a "file" field plus optional text fields.
router.post('/link-preview', previewLimiter, validate({ body: linkPreviewSchema }), resources.linkPreview)
router.post('/upload', handleUpload, validate({ body: uploadResourceSchema }), resources.upload)
router.get('/:id', validate({ params: idParams }), resources.getOne)
router.put('/:id', validate({ params: idParams, body: updateResourceSchema }), resources.update)
router.delete('/:id', validate({ params: idParams }), resources.remove)
router.patch('/:id/favourite', validate({ params: idParams, body: favouriteSchema }), resources.favourite)
router.patch('/:id/view', validate({ params: idParams }), resources.view)

export default router

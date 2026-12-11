import { Router } from 'express'
import * as resources from '../controllers/resource.controller.js'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import { idParams } from '../validators/common.js'
import {
  createResourceSchema,
  updateResourceSchema,
  favouriteSchema,
  listResourcesQuery,
} from '../validators/resource.validators.js'

const router = Router()
router.use(requireAuth)

router.get('/', validate({ query: listResourcesQuery }), resources.list)
router.post('/', validate({ body: createResourceSchema }), resources.create)
router.get('/:id', validate({ params: idParams }), resources.getOne)
router.put('/:id', validate({ params: idParams, body: updateResourceSchema }), resources.update)
router.delete('/:id', validate({ params: idParams }), resources.remove)
router.patch('/:id/favourite', validate({ params: idParams, body: favouriteSchema }), resources.favourite)
router.patch('/:id/view', validate({ params: idParams }), resources.view)

export default router

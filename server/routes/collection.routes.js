import { Router } from 'express'
import * as collections from '../controllers/collection.controller.js'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import { idParams } from '../validators/common.js'
import { createCollectionSchema, updateCollectionSchema } from '../validators/collection.validators.js'

const router = Router()
router.use(requireAuth)

router.get('/', collections.list)
router.post('/', validate({ body: createCollectionSchema }), collections.create)
router.get('/:id', validate({ params: idParams }), collections.getOne)
router.put('/:id', validate({ params: idParams, body: updateCollectionSchema }), collections.update)
router.delete('/:id', validate({ params: idParams }), collections.remove)

export default router

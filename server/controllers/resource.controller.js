import * as resources from '../services/resource.service.js'
import { sendSuccess } from '../utils/response.js'
import { paginationMeta } from '../utils/pagination.js'

const uid = (req) => req.user._id
const id = (req) => req.validated.params.id

export async function list(req, res) {
  const query = req.validated.query
  const { items, total } = await resources.listResources(uid(req), query)
  sendSuccess(res, items, { meta: paginationMeta({ ...query, total }) })
}

export async function getOne(req, res) {
  sendSuccess(res, await resources.getResource(uid(req), id(req)))
}

export async function create(req, res) {
  sendSuccess(res, await resources.createResource(uid(req), req.validated.body), { status: 201 })
}

export async function update(req, res) {
  sendSuccess(res, await resources.updateResource(uid(req), id(req), req.validated.body))
}

export async function remove(req, res) {
  const deleted = await resources.deleteResource(uid(req), id(req))
  sendSuccess(res, { id: deleted._id })
}

export async function favourite(req, res) {
  sendSuccess(res, await resources.setFavourite(uid(req), id(req), req.validated.body.isFavourite))
}

export async function view(req, res) {
  sendSuccess(res, await resources.markViewed(uid(req), id(req)))
}

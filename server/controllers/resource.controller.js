import * as resources from '../services/resource.service.js'
import { searchResources } from '../services/search.service.js'
import { fetchLinkMetadata } from '../services/metadata.service.js'
import { sendSuccess } from '../utils/response.js'
import { paginationMeta } from '../utils/pagination.js'

const uid = (req) => req.user._id
const id = (req) => req.validated.params.id

/** Used by both GET /api/resources and GET /api/resources/search. */
export async function search(req, res) {
  const query = req.validated.query
  const { items, total, mode } = await searchResources(uid(req), query)
  sendSuccess(res, items, { meta: { ...paginationMeta({ ...query, total }), mode } })
}

export async function getOne(req, res) {
  sendSuccess(res, await resources.getResource(uid(req), id(req)))
}

export async function create(req, res) {
  sendSuccess(res, await resources.createResource(uid(req), req.validated.body), { status: 201 })
}

/** Fetch title, description, favicon and preview image for a URL so the user can review them before saving. */
export async function linkPreview(req, res) {
  sendSuccess(res, await fetchLinkMetadata(req.validated.body.url))
}

export async function upload(req, res) {
  const resource = await resources.createFileResource(uid(req), req.file, req.validated.body)
  sendSuccess(res, resource, { status: 201 })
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

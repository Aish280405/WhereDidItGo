import * as collections from '../services/collection.service.js'
import { sendSuccess } from '../utils/response.js'

const uid = (req) => req.user._id
const id = (req) => req.validated.params.id

export async function list(req, res) {
  sendSuccess(res, await collections.listCollections(uid(req)))
}

export async function getOne(req, res) {
  sendSuccess(res, await collections.getCollection(uid(req), id(req)))
}

export async function create(req, res) {
  sendSuccess(res, await collections.createCollection(uid(req), req.validated.body), { status: 201 })
}

export async function update(req, res) {
  sendSuccess(res, await collections.updateCollection(uid(req), id(req), req.validated.body))
}

export async function remove(req, res) {
  sendSuccess(res, await collections.deleteCollection(uid(req), id(req)))
}

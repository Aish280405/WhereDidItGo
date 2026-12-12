import * as dashboard from '../services/dashboard.service.js'
import { sendSuccess } from '../utils/response.js'

export async function stats(req, res) {
  sendSuccess(res, await dashboard.getStats(req.user._id))
}

export async function recent(req, res) {
  sendSuccess(res, await dashboard.getRecent(req.user._id, req.validated.query.limit))
}

export async function favourites(req, res) {
  sendSuccess(res, await dashboard.getFavourites(req.user._id, req.validated.query.limit))
}

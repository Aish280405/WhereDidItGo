import { registerUser, loginUser } from '../services/auth.service.js'
import { revokeToken } from '../services/token.service.js'
import { sendSuccess } from '../utils/response.js'

export async function register(req, res) {
  const { user, token } = await registerUser(req.validated.body)
  sendSuccess(res, { user, token }, { status: 201 })
}

export async function login(req, res) {
  const { user, token } = await loginUser(req.validated.body)
  sendSuccess(res, { user, token })
}

export function me(req, res) {
  sendSuccess(res, { user: req.user })
}

export async function logout(req, res) {
  await revokeToken(req.token)
  sendSuccess(res, { message: 'Logged out' })
}

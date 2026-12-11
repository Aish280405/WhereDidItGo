import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import RevokedToken from '../models/RevokedToken.js'

const ALGORITHM = 'HS256'

export function signToken(userId) {
  return jwt.sign({}, env().JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: String(userId),
    jwtid: crypto.randomUUID(),
    expiresIn: env().JWT_EXPIRES_IN,
  })
}

/** Verify signature, expiry and revocation. Throws on any failure. */
export async function verifyToken(token) {
  const payload = jwt.verify(token, env().JWT_SECRET, { algorithms: [ALGORITHM] })
  if (!payload.sub || !payload.jti) throw new jwt.JsonWebTokenError('Malformed token')
  if (await RevokedToken.exists({ jti: payload.jti })) throw new jwt.JsonWebTokenError('Token revoked')
  return payload
}

export async function revokeToken({ jti, exp }) {
  await RevokedToken.updateOne(
    { jti },
    { $setOnInsert: { jti, expiresAt: new Date(exp * 1000) } },
    { upsert: true },
  )
}

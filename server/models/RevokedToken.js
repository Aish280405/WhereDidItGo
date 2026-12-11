import mongoose from 'mongoose'

/**
 * Tokens that were logged out before they expired. MongoDB deletes each entry
 * automatically once the token would have expired anyway (TTL index).
 */
const revokedTokenSchema = new mongoose.Schema({
  jti: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
})

revokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export default mongoose.model('RevokedToken', revokedTokenSchema)

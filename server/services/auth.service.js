import bcrypt from 'bcrypt'
import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import { signToken } from './token.service.js'

const SALT_ROUNDS = 12
// Compared against when the email does not exist, so a missing account takes
// about as long to reject as a wrong password. This stops email enumeration by timing.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS)

export async function registerUser({ name, email, password }) {
  if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists')
  const hash = await bcrypt.hash(password, SALT_ROUNDS)
  try {
    const user = await User.create({ name, email, password: hash })
    return { user, token: signToken(user._id) }
  } catch (err) {
    // Two registrations racing past the exists() check
    if (err.code === 11000) throw ApiError.conflict('An account with this email already exists')
    throw err
  }
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+password')
  const ok = await bcrypt.compare(password, user?.password ?? DUMMY_HASH)
  if (!user || !ok) throw ApiError.unauthorized('Invalid email or password')
  return { user, token: signToken(user._id) }
}

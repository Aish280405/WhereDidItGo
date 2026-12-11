import './helpers/setup.js'
import { describe, it, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../app.js'
import User from '../models/User.js'
import RevokedToken from '../models/RevokedToken.js'
import { startTestDB, clearTestDB, stopTestDB } from './helpers/db.js'

const valid = { name: 'Ada Lovelace', email: 'Ada@Example.com', password: 'correct-horse' }
const register = (body = valid) => request(app).post('/api/auth/register').send(body)
const login = (body) => request(app).post('/api/auth/login').send(body)
const me = (token) => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)

before(async () => {
  await startTestDB()
  await Promise.all([User.init(), RevokedToken.init()])
})
after(stopTestDB)
beforeEach(clearTestDB)

describe('POST /api/auth/register', () => {
  it('creates a user, hashes the password and returns a token', async () => {
    const res = await register()
    assert.equal(res.status, 201)
    assert.equal(res.body.success, true)
    assert.equal(res.body.data.user.email, 'ada@example.com')
    assert.equal(res.body.data.user.password, undefined)
    assert.ok(res.body.data.token)

    const stored = await User.findOne({ email: 'ada@example.com' }).select('+password')
    assert.notEqual(stored.password, valid.password)
    assert.match(stored.password, /^\$2[aby]\$12\$/)
  })

  it('rejects a duplicate email with 409', async () => {
    await register()
    const res = await register({ ...valid, email: 'ADA@example.com' })
    assert.equal(res.status, 409)
    assert.equal(res.body.success, false)
  })

  it('returns field errors for invalid input', async () => {
    const res = await register({ name: '', email: 'nope', password: 'short' })
    assert.equal(res.status, 400)
    const fields = res.body.error.details.map((d) => d.field).sort()
    assert.deepEqual(fields, ['email', 'name', 'password'])
  })

  it('ignores fields that are not in the schema', async () => {
    const res = await register({ ...valid, _id: '507f1f77bcf86cd799439011', isAdmin: true })
    assert.equal(res.status, 201)
    assert.notEqual(res.body.data.user._id, '507f1f77bcf86cd799439011')
  })
})

describe('POST /api/auth/login', () => {
  beforeEach(() => register())

  it('logs in with correct credentials, case-insensitive email', async () => {
    const res = await login({ email: 'ADA@example.com', password: valid.password })
    assert.equal(res.status, 200)
    assert.ok(res.body.data.token)
    assert.equal(res.body.data.user.password, undefined)
  })

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const wrong = await login({ email: valid.email, password: 'wrong-password' })
    const unknown = await login({ email: 'nobody@example.com', password: 'wrong-password' })
    assert.equal(wrong.status, 401)
    assert.equal(unknown.status, 401)
    assert.equal(wrong.body.error.message, unknown.body.error.message)
  })
})

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const { token } = (await register()).body.data
    const res = await me(token)
    assert.equal(res.status, 200)
    assert.equal(res.body.data.user.email, 'ada@example.com')
  })

  it('rejects missing, malformed, tampered, expired and wrong-algorithm tokens', async () => {
    const { token, user } = (await register()).body.data
    const secret = process.env.JWT_SECRET
    const expired = jwt.sign({}, secret, { subject: user._id, jwtid: 'x', expiresIn: -10 })
    const noneAlg = jwt.sign({}, null, { subject: user._id, jwtid: 'x', algorithm: 'none' })
    const otherSecret = jwt.sign({}, 'a-different-secret-that-is-long-enough!!', { subject: user._id, jwtid: 'x' })

    assert.equal((await request(app).get('/api/auth/me')).status, 401)
    assert.equal((await request(app).get('/api/auth/me').set('Authorization', token)).status, 401)
    for (const bad of [`${token}x`, expired, noneAlg, otherSecret, 'garbage']) {
      assert.equal((await me(bad)).status, 401, bad)
    }
  })

  it('rejects a token for a user that no longer exists', async () => {
    const { token } = (await register()).body.data
    await User.deleteMany({})
    assert.equal((await me(token)).status, 401)
  })
})

describe('POST /api/auth/logout', () => {
  it('revokes the token so it cannot be reused, without affecting other sessions', async () => {
    const { token } = (await register()).body.data
    const other = (await login({ email: valid.email, password: valid.password })).body.data.token

    const res = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`)
    assert.equal(res.status, 200)
    assert.equal((await me(token)).status, 401)
    assert.equal((await me(other)).status, 200)
  })

  it('requires authentication', async () => {
    assert.equal((await request(app).post('/api/auth/logout')).status, 401)
  })
})

describe('error handling', () => {
  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope')
    assert.equal(res.status, 404)
    assert.equal(res.body.success, false)
  })

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":')
    assert.equal(res.status, 400)
    assert.equal(res.body.error.message, 'Request body is not valid JSON')
  })
})

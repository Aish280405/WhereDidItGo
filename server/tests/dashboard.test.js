import './helpers/setup.js'
import { describe, it, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import app from '../app.js'
import User from '../models/User.js'
import Resource from '../models/Resource.js'
import Collection from '../models/Collection.js'
import RevokedToken from '../models/RevokedToken.js'
import { startTestDB, clearTestDB, stopTestDB } from './helpers/db.js'
import { createUser } from './helpers/auth.js'

let alice, bob

before(async () => {
  await startTestDB()
  await Promise.all([User.init(), Resource.init(), Collection.init(), RevokedToken.init()])
})
after(stopTestDB)
beforeEach(async () => {
  await clearTestDB()
  alice = await createUser('Alice')
  bob = await createUser('Bob')
})

const note = (title) => ({ type: 'note', title, content: 'c' })
const link = (title) => ({ type: 'link', title, url: 'https://example.com' })

// Images and PDFs are created through uploads later; insert directly for counting.
const file = (user, type, title) =>
  Resource.create({ userId: user.user._id, type, title, fileUrl: 'https://res.cloudinary.com/x/a' })

describe('GET /api/dashboard/stats', () => {
  it('returns zeros for an empty library', async () => {
    const res = await alice.get('/api/dashboard/stats')
    assert.equal(res.status, 200)
    assert.deepEqual(res.body.data, {
      total: 0,
      byType: { link: 0, note: 0, image: 0, pdf: 0 },
      files: 0,
      favourites: 0,
      collections: 0,
    })
  })

  it('counts only the current user’s resources by type, favourites and collections', async () => {
    await alice.post('/api/resources', link('L1'))
    await alice.post('/api/resources', link('L2'))
    const n = (await alice.post('/api/resources', note('N1'))).body.data
    await file(alice, 'image', 'I1')
    await file(alice, 'pdf', 'P1')
    await file(alice, 'pdf', 'P2')
    await alice.patch(`/api/resources/${n._id}/favourite`, { isFavourite: true })
    await alice.post('/api/collections', { name: 'Work' })

    await bob.post('/api/resources', note('B1'))
    await bob.post('/api/collections', { name: 'Bob stuff' })

    const res = await alice.get('/api/dashboard/stats')
    assert.deepEqual(res.body.data, {
      total: 6,
      byType: { link: 2, note: 1, image: 1, pdf: 2 },
      files: 3,
      favourites: 1,
      collections: 1,
    })
  })

  it('requires authentication', async () => {
    assert.equal((await request(app).get('/api/dashboard/stats')).status, 401)
  })
})

describe('GET /api/dashboard/recent', () => {
  it('returns newest added and most recently viewed, scoped to the user', async () => {
    const ids = []
    for (const t of ['A', 'B', 'C']) {
      ids.push((await alice.post('/api/resources', note(t))).body.data._id)
      await new Promise((r) => setTimeout(r, 5))
    }
    await bob.post('/api/resources', note('Bob'))
    await alice.patch(`/api/resources/${ids[0]}/view`)
    await new Promise((r) => setTimeout(r, 5))
    await alice.patch(`/api/resources/${ids[1]}/view`)

    const res = await alice.get('/api/dashboard/recent?limit=2')
    assert.deepEqual(res.body.data.added.map((r) => r.title), ['C', 'B'])
    assert.deepEqual(res.body.data.viewed.map((r) => r.title), ['B', 'A'])
    assert.equal((await alice.get('/api/dashboard/recent?limit=500')).status, 400)
  })
})

describe('GET /api/dashboard/favourites', () => {
  it('returns only the user’s favourites', async () => {
    const a = (await alice.post('/api/resources', note('Fav'))).body.data
    await alice.post('/api/resources', note('Plain'))
    const b = (await bob.post('/api/resources', note('Bob fav'))).body.data
    await alice.patch(`/api/resources/${a._id}/favourite`, { isFavourite: true })
    await bob.patch(`/api/resources/${b._id}/favourite`, { isFavourite: true })

    const res = await alice.get('/api/dashboard/favourites')
    assert.deepEqual(res.body.data.map((r) => r.title), ['Fav'])
  })
})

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

const link = (extra = {}) => ({ type: 'link', title: 'MDN', url: 'https://www.MDN.dev/docs', ...extra })
const note = (extra = {}) => ({ type: 'note', title: 'Ideas', content: 'Write more tests', ...extra })

describe('POST /api/resources', () => {
  it('creates a link and derives its domain', async () => {
    const res = await alice.post('/api/resources', link({ tags: ['Docs', 'docs', 'Web'] }))
    assert.equal(res.status, 201)
    assert.equal(res.body.data.type, 'link')
    assert.equal(res.body.data.metadata.domain, 'mdn.dev')
    assert.deepEqual(res.body.data.tags, ['docs', 'web'])
    assert.equal(res.body.data.userId, alice.user._id)
    assert.equal(res.body.data.__v, undefined)
  })

  it('creates a note', async () => {
    const res = await alice.post('/api/resources', note({ description: 'From the meeting' }))
    assert.equal(res.status, 201)
    assert.equal(res.body.data.content, 'Write more tests')
    assert.equal(res.body.data.isFavourite, false)
  })

  it('rejects non-http URLs, empty notes and unsupported JSON types', async () => {
    for (const url of ['javascript:alert(1)', 'ftp://example.com', 'file:///etc/passwd', 'not a url']) {
      const res = await alice.post('/api/resources', link({ url }))
      assert.equal(res.status, 400, url)
    }
    assert.equal((await alice.post('/api/resources', note({ content: '   ' }))).status, 400)
    assert.equal((await alice.post('/api/resources', { type: 'image', title: 'x', fileUrl: 'https://x.com/a.png' })).status, 400)
  })

  it('ignores userId in the body', async () => {
    const res = await alice.post('/api/resources', note({ userId: bob.user._id }))
    assert.equal(res.body.data.userId, alice.user._id)
  })

  it('assigns a collection the user owns but not one owned by someone else', async () => {
    const mine = (await alice.post('/api/collections', { name: 'Reading' })).body.data
    const theirs = (await bob.post('/api/collections', { name: 'Secret' })).body.data

    const ok = await alice.post('/api/resources', note({ collectionId: mine._id }))
    assert.equal(ok.status, 201)
    assert.equal(ok.body.data.collectionId.name, 'Reading')

    const denied = await alice.post('/api/resources', note({ collectionId: theirs._id }))
    assert.equal(denied.status, 400)
    assert.equal(denied.body.error.details[0].field, 'collectionId')
  })

  it('requires authentication', async () => {
    assert.equal((await request(app).post('/api/resources').send(note())).status, 401)
    assert.equal((await request(app).get('/api/resources')).status, 401)
  })
})

describe('GET /api/resources', () => {
  it('lists only the current user’s resources, newest first, with pagination', async () => {
    for (let i = 1; i <= 3; i++) await alice.post('/api/resources', note({ title: `A${i}` }))
    await bob.post('/api/resources', note({ title: 'B1' }))

    const page1 = await alice.get('/api/resources?limit=2')
    assert.equal(page1.status, 200)
    assert.deepEqual(page1.body.data.map((r) => r.title), ['A3', 'A2'])
    assert.deepEqual(page1.body.meta, { page: 1, limit: 2, total: 3, totalPages: 2, mode: 'browse' })

    const page2 = await alice.get('/api/resources?limit=2&page=2')
    assert.deepEqual(page2.body.data.map((r) => r.title), ['A1'])
  })

  it('filters by collection and validates query parameters', async () => {
    const c = (await alice.post('/api/collections', { name: 'Work' })).body.data
    await alice.post('/api/resources', note({ title: 'In', collectionId: c._id }))
    await alice.post('/api/resources', note({ title: 'Out' }))

    const res = await alice.get(`/api/resources?collectionId=${c._id}`)
    assert.deepEqual(res.body.data.map((r) => r.title), ['In'])
    assert.equal((await alice.get('/api/resources?limit=1000')).status, 400)
    assert.equal((await alice.get('/api/resources?collectionId=abc')).status, 400)
  })
})

describe('GET/PUT/DELETE /api/resources/:id', () => {
  it('reads, updates and deletes a resource', async () => {
    const { _id } = (await alice.post('/api/resources', link())).body.data

    const got = await alice.get(`/api/resources/${_id}`)
    assert.equal(got.status, 200)
    assert.equal(got.body.data.title, 'MDN')

    const updated = await alice.put(`/api/resources/${_id}`, {
      title: 'GitHub',
      url: 'https://github.com/',
      tags: ['code'],
      metadata: { favicon: 'https://github.com/favicon.ico' },
    })
    assert.equal(updated.status, 200)
    assert.equal(updated.body.data.title, 'GitHub')
    assert.equal(updated.body.data.metadata.domain, 'github.com')
    assert.equal(updated.body.data.metadata.favicon, 'https://github.com/favicon.ico')
    assert.deepEqual(updated.body.data.tags, ['code'])

    assert.equal((await alice.delete(`/api/resources/${_id}`)).status, 200)
    assert.equal((await alice.get(`/api/resources/${_id}`)).status, 404)
  })

  it('rejects fields that do not apply to the resource type', async () => {
    const n = (await alice.post('/api/resources', note())).body.data
    const l = (await alice.post('/api/resources', link())).body.data
    assert.equal((await alice.put(`/api/resources/${n._id}`, { url: 'https://x.com' })).status, 400)
    assert.equal((await alice.put(`/api/resources/${l._id}`, { content: 'text' })).status, 400)
    assert.equal((await alice.put(`/api/resources/${n._id}`, {})).status, 400)
  })

  it('does not let the type or owner be changed', async () => {
    const n = (await alice.post('/api/resources', note())).body.data
    const res = await alice.put(`/api/resources/${n._id}`, { title: 'X', type: 'link', userId: bob.user._id })
    assert.equal(res.body.data.type, 'note')
    assert.equal(res.body.data.userId, alice.user._id)
  })

  it('can move a resource out of a collection with null', async () => {
    const c = (await alice.post('/api/collections', { name: 'Work' })).body.data
    const n = (await alice.post('/api/resources', note({ collectionId: c._id }))).body.data
    const res = await alice.put(`/api/resources/${n._id}`, { collectionId: null })
    assert.equal(res.body.data.collectionId, null)
  })

  it('returns 400 for an invalid id', async () => {
    assert.equal((await alice.get('/api/resources/not-an-id')).status, 400)
  })
})

describe('favourite and view', () => {
  it('sets and clears favourite without changing updatedAt', async () => {
    const n = (await alice.post('/api/resources', note())).body.data
    const fav = await alice.patch(`/api/resources/${n._id}/favourite`, { isFavourite: true })
    assert.equal(fav.status, 200)
    assert.equal(fav.body.data.isFavourite, true)
    assert.equal(fav.body.data.updatedAt, n.updatedAt)

    const unfav = await alice.patch(`/api/resources/${n._id}/favourite`, { isFavourite: false })
    assert.equal(unfav.body.data.isFavourite, false)
    assert.equal((await alice.patch(`/api/resources/${n._id}/favourite`, {})).status, 400)
  })

  it('records lastViewedAt', async () => {
    const n = (await alice.post('/api/resources', note())).body.data
    const res = await alice.patch(`/api/resources/${n._id}/view`)
    assert.equal(res.status, 200)
    assert.ok(Date.parse(res.body.data.lastViewedAt) >= Date.parse(n.createdAt))
  })
})

describe('ownership', () => {
  it('hides other users’ resources behind 404 on every route', async () => {
    const { _id } = (await alice.post('/api/resources', note())).body.data
    const url = `/api/resources/${_id}`

    assert.equal((await bob.get(url)).status, 404)
    assert.equal((await bob.put(url, { title: 'pwned' })).status, 404)
    assert.equal((await bob.patch(`${url}/favourite`, { isFavourite: true })).status, 404)
    assert.equal((await bob.patch(`${url}/view`)).status, 404)
    assert.equal((await bob.delete(url)).status, 404)

    const stillThere = await alice.get(url)
    assert.equal(stillThere.body.data.title, 'Ideas')
    assert.equal(stillThere.body.data.isFavourite, false)
    assert.equal(stillThere.body.data.lastViewedAt, null)
  })
})

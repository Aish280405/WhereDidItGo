import './helpers/setup.js'
import { describe, it, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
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

const note = (extra = {}) => ({ type: 'note', title: 'N', content: 'c', ...extra })

describe('collections CRUD', () => {
  it('creates, lists with counts, reads, updates and deletes', async () => {
    const created = await alice.post('/api/collections', { name: 'Work', description: 'Job stuff' })
    assert.equal(created.status, 201)
    assert.equal(created.body.data.resourceCount, 0)
    const id = created.body.data._id

    await alice.post('/api/collections', { name: 'archive' })
    await alice.post('/api/resources', note({ collectionId: id }))
    await alice.post('/api/resources', note({ collectionId: id }))

    const list = await alice.get('/api/collections')
    assert.deepEqual(list.body.data.map((c) => [c.name, c.resourceCount]), [['archive', 0], ['Work', 2]])

    const one = await alice.get(`/api/collections/${id}`)
    assert.equal(one.body.data.resourceCount, 2)

    const updated = await alice.put(`/api/collections/${id}`, { name: 'Career', description: '' })
    assert.equal(updated.body.data.name, 'Career')
    assert.equal(updated.body.data.description, '')
    assert.equal(updated.body.data.resourceCount, 2)
  })

  it('rejects duplicate names per user, ignoring case, and validates input', async () => {
    await alice.post('/api/collections', { name: 'Work' })
    assert.equal((await alice.post('/api/collections', { name: 'WORK' })).status, 409)
    assert.equal((await bob.post('/api/collections', { name: 'Work' })).status, 201)

    const other = (await alice.post('/api/collections', { name: 'Home' })).body.data
    assert.equal((await alice.put(`/api/collections/${other._id}`, { name: 'work' })).status, 409)
    assert.equal((await alice.post('/api/collections', { name: '  ' })).status, 400)
  })

  it('deleting a collection keeps its resources and clears their collectionId', async () => {
    const c = (await alice.post('/api/collections', { name: 'Temp' })).body.data
    const r1 = (await alice.post('/api/resources', note({ collectionId: c._id }))).body.data
    const r2 = (await alice.post('/api/resources', note({ collectionId: c._id }))).body.data

    const res = await alice.delete(`/api/collections/${c._id}`)
    assert.equal(res.status, 200)
    assert.equal(res.body.data.detachedResources, 2)
    assert.equal((await alice.get(`/api/collections/${c._id}`)).status, 404)

    for (const r of [r1, r2]) {
      const got = await alice.get(`/api/resources/${r._id}`)
      assert.equal(got.status, 200)
      assert.equal(got.body.data.collectionId, null)
    }
  })

  it('hides other users’ collections behind 404', async () => {
    const c = (await alice.post('/api/collections', { name: 'Private' })).body.data
    const url = `/api/collections/${c._id}`
    assert.equal((await bob.get(url)).status, 404)
    assert.equal((await bob.put(url, { name: 'x' })).status, 404)
    assert.equal((await bob.delete(url)).status, 404)
    assert.equal((await bob.get('/api/collections')).body.data.length, 0)
    assert.equal((await alice.get(url)).body.data.name, 'Private')
  })
})

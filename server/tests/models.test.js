import { describe, it, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Collection from '../models/Collection.js'
import Resource from '../models/Resource.js'
import { startTestDB, clearTestDB, stopTestDB } from './helpers/db.js'

let user

before(async () => {
  await startTestDB()
  await Promise.all([User.init(), Collection.init(), Resource.init()])
})
after(stopTestDB)
beforeEach(async () => {
  await clearTestDB()
  user = await User.create({ name: 'Ada', email: 'Ada@Example.com', password: 'hash' })
})

describe('User', () => {
  it('lowercases email and hides password in JSON', () => {
    assert.equal(user.email, 'ada@example.com')
    assert.equal('password' in user.toJSON(), false)
  })

  it('does not select password by default', async () => {
    const found = await User.findById(user._id)
    assert.equal(found.password, undefined)
  })

  it('rejects duplicate emails', async () => {
    await assert.rejects(User.create({ name: 'Other', email: 'ada@example.com', password: 'x' }), { code: 11000 })
  })
})

describe('Collection', () => {
  it('rejects duplicate names per user, ignoring case', async () => {
    await Collection.create({ userId: user._id, name: 'Work' })
    await assert.rejects(Collection.create({ userId: user._id, name: 'work' }), { code: 11000 })
  })

  it('allows the same name for different users', async () => {
    const other = await User.create({ name: 'Bob', email: 'bob@example.com', password: 'x' })
    await Collection.create({ userId: user._id, name: 'Work' })
    await assert.doesNotReject(Collection.create({ userId: other._id, name: 'Work' }))
  })
})

describe('Resource', () => {
  const base = () => ({ userId: user._id, title: 'Thing' })

  it('requires a url for links, content for notes and fileUrl for files', async () => {
    await assert.rejects(Resource.create({ ...base(), type: 'link' }), /url/)
    await assert.rejects(Resource.create({ ...base(), type: 'note', content: '   ' }), /content/)
    await assert.rejects(Resource.create({ ...base(), type: 'image' }), /fileUrl/)
    await assert.rejects(Resource.create({ ...base(), type: 'pdf' }), /fileUrl/)
  })

  it('rejects unknown types', async () => {
    await assert.rejects(Resource.create({ ...base(), type: 'video' }), /type/)
  })

  it('normalises and de-duplicates tags, and defaults optional fields', async () => {
    const r = await Resource.create({ ...base(), type: 'note', content: 'hi', tags: [' JS ', 'js', 'Node'] })
    assert.deepEqual([...r.tags], ['js', 'node'])
    assert.equal(r.collectionId, null)
    assert.equal(r.isFavourite, false)
    assert.equal(r.lastViewedAt, null)
  })

  it('limits tags to 20', async () => {
    const tags = Array.from({ length: 21 }, (_, i) => `t${i}`)
    await assert.rejects(Resource.create({ ...base(), type: 'note', content: 'hi', tags }), /at most 20/)
  })

  it('supports text search scoped to a user, weighted toward titles', async () => {
    const other = await User.create({ name: 'Bob', email: 'bob@example.com', password: 'x' })
    await Resource.create({ userId: user._id, title: 'Docker cheatsheet', type: 'note', content: 'containers' })
    await Resource.create({ userId: user._id, title: 'Cooking', type: 'note', content: 'docker for dinner' })
    await Resource.create({ userId: other._id, title: 'Docker secrets', type: 'note', content: 'x' })

    const found = await Resource.find(
      { userId: user._id, $text: { $search: 'docker' } },
      { score: { $meta: 'textScore' } },
    ).sort({ score: { $meta: 'textScore' } })

    assert.deepEqual(found.map((r) => r.title), ['Docker cheatsheet', 'Cooking'])
  })

  it('finds links by domain through the text index', async () => {
    await Resource.create({
      ...base(), type: 'link', url: 'https://github.com/x', metadata: { domain: 'github.com' },
    })
    const found = await Resource.find({ userId: user._id, $text: { $search: 'github' } })
    assert.equal(found.length, 1)
  })

  it('creates the expected indexes', async () => {
    const names = (await Resource.collection.indexes()).map((i) => i.name)
    assert.ok(names.includes('resource_text_search'))
    assert.ok(names.includes('userId_1_createdAt_-1'))
  })
})

after(() => mongoose.connection.close())

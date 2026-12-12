import './helpers/setup.js'
import { describe, it, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import app from '../app.js'
import User from '../models/User.js'
import Resource from '../models/Resource.js'
import Collection from '../models/Collection.js'
import RevokedToken from '../models/RevokedToken.js'
import { setStorageProvider } from '../services/storage.service.js'
import { startTestDB, clearTestDB, stopTestDB } from './helpers/db.js'
import { createUser } from './helpers/auth.js'

// Minimal valid file headers
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)])
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)])
const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(64)])
const EXE = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(64)])

let alice, bob, stored, removed, failNextUpload

const fakeStorage = {
  async upload({ type, userId }) {
    if (failNextUpload) {
      failNextUpload = false
      const { default: ApiError } = await import('../utils/ApiError.js')
      throw new ApiError(502, 'Could not store the file. Please try again.')
    }
    const publicId = `wheredidit-go/${userId}/${stored.length}`
    stored.push({ publicId, type })
    return { url: `https://res.cloudinary.com/demo/${type}/upload/${publicId}`, publicId }
  },
  async remove({ publicId }) {
    removed.push(publicId)
  },
}

before(async () => {
  await startTestDB()
  await Promise.all([User.init(), Resource.init(), Collection.init(), RevokedToken.init()])
  setStorageProvider(fakeStorage)
})
after(async () => {
  setStorageProvider(null)
  await stopTestDB()
})
beforeEach(async () => {
  await clearTestDB()
  stored = []
  removed = []
  failNextUpload = false
  alice = await createUser('Alice')
  bob = await createUser('Bob')
})

const upload = (user, { buffer, filename, contentType }, fields = {}) => {
  let req = request(app).post('/api/resources/upload').set('Authorization', `Bearer ${user.token}`)
  for (const [k, v] of Object.entries(fields)) req = req.field(k, v)
  return buffer ? req.attach('file', buffer, { filename, contentType }) : req
}

describe('POST /api/resources/upload', () => {
  it('stores an image and saves its metadata, defaulting the title to the file name', async () => {
    const res = await upload(alice, { buffer: PNG, filename: 'Screenshot 2025.png', contentType: 'image/png' }, { tags: '["Design","ui"]', isFavourite: 'true' })
    assert.equal(res.status, 201, JSON.stringify(res.body))
    const r = res.body.data
    assert.equal(r.type, 'image')
    assert.equal(r.title, 'Screenshot 2025')
    assert.match(r.fileUrl, /^https:\/\/res\.cloudinary\.com\//)
    assert.deepEqual(r.tags, ['design', 'ui'])
    assert.equal(r.isFavourite, true)
    assert.equal(r.metadata.originalName, 'Screenshot 2025.png')
    assert.equal(r.metadata.mimeType, 'image/png')
    assert.equal(r.metadata.sizeBytes, PNG.length)
    assert.equal(r.metadata.publicId, undefined, 'storage id stays internal')
    assert.match(stored[0].publicId, new RegExp(alice.user._id))
  })

  it('stores a PDF with a title, description and collection', async () => {
    const c = (await alice.post('/api/collections', { name: 'Docs' })).body.data
    const res = await upload(alice, { buffer: PDF, filename: 'lease.pdf', contentType: 'application/pdf' }, {
      title: 'Lease', description: 'Signed copy', collectionId: c._id,
    })
    assert.equal(res.status, 201)
    assert.equal(res.body.data.type, 'pdf')
    assert.equal(res.body.data.collectionId.name, 'Docs')
    assert.equal(stored[0].type, 'pdf')
  })

  it('rejects disallowed types, mismatched contents and missing files', async () => {
    const exe = await upload(alice, { buffer: EXE, filename: 'app.exe', contentType: 'application/octet-stream' })
    assert.equal(exe.status, 400)

    const disguised = await upload(alice, { buffer: EXE, filename: 'cat.png', contentType: 'image/png' })
    assert.equal(disguised.status, 400)
    assert.equal(disguised.body.error.details[0].field, 'file')

    const mismatch = await upload(alice, { buffer: JPEG, filename: 'cat.png', contentType: 'image/png' })
    assert.equal(mismatch.status, 400)

    const svg = await upload(alice, { buffer: Buffer.from('<svg/>'.padEnd(64)), filename: 'x.svg', contentType: 'image/svg+xml' })
    assert.equal(svg.status, 400)

    const none = await upload(alice, {}, { title: 'x' })
    assert.equal(none.status, 400)
    assert.equal(stored.length, 0, 'nothing reached storage')
  })

  it('rejects files over 10 MB with 413', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(10 * 1024 * 1024)])
    const res = await upload(alice, { buffer: big, filename: 'big.png', contentType: 'image/png' })
    assert.equal(res.status, 413)
    assert.equal(stored.length, 0)
  })

  it('validates text fields and collection ownership before storing anything', async () => {
    const theirs = (await bob.post('/api/collections', { name: 'Bob' })).body.data
    const file = { buffer: PNG, filename: 'a.png', contentType: 'image/png' }
    assert.equal((await upload(alice, file, { tags: 'not-json' })).status, 400)
    assert.equal((await upload(alice, file, { title: 'x'.repeat(201) })).status, 400)
    assert.equal((await upload(alice, file, { collectionId: theirs._id })).status, 400)
    assert.equal(stored.length, 0)
  })

  it('reports storage failures without saving a record', async () => {
    failNextUpload = true
    const res = await upload(alice, { buffer: PNG, filename: 'a.png', contentType: 'image/png' })
    assert.equal(res.status, 502)
    assert.equal(await Resource.countDocuments(), 0)
  })

  it('strips paths from file names', async () => {
    const res = await upload(alice, { buffer: PNG, filename: '..\\..\\evil\\photo.png', contentType: 'image/png' })
    assert.equal(res.body.data.metadata.originalName, 'photo.png')
  })

  it('requires authentication', async () => {
    const res = await request(app).post('/api/resources/upload').attach('file', PNG, { filename: 'a.png', contentType: 'image/png' })
    assert.equal(res.status, 401)
  })
})

describe('deleting file resources', () => {
  it('removes the stored file too', async () => {
    const r = (await upload(alice, { buffer: PNG, filename: 'a.png', contentType: 'image/png' })).body.data
    assert.equal((await alice.delete(`/api/resources/${r._id}`)).status, 200)
    assert.deepEqual(removed, [stored[0].publicId])
  })

  it('does not touch storage when deleting notes and links', async () => {
    const n = (await alice.post('/api/resources', { type: 'note', title: 'n', content: 'c' })).body.data
    await alice.delete(`/api/resources/${n._id}`)
    assert.deepEqual(removed, [])
  })
})

describe('link titles', () => {
  it('defaults a link title to its domain', async () => {
    const res = await alice.post('/api/resources', { type: 'link', url: 'https://www.example.com/page' })
    assert.equal(res.status, 201)
    assert.equal(res.body.data.title, 'example.com')
  })
})

// Regression tests for problems found in the Phase 11 code review.
import './helpers/setup.js'
import { describe, it, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'

import zlib from 'node:zlib'
import request from 'supertest'
import app from '../app.js'
import User from '../models/User.js'
import Resource from '../models/Resource.js'
import Collection from '../models/Collection.js'
import RevokedToken from '../models/RevokedToken.js'
import { extractMetadata } from '../utils/html.js'
import { checkUrl, isPublicAddress } from '../utils/netGuard.js'
import { fetchLinkMetadata } from '../services/metadata.service.js'
import { setStorageProvider } from '../services/storage.service.js'
import { startTestDB, clearTestDB, stopTestDB } from './helpers/db.js'
import { createUser } from './helpers/auth.js'


describe('HTML parsing stays linear on hostile pages', () => {
  for (const unit of ['<meta ', '<script ', '<!-- ', '<link ', '< ', '<title>', '<style>', '<meta content="']) {
    it(`1 MB of "${unit}" parses quickly`, () => {
      const html = '<html><head>' + unit.repeat(Math.ceil((1024 * 1024) / unit.length))
      const started = performance.now()
      extractMetadata(html)
      assert.ok(performance.now() - started < 500, `took ${performance.now() - started} ms`)
    })
  }
  it('still finds metadata after skipping scripts, styles and comments', () => {
    const m = extractMetadata(`<head><script>if (a < b) document.write('<meta property="og:title" content="x">')</script><style>a>b{}</style><!-- <title>no</title> --><title>Real</title><meta property="og:description" content="D"></head><body><meta property="og:title" content="body"></body>`)
    assert.equal(m.title, 'Real')
    assert.equal(m.description, 'D')
  })
})

describe('fetch always settles', () => {
  let server, port
  const opts = () => ({
    resolve: (_h, _o, cb) => cb(null, [{ address: '127.0.0.1', family: 4 }]),
    isAllowedAddress: (a) => a === '127.0.0.1',
    allowedPorts: new Set([String(port)]),
  })
  before(async () => {
    server = http.createServer((req, res) => {
      if (req.url === '/truncated-gzip') {
        const full = zlib.gzipSync('<html><head><title>Never finished</title>' + 'x'.repeat(50000))
        res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Encoding': 'gzip' })
        res.write(full.subarray(0, 40))
        setTimeout(() => res.socket.destroy(), 50)
      } else if (req.url === '/bad%E0%A4%A') {
        res.writeHead(200, { 'Content-Type': 'image/png' })
        res.end(Buffer.alloc(20))
      } else {
        res.writeHead(404)
        res.end()
      }
    })
    await new Promise((r) => server.listen(0, '127.0.0.1', r))
    port = server.address().port
  })
  after(() => {
    server.closeAllConnections()
    server.close()
  })

  it('rejects promptly when a gzip response is cut off', async () => {
    const started = Date.now()
    await assert.rejects(fetchLinkMetadata(`http://site.test:${port}/truncated-gzip`, { ...opts(), timeoutMs: 3000 }), (e) => e.statusCode === 422)
    assert.ok(Date.now() - started < 2000, `took ${Date.now() - started} ms`)
  })

  it('handles malformed percent-encoding in a direct image URL', async () => {
    const m = await fetchLinkMetadata(`http://site.test:${port}/bad%E0%A4%A`, opts())
    assert.equal(m.title, 'bad%E0%A4%A')
  })
})

describe('more IPv6 forms that embed IPv4 are blocked', () => {
  it('blocks IPv4-compatible, IPv4-translated and local-use NAT64 addresses', () => {
    for (const host of ['[::127.0.0.1]', '[::ffff:0:127.0.0.1]', '[64:ff9b:1::7f00:1]', '[::a9fe:a9fe]']) {
      assert.notEqual(checkUrl(new URL(`http://${host}/`)), null, host)
    }
    assert.equal(isPublicAddress('2606:4700:4700::1111'), true)
  })
})

describe('client errors get 4xx, not 500', () => {
  let alice
  before(async () => {
    await startTestDB()
    await Promise.all([User.init(), Resource.init(), Collection.init(), RevokedToken.init()])
  })
  after(async () => {
    setStorageProvider(null)
    await stopTestDB()
  })
  beforeEach(async () => {
    await clearTestDB()
    alice = await createUser('Alice')
  })

  it('unsupported JSON charset is 415', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json; charset=foo').send('{"email":"a@b.co","password":"x"}')
    assert.equal(res.status, 415)
    assert.equal(res.body.success, false)
  })

  it('a truncated or boundary-less multipart body is 400', async () => {
    for (const [type, body] of [
      ['multipart/form-data; boundary=XYZ', '--XYZ\r\nContent-Disposition: form-data; name="file"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n\x89PNG'],
      ['multipart/form-data', 'nothing'],
    ]) {
      const res = await request(app).post('/api/resources/upload').set('Authorization', `Bearer ${alice.token}`).set('Content-Type', type).send(body)
      assert.equal(res.status, 400, `${type}: ${JSON.stringify(res.body)}`)
    }
  })

  it('keeps non-ASCII characters in uploaded file names', async () => {
    setStorageProvider({ upload: async ({ type }) => ({ url: `https://res.cloudinary.com/demo/${type}/upload/x`, publicId: 'x' }), remove: async () => {} })
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)])
    const res = await request(app)
      .post('/api/resources/upload')
      .set('Authorization', `Bearer ${alice.token}`)
      .attach('file', png, { filename: 'café menu – 日本.png', contentType: 'image/png' })
    assert.equal(res.status, 201)
    assert.equal(res.body.data.metadata.originalName, 'café menu – 日本.png')
    assert.equal(res.body.data.title, 'café menu – 日本')
  })

  it('deleting a collection does not change its resources’ updatedAt', async () => {
    const c = (await alice.post('/api/collections', { name: 'Temp' })).body.data
    const r = (await alice.post('/api/resources', { type: 'note', title: 'n', content: 'c', collectionId: c._id })).body.data
    await new Promise((resolve) => setTimeout(resolve, 20))
    await alice.delete(`/api/collections/${c._id}`)
    const after = (await alice.get(`/api/resources/${r._id}`)).body.data
    assert.equal(after.collectionId, null)
    assert.equal(after.updatedAt, r.updatedAt)
  })
})


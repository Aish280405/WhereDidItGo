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
import { fetchLinkMetadata, setMetadataOptions } from '../services/metadata.service.js'
import { checkUrl, isPublicAddress } from '../utils/netGuard.js'
import { extractMetadata } from '../utils/html.js'
import { startTestDB, clearTestDB, stopTestDB } from './helpers/db.js'
import { createUser } from './helpers/auth.js'

// ---- A local website the tests can control --------------------------------------------
let server, port
const routes = {
  '/article': (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(`<!doctype html><html><head>
      <title>Fallback title</title>
      <meta property="og:title" content="Rust &amp; WebAssembly &#8212; a guide">
      <meta name="description" content="Plain description">
      <meta property="og:description" content="OG description">
      <meta property="og:image" content="/images/cover.png">
      <meta property="og:site_name" content="Example Blog">
      <link rel="apple-touch-icon" href="/apple.png">
      <link rel="icon" type="image/png" sizes="32x32" href="/icon-32.png">
      <script>var x = '<meta property="og:title" content="from script">'</script>
    </head><body>Hello</body></html>`)
  },
  '/twitter': (req, res) => {
    res.setHeader('Content-Type', 'text/html')
    res.end(`<html><head><meta name="twitter:title" content="Tweet title"><meta name="twitter:image" content="https://cdn.example.com/t.jpg"></head></html>`)
  },
  '/bare': (req, res) => {
    res.setHeader('Content-Type', 'text/html')
    res.end(`<html><head><title>  Just a   title </title></head></html>`)
  },
  '/latin1': (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=windows-1252')
    res.end(Buffer.concat([Buffer.from('<html><head><title>Caf'), Buffer.from([0xe9]), Buffer.from('</title></head></html>')]))
  },
  '/gzip': (req, res) => {
    res.setHeader('Content-Type', 'text/html')
    res.setHeader('Content-Encoding', 'gzip')
    res.end(zlib.gzipSync('<html><head><title>Compressed</title></head></html>'))
  },
  '/bomb': (req, res) => {
    // 50 MB of spaces, gzipped to about 50 KB, with no </head>.
    res.setHeader('Content-Type', 'text/html')
    res.setHeader('Content-Encoding', 'gzip')
    res.end(zlib.gzipSync(Buffer.concat([Buffer.from('<html><head><title>Bomb</title>'), Buffer.alloc(50 * 1024 * 1024, 32)])))
  },
  '/endless': (req, res) => {
    res.setHeader('Content-Type', 'text/html')
    res.write('<html><head><title>Endless</title>')
    const id = setInterval(() => res.write('x'.repeat(64 * 1024)), 1)
    res.on('close', () => clearInterval(id))
  },
  '/image': (req, res) => {
    res.setHeader('Content-Type', 'image/png')
    res.end(Buffer.alloc(100))
  },
  '/missing': (req, res) => {
    res.statusCode = 404
    res.end('nope')
  },
  '/slow': () => {}, // never responds
  '/redirect': (req, res) => redirect(res, '/article'),
  '/redirect-other-host': (req, res) => redirect(res, `http://other.test:${port}/bare`),
  '/redirect-metadata-ip': (req, res) => redirect(res, 'http://169.254.169.254/latest/meta-data/'),
  '/redirect-localhost': (req, res) => redirect(res, `http://localhost:${port}/article`),
  '/redirect-private-name': (req, res) => redirect(res, `http://evil.test:${port}/article`),
  '/redirect-ftp': (req, res) => redirect(res, 'ftp://site.test/file'),
  '/loop': (req, res) => redirect(res, '/loop'),
}
function redirect(res, location) {
  res.statusCode = 302
  res.setHeader('Location', location)
  res.end()
}

// Test DNS: *.test names point at the local server, evil.test points at a private address.
const hosts = { 'site.test': '127.0.0.1', 'other.test': '127.0.0.1', 'evil.test': '10.0.0.5' }
const testResolve = (host, _opts, cb) => {
  const address = hosts[host]
  if (!address) return cb(Object.assign(new Error('not found'), { code: 'ENOTFOUND' }))
  cb(null, [{ address, family: 4 }])
}
// Allow only the local test server; everything else private stays blocked.
const testOptions = () => ({
  resolve: testResolve,
  isAllowedAddress: (a) => a === '127.0.0.1' || isPublicAddress(a),
  allowedPorts: new Set(['', String(port)]),
})
const fetchTest = (path, extra) => fetchLinkMetadata(`http://site.test:${port}${path}`, { ...testOptions(), ...extra })

before(async () => {
  server = http.createServer((req, res) => (routes[req.url] ?? routes['/missing'])(req, res))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  port = server.address().port
})
after(() => {
  server.closeAllConnections()
  server.close()
})

// ---- Address rules ------------------------------------------------------------------------
describe('isPublicAddress', () => {
  it('blocks loopback, private, link-local, CGNAT, reserved and their IPv6 forms', () => {
    for (const a of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255', '198.18.0.1', '::1', '::', 'fc00::1', 'fd12::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '64:ff9b::a9fe:a9fe', '64:ff9b::7f00:1']) {
      assert.equal(isPublicAddress(a), false, a)
    }
  })
  it('allows ordinary public addresses', () => {
    for (const a of ['8.8.8.8', '1.1.1.1', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111', '64:ff9b::808:808']) {
      assert.equal(isPublicAddress(a), true, a)
    }
  })
})

describe('checkUrl', () => {
  const check = (u) => checkUrl(new URL(u))
  it('accepts normal web addresses', () => {
    assert.equal(check('https://example.com/a?b=c'), null)
    assert.equal(check('http://example.com:80/'), null)
  })
  it('rejects other protocols, ports, credentials, localhost and private hosts', () => {
    for (const u of ['ftp://example.com', 'file:///etc/passwd', 'http://example.com:22/', 'http://example.com:6379/', 'http://user:pw@example.com/', 'http://localhost/', 'http://LOCALHOST./', 'http://app.localhost/', 'http://printer.local/', 'http://db.internal/', 'http://intranet/', 'http://127.0.0.1/', 'http://[::1]/', 'http://[::ffff:7f00:1]/', 'http://169.254.169.254/', 'http://0x7f000001/', 'http://2130706433/', 'http://0177.0.0.1/']) {
      assert.notEqual(check(u), null, u)
    }
  })
})

// ---- HTML parsing ------------------------------------------------------------------------
describe('extractMetadata', () => {
  it('ignores tags inside scripts and comments and decodes entities', () => {
    const m = extractMetadata(`<head><!-- <meta property="og:title" content="comment"> --><script>'<title>no</title>'</script><title>A &lt;b&gt; &#x27;c&#39; &amp;amp;</title></head>`)
    assert.equal(m.title, "A <b> 'c' &amp;")
  })
  it('handles single quotes, unquoted values and attribute order', () => {
    const m = extractMetadata(`<head><meta content='Desc' name=description><META CONTENT="T" PROPERTY="og:title"></head>`)
    assert.equal(m.description, 'Desc')
    assert.equal(m.title, 'T')
  })
})

// ---- Fetching ----------------------------------------------------------------------------
describe('fetchLinkMetadata', () => {
  it('prefers Open Graph, resolves relative URLs and picks a small icon', async () => {
    const m = await fetchTest('/article')
    assert.equal(m.title, 'Rust & WebAssembly — a guide')
    assert.equal(m.description, 'OG description')
    assert.equal(m.siteName, 'Example Blog')
    assert.equal(m.previewImage, `http://site.test:${port}/images/cover.png`)
    assert.equal(m.favicon, `http://site.test:${port}/icon-32.png`)
    assert.equal(m.domain, 'site.test')
  })

  it('falls back to Twitter tags, then <title>, then /favicon.ico', async () => {
    const t = await fetchTest('/twitter')
    assert.equal(t.title, 'Tweet title')
    assert.equal(t.previewImage, 'https://cdn.example.com/t.jpg')
    const b = await fetchTest('/bare')
    assert.equal(b.title, 'Just a title')
    assert.equal(b.description, '')
    assert.equal(b.favicon, `http://site.test:${port}/favicon.ico`)
  })

  it('decodes the declared charset and gzip responses', async () => {
    assert.equal((await fetchTest('/latin1')).title, 'Café')
    assert.equal((await fetchTest('/gzip')).title, 'Compressed')
  })

  it('stops reading at the size limit for compression bombs and endless pages', async () => {
    const started = Date.now()
    assert.equal((await fetchTest('/bomb')).title, 'Bomb')
    assert.equal((await fetchTest('/endless', { maxBytes: 256 * 1024 })).title, 'Endless')
    assert.ok(Date.now() - started < 3000)
  })

  it('treats a direct image link as its own preview', async () => {
    const m = await fetchTest('/image')
    assert.equal(m.previewImage, `http://site.test:${port}/image`)
  })

  it('follows safe redirects, including to another public host', async () => {
    assert.equal((await fetchTest('/redirect')).title, 'Rust & WebAssembly — a guide')
    const m = await fetchTest('/redirect-other-host')
    assert.equal(m.domain, 'other.test')
    assert.equal(m.finalUrl, `http://other.test:${port}/bare`)
  })

  it('refuses redirects to metadata IPs, localhost, private DNS names and other protocols', async () => {
    for (const path of ['/redirect-metadata-ip', '/redirect-localhost', '/redirect-private-name', '/redirect-ftp']) {
      await assert.rejects(fetchTest(path), (err) => err.statusCode === 400, path)
    }
  })

  it('gives up after too many redirects, on errors and on timeouts', async () => {
    await assert.rejects(fetchTest('/loop'), (e) => e.statusCode === 422 && /redirected too many/.test(e.message))
    await assert.rejects(fetchTest('/missing'), (e) => e.statusCode === 422 && /404/.test(e.message))
    await assert.rejects(fetchTest('/slow', { timeoutMs: 300 }), (e) => e.statusCode === 422 && /too long/.test(e.message))
    await assert.rejects(fetchLinkMetadata('http://nowhere.test/', testOptions()), (e) => /could not be found/.test(e.message))
  })

  it('with default settings, refuses the local server outright', async () => {
    await assert.rejects(fetchLinkMetadata(`http://127.0.0.1:${port}/article`), (e) => e.statusCode === 400)
    await assert.rejects(fetchLinkMetadata('http://localhost/'), (e) => e.statusCode === 400)
  })
})

// ---- API ---------------------------------------------------------------------------------
describe('POST /api/resources/link-preview and saving links', () => {
  let alice
  before(async () => {
    await startTestDB()
    await Promise.all([User.init(), Resource.init(), Collection.init(), RevokedToken.init()])
  })
  after(stopTestDB)
  beforeEach(async () => {
    await clearTestDB()
    alice = await createUser('Alice')
  })

  it('requires auth and validates the URL', async () => {
    assert.equal((await request(app).post('/api/resources/link-preview').send({ url: 'https://example.com' })).status, 401)
    assert.equal((await alice.post('/api/resources/link-preview', { url: 'javascript:alert(1)' })).status, 400)
    const blocked = await alice.post('/api/resources/link-preview', { url: 'http://169.254.169.254/latest/meta-data/' })
    assert.equal(blocked.status, 400)
    assert.equal(blocked.body.error.message, 'That address is not allowed')
  })

  it('returns preview data for a reachable page', async () => {
    setMetadataOptions(testOptions())
    try {
      const res = await alice.post('/api/resources/link-preview', { url: `http://site.test:${port}/article` })
      assert.equal(res.status, 200)
      assert.equal(res.body.data.title, 'Rust & WebAssembly — a guide')
    } finally {
      setMetadataOptions({ resolve: (_h, _o, cb) => cb(Object.assign(new Error('off'), { code: 'ENOTFOUND' })) })
    }
  })

  it('fills in details automatically when a link is saved without metadata', async () => {
    setMetadataOptions(testOptions())
    try {
      const res = await alice.post('/api/resources', { type: 'link', url: `http://site.test:${port}/article`, tags: ['rust'] })
      assert.equal(res.status, 201)
      assert.equal(res.body.data.title, 'Rust & WebAssembly — a guide')
      assert.equal(res.body.data.description, 'OG description')
      assert.equal(res.body.data.metadata.previewImage, `http://site.test:${port}/images/cover.png`)

      // A title the user typed wins over the page's own title.
      const mine = await alice.post('/api/resources', { type: 'link', url: `http://site.test:${port}/article`, title: 'My name for it' })
      assert.equal(mine.body.data.title, 'My name for it')
      assert.equal(mine.body.data.description, 'OG description')

      // Sending metadata means the client already previewed it, so nothing is fetched or overwritten.
      const reviewed = await alice.post('/api/resources', { type: 'link', url: `http://site.test:${port}/article`, metadata: { previewImage: '' } })
      assert.equal(reviewed.body.data.title, 'site.test')
      assert.equal(reviewed.body.data.metadata.previewImage, '')
    } finally {
      setMetadataOptions({ resolve: (_h, _o, cb) => cb(Object.assign(new Error('off'), { code: 'ENOTFOUND' })) })
    }
  })

  it('still saves the link when its page cannot be fetched', async () => {
    const res = await alice.post('/api/resources', { type: 'link', url: 'https://unreachable.example/page' })
    assert.equal(res.status, 201)
    assert.equal(res.body.data.title, 'unreachable.example')
  })
})

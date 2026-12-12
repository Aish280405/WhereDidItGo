import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import zlib from 'node:zlib'
import { pipeline } from 'node:stream'
import ApiError from '../utils/ApiError.js'
import { extractMetadata } from '../utils/html.js'
import { checkUrl, guardedLookup, isPublicAddress } from '../utils/netGuard.js'
import { domainOf, isHttpUrl } from '../utils/url.js'

const DEFAULTS = {
  timeoutMs: 8000, // whole operation, including redirects
  maxRedirects: 5,
  maxBytes: 1024 * 1024, // decompressed bytes read from the page; previews only need the <head>
  resolve: dns.lookup,
  isAllowedAddress: isPublicAddress,
  allowedPorts: undefined,
}

let configured = { ...DEFAULTS }

/** Tests swap DNS and address rules so they can run against a local server without the internet. */
export function setMetadataOptions(overrides) {
  configured = { ...DEFAULTS, ...overrides }
}

const USER_AGENT = 'Mozilla/5.0 (compatible; WhereDidItGoBot/1.0; +link-preview)'

class FetchError extends Error {}

function decompressor(res) {
  const encoding = (res.headers['content-encoding'] || '').toLowerCase()
  if (encoding === 'gzip' || encoding === 'x-gzip') return zlib.createGunzip()
  if (encoding === 'deflate') return zlib.createInflate()
  if (encoding === 'br') return zlib.createBrotliDecompress()
  return null
}

/** One HTTP GET with no automatic redirects. Resolves with status, headers and (for HTML) the body. */
function requestOnce(url, opts, signal) {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === 'https:' ? https : http
    const req = mod.request(
      url,
      {
        method: 'GET',
        agent: false,
        signal,
        lookup: guardedLookup(opts.resolve, opts.isAllowedAddress),
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'Accept-Language': 'en;q=0.9,*;q=0.5',
        },
      },
      (res) => {
        const status = res.statusCode ?? 0
        const contentType = String(res.headers['content-type'] || '').toLowerCase()
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume()
          return resolve({ status, location: res.headers.location })
        }
        if (status < 200 || status >= 300) {
          res.resume()
          return reject(new FetchError(`The website responded with status ${status}`))
        }
        if (!/text\/html|application\/xhtml\+xml/.test(contentType)) {
          res.destroy()
          return resolve({ status, contentType })
        }

        const chunks = []
        let size = 0
        let done = false
        const finish = () => {
          if (done) return
          done = true
          res.destroy()
          stream.destroy()
          resolve({ status, contentType, body: Buffer.concat(chunks) })
        }
        const fail = (err) => {
          if (done) return
          done = true
          res.destroy()
          reject(new FetchError(`Could not read the page: ${err?.message ?? 'connection closed'}`))
        }
        // pipeline() forwards errors and early socket closes from `res` to the decompressor,
        // so a truncated compressed response always settles instead of hanging.
        const unzip = decompressor(res)
        const stream = unzip ? pipeline(res, unzip, (err) => err && fail(err)) : res
        res.on('aborted', () => fail(new Error('connection closed early')))
        res.on('error', fail)
        stream.on('data', (chunk) => {
          const room = opts.maxBytes - size
          chunks.push(room < chunk.length ? chunk.subarray(0, room) : chunk)
          size += Math.min(chunk.length, room)
          // Stop as soon as the head is complete or the size limit is reached.
          if (size >= opts.maxBytes || /<\/head\s*>/i.test(chunk.toString('latin1'))) finish()
        })
        stream.on('end', finish)
        stream.on('error', fail)
        stream.on('close', () => !done && fail(new Error('connection closed early')))
      },
    )
    req.on('error', reject)
    req.end()
  })
}

function charsetOf(contentType, body) {
  const fromHeader = contentType.match(/charset=["']?([\w-]+)/i)?.[1]
  if (fromHeader) return fromHeader
  const head = body.subarray(0, 4096).toString('latin1')
  return head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] ?? 'utf-8'
}

function decode(body, contentType) {
  try {
    return new TextDecoder(charsetOf(contentType, body)).decode(body)
  } catch {
    return new TextDecoder('utf-8').decode(body)
  }
}

/** Resolve a possibly relative URL against the page, keeping only http(s) results. */
function absolute(value, base) {
  if (!value) return ''
  try {
    const url = new URL(value, base)
    return isHttpUrl(url.href) && url.href.length <= 2048 ? url.href : ''
  } catch {
    return ''
  }
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

/**
 * Fetch a web page and return its preview metadata:
 * { url, finalUrl, domain, title, description, favicon, previewImage, siteName }
 *
 * SSRF protections: http/https only, standard ports only, no credentials in URLs,
 * localhost and private, link-local and reserved addresses refused both by name and at
 * connect time (so DNS rebinding can't get around it), every redirect re-checked,
 * at most 5 redirects, an 8 second overall timeout, and at most 1 MB read after decompression.
 */
export async function fetchLinkMetadata(rawUrl, overrides = {}) {
  const opts = { ...configured, ...overrides }
  let url
  try {
    url = new URL(rawUrl)
  } catch {
    throw ApiError.badRequest('Validation failed', [{ field: 'url', message: 'Enter a valid http or https URL' }])
  }

  const controller = new AbortController()
  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(Object.assign(new Error('timeout'), { name: 'AbortError' }))
    }, opts.timeoutMs)
  })
  try {
    // Race against the deadline as a backstop, so no stuck stream can keep a request open.
    return await Promise.race([fetchWithRedirects(url, rawUrl, opts, controller.signal), deadline])
  } catch (err) {
    if (err instanceof ApiError) throw err
    if (err?.code === 'EBLOCKED') throw ApiError.badRequest('That address is not allowed')
    let reason = err instanceof FetchError ? err.message : 'Could not reach the website'
    if (controller.signal.aborted || err?.name === 'AbortError') reason = 'The website took too long to respond'
    else if (err?.code === 'ENOTFOUND' || err?.code === 'EAI_AGAIN') reason = 'That website could not be found'
    else if (/certificate|SSL|TLS/i.test(err?.message ?? '')) reason = 'The website’s security certificate is not valid'
    throw new ApiError(422, `Couldn’t load a preview. ${reason}.`)
  } finally {
    clearTimeout(timer)
  }
}

/** Follow redirects by hand so every hop is checked before connecting. */
async function fetchWithRedirects(startUrl, rawUrl, opts, signal) {
  let url = startUrl
  for (let hop = 0; ; hop++) {
    const problem = checkUrl(url, opts.allowedPorts ? { allowedPorts: opts.allowedPorts } : undefined)
    if (problem) throw ApiError.badRequest(problem)

    const res = await requestOnce(url, opts, signal)
    if (res.location) {
      if (hop >= opts.maxRedirects) throw new FetchError('The website redirected too many times')
      url = new URL(res.location, url)
      continue
    }

    const domain = domainOf(url.href)
    const base = { url: rawUrl, finalUrl: url.href, domain, title: '', description: '', favicon: '', previewImage: '', siteName: '' }

    // A direct link to an image is its own preview.
    if (!res.body) {
      return { ...base, title: safeDecode(url.pathname.split('/').pop() || '') || domain, previewImage: /^image\//.test(res.contentType) ? url.href : '' }
    }

    const found = extractMetadata(decode(res.body, res.contentType))
    return {
      ...base,
      title: cut(found.title || found.siteName || domain, 200),
      description: cut(found.description, 1000),
      siteName: cut(found.siteName, 100),
      previewImage: absolute(found.image, url),
      favicon: absolute(found.icon, url) || absolute('/favicon.ico', url),
    }
  }
}

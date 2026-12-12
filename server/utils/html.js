const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', copy: '©', reg: '®', trade: '™', middot: '·', bull: '•' }

export function decodeEntities(text = '') {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (match, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : match
    }
    return NAMED[code.toLowerCase()] ?? match
  })
}

const MAX_TAG_LENGTH = 8 * 1024

/** Attributes of one start tag. The tag is bounded in length, so this regex runs on a small string. */
function parseAttributes(tag) {
  const attrs = {}
  for (const m of tag.slice(0, MAX_TAG_LENGTH).matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)) {
    const name = m[1].toLowerCase()
    if (attrs[name] === undefined) attrs[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '')
  }
  return attrs
}

const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim()
const isNameChar = (c) => /[a-zA-Z0-9-]/.test(c)

/**
 * Walk the document once, collecting <meta>, <link> and <title> from the head.
 *
 * Every search is a forward indexOf from the current position, and the scan stops for good
 * the first time something is left unclosed (an unterminated comment, script or tag). So the
 * work is linear in the input size even for hostile pages full of unclosed "<meta " or "<!--".
 * Regex scanning with lazy quantifiers was quadratic here: a crafted 1 MB page took about a minute.
 */
function scanHead(html) {
  const lower = html.toLowerCase()
  const metas = []
  const links = []
  let title
  let i = 0

  while (i < html.length) {
    const lt = html.indexOf('<', i)
    if (lt === -1) break

    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4)
      if (end === -1) break
      i = end + 3
      continue
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') {
      const end = html.indexOf('>', lt + 2)
      if (end === -1) break
      i = end + 1
      continue
    }

    const closing = html[lt + 1] === '/'
    let nameEnd = lt + (closing ? 2 : 1)
    while (nameEnd < html.length && isNameChar(html[nameEnd])) nameEnd++
    const name = lower.slice(lt + (closing ? 2 : 1), nameEnd)
    if (!name) {
      i = lt + 1
      continue
    }

    if (closing) {
      if (name === 'head') break
      const end = html.indexOf('>', nameEnd)
      if (end === -1) break
      i = end + 1
      continue
    }
    if (name === 'body') break

    const tagEnd = html.indexOf('>', nameEnd)
    if (tagEnd === -1) break
    const tag = html.slice(lt, tagEnd + 1)

    if (name === 'script' || name === 'style' || name === 'noscript' || name === 'template' || name === 'title') {
      // Raw text: skip to the matching close tag without looking inside.
      const close = lower.indexOf(`</${name}`, tagEnd + 1)
      if (close === -1) break
      if (name === 'title' && title === undefined) title = html.slice(tagEnd + 1, close)
      const closeEnd = html.indexOf('>', close)
      if (closeEnd === -1) break
      i = closeEnd + 1
      continue
    }

    if (name === 'meta') metas.push(parseAttributes(tag))
    else if (name === 'link') links.push(parseAttributes(tag))
    i = tagEnd + 1
  }
  return { metas, links, title }
}

/**
 * Pull link-preview fields out of an HTML document's <head>.
 * Prefers Open Graph, then Twitter cards, then plain HTML tags.
 */
export function extractMetadata(html) {
  const { metas, links, title: titleTag } = scanHead(html)

  const meta = {}
  for (const a of metas) {
    const key = (a.property || a.name || a.itemprop || '').toLowerCase()
    if (key && a.content !== undefined && meta[key] === undefined) meta[key] = a.content
  }

  const icons = []
  let canonical
  for (const a of links) {
    const rel = (a.rel || '').toLowerCase().split(/\s+/)
    if (!a.href) continue
    if (rel.includes('icon') || rel.includes('apple-touch-icon')) {
      const size = parseInt((a.sizes || '').split('x')[0], 10) || (rel.includes('apple-touch-icon') ? 180 : 0)
      icons.push({ href: a.href, size, type: a.type || '', apple: rel.includes('apple-touch-icon') })
    }
    if (rel.includes('canonical') && !canonical) canonical = a.href
  }

  // A small icon suits the favicon slot; prefer 32px-ish regular icons over large Apple icons.
  const icon = icons.sort((x, y) => score(y) - score(x))[0]?.href

  return {
    title: clean(meta['og:title'] || meta['twitter:title'] || decodeEntities(titleTag ?? '')),
    description: clean(meta['og:description'] || meta['twitter:description'] || meta.description),
    image: clean(meta['og:image:secure_url'] || meta['og:image'] || meta['og:image:url'] || meta['twitter:image'] || meta['twitter:image:src']),
    siteName: clean(meta['og:site_name'] || meta['application-name']),
    icon,
    canonical,
  }
}

function score(icon) {
  let s = 0
  if (!icon.apple) s += 10
  if (icon.size >= 16 && icon.size <= 64) s += 5
  if (icon.size > 64) s += 2
  if (/svg|png/i.test(icon.type) || /\.(svg|png)(\?|$)/i.test(icon.href)) s += 1
  return s
}

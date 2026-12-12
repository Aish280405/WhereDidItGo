const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', copy: '©', reg: '®', trade: '™', middot: '·', bull: '•' }

export function decodeEntities(text = '') {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : match
    }
    return NAMED[code.toLowerCase()] ?? match
  })
}

function parseAttributes(tag) {
  const attrs = {}
  for (const m of tag.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)) {
    attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '')
  }
  return attrs
}

const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim()

/**
 * Pull link-preview fields out of an HTML document's <head>.
 * Prefers Open Graph, then Twitter cards, then plain HTML tags.
 * Uses simple tag matching rather than a full parser; it only needs <meta>, <link> and <title>.
 */
export function extractMetadata(html) {
  const headEnd = html.search(/<\/head\s*>/i)
  const head = headEnd === -1 ? html : html.slice(0, headEnd)
  const withoutScripts = head.replace(/<script[\s\S]*?<\/script\s*>/gi, '').replace(/<style[\s\S]*?<\/style\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '')

  const meta = {}
  for (const m of withoutScripts.matchAll(/<meta\b[^>]*>/gi)) {
    const a = parseAttributes(m[0])
    const key = (a.property || a.name || a.itemprop || '').toLowerCase()
    if (key && a.content !== undefined && meta[key] === undefined) meta[key] = a.content
  }

  const icons = []
  let canonical
  for (const m of withoutScripts.matchAll(/<link\b[^>]*>/gi)) {
    const a = parseAttributes(m[0])
    const rel = (a.rel || '').toLowerCase().split(/\s+/)
    if (!a.href) continue
    if (rel.includes('icon') || rel.includes('apple-touch-icon')) {
      const size = parseInt((a.sizes || '').split('x')[0], 10) || (rel.includes('apple-touch-icon') ? 180 : 0)
      icons.push({ href: a.href, size, type: a.type || '', apple: rel.includes('apple-touch-icon') })
    }
    if (rel.includes('canonical')) canonical = a.href
  }

  const titleTag = withoutScripts.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1]

  // A small icon is best for the favicon slot; prefer 32px-ish regular icons over large apple icons.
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

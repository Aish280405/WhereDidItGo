import Resource from '../models/Resource.js'
import { escapeRegex } from '../utils/regex.js'

const COLLECTION_FIELDS = 'name'
const CASE_INSENSITIVE = { locale: 'en', strength: 2 }

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  az: { title: 1, _id: 1 },
  za: { title: -1, _id: -1 },
}

/**
 * Pull search operators out of the free-text query:
 *   "#react hooks site:github.com" -> { terms: "hooks", tags: ["react"], domain: "github.com" }
 */
export function parseSearchQuery(q = '') {
  const tags = []
  let domain
  const terms = []
  for (const token of q.trim().split(/\s+/).filter(Boolean)) {
    const lower = token.toLowerCase()
    if (lower.startsWith('#') && lower.length > 1) tags.push(lower.slice(1))
    else if (lower.startsWith('site:') && lower.length > 5) domain = lower.slice(5)
    else terms.push(token)
  }
  return { terms: terms.join(' '), tags, domain }
}

/** Match a domain and its subdomains: "github.com" matches "gist.github.com" but not "notgithub.com". */
function domainFilter(domain) {
  const clean = domain.toLowerCase().replace(/^www\./, '')
  return { $regex: `(^|\\.)${escapeRegex(clean)}$` }
}

/** Filters shared by every search mode. */
function baseFilter(userId, { type, collectionId, favourite, tags, domain }) {
  const filter = { userId }
  if (type?.length) filter.type = type.length === 1 ? type[0] : { $in: type }
  if (collectionId === 'none') filter.collectionId = null
  else if (collectionId) filter.collectionId = collectionId
  if (favourite !== undefined) filter.isFavourite = favourite
  if (tags?.length) filter.tags = { $all: tags }
  if (domain) filter['metadata.domain'] = domainFilter(domain)
  return filter
}

/**
 * Partial-word match, used when full-word text search finds nothing (for example
 * "dock" while typing "docker"). Runs on the user's own documents only.
 */
function partialFilter(terms) {
  const words = terms.split(/\s+/).filter(Boolean).slice(0, 8)
  return {
    $and: words.map((word) => {
      const re = { $regex: escapeRegex(word), $options: 'i' }
      return {
        $or: [{ title: re }, { description: re }, { content: re }, { tags: re }, { 'metadata.domain': re }],
      }
    }),
  }
}

async function run(filter, { sort, page, limit, textScore }) {
  let query = Resource.find(filter, textScore ? { score: { $meta: 'textScore' } } : undefined)
  if (sort === 'relevance' && textScore) {
    query = query.sort({ score: { $meta: 'textScore' }, createdAt: -1 })
  } else {
    query = query.sort(SORTS[sort] ?? SORTS.newest)
    if (sort === 'az' || sort === 'za') query = query.collation(CASE_INSENSITIVE)
  }

  const [items, total] = await Promise.all([
    query
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('collectionId', COLLECTION_FIELDS),
    Resource.countDocuments(filter),
  ])
  return { items, total }
}

/**
 * Search and filter a user's library on the server.
 *
 * With keywords, it uses MongoDB's text index across title, description, note content,
 * tags and domain. If that finds nothing, it falls back to a case-insensitive partial
 * match so results still appear while a word is half typed. "#tag" and "site:domain"
 * in the query become exact tag and domain filters.
 *
 * Returns { items, total, mode } where mode is "browse", "text" or "partial".
 */
export async function searchResources(userId, params) {
  const { q, page, limit } = params
  const parsed = parseSearchQuery(q)
  const filters = {
    ...params,
    tags: [...new Set([...(params.tags ?? []), ...parsed.tags])],
    domain: params.domain ?? parsed.domain,
  }
  const base = baseFilter(userId, filters)
  const terms = parsed.terms
  const sort = params.sort ?? (terms ? 'relevance' : 'newest')

  if (!terms) {
    return { ...(await run(base, { sort, page, limit })), mode: 'browse' }
  }

  const text = await run({ ...base, $text: { $search: terms } }, { sort, page, limit, textScore: true })
  if (text.total > 0) return { ...text, mode: 'text' }

  // A text search with no matches can't be on a later page, so it is safe to retry.
  const partialSort = sort === 'relevance' ? 'newest' : sort
  return { ...(await run({ ...base, ...partialFilter(terms) }, { sort: partialSort, page, limit })), mode: 'partial' }
}

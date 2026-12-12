import { z } from 'zod'
import { objectId, httpUrl, optionalHttpUrl, tags, pagination } from './common.js'
import { RESOURCE_TYPES } from '../models/Resource.js'

const shared = {
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().max(1000).optional(),
  tags: tags.optional(),
  collectionId: objectId.nullable().optional(),
  isFavourite: z.boolean().optional(),
}

const linkMetadata = z
  .object({ favicon: optionalHttpUrl, previewImage: optionalHttpUrl })
  .optional()

const noteContent = z.string().max(50000).refine((s) => s.trim().length > 0, 'Note content is required')

// Images and PDFs are created through the upload endpoint (multipart), not JSON.
// A link's title is optional; it defaults to the website's domain.
export const createResourceSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('link'),
    url: httpUrl,
    metadata: linkMetadata,
    ...shared,
    title: z.string().trim().max(200).optional(),
  }),
  z.object({ type: z.literal('note'), content: noteContent, ...shared }),
])

export const updateResourceSchema = z
  .object({
    title: shared.title.optional(),
    description: shared.description,
    tags: shared.tags,
    collectionId: shared.collectionId,
    isFavourite: shared.isFavourite,
    url: httpUrl.optional(), // links only
    content: noteContent.optional(), // notes only
    metadata: linkMetadata, // links only
  })
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update')

export const linkPreviewSchema = z.object({ url: httpUrl })

export const favouriteSchema = z.object({ isFavourite: z.boolean() })

const csv = (item) =>
  z
    .string()
    .transform((s) => s.split(',').map((v) => v.trim()).filter(Boolean))
    .pipe(z.array(item))

const booleanString = z.enum(['true', 'false']).transform((v) => v === 'true')

/** Query parameters for GET /api/resources and GET /api/resources/search. */
export const searchResourcesQuery = z.object({
  ...pagination,
  q: z.string().trim().max(200, 'Search is too long').optional(),
  type: csv(z.enum(RESOURCE_TYPES)).optional(), // "image,pdf"
  collectionId: z.union([objectId, z.literal('none')]).optional(), // "none" = not in any collection
  tags: csv(z.string().toLowerCase().max(40)).pipe(z.array(z.string()).max(10)).optional(), // "react,hooks"
  domain: z.string().trim().toLowerCase().max(255).optional(),
  favourite: booleanString.optional(),
  sort: z.enum(['relevance', 'newest', 'oldest', 'az', 'za']).optional(),
})

/**
 * Text fields sent alongside an uploaded file. Multipart forms only carry strings,
 * so tags arrive as a JSON array and booleans as "true"/"false".
 */
const jsonArray = z.string().transform((value, ctx) => {
  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) return parsed
  } catch {
    // fall through
  }
  ctx.addIssue({ code: 'custom', message: 'Tags must be a JSON array of strings' })
  return z.NEVER
})

export const uploadResourceSchema = z.object({
  title: z.string().trim().max(200).optional(),
  description: shared.description,
  tags: jsonArray.pipe(tags).optional(),
  collectionId: z.union([objectId, z.literal('')]).optional().transform((v) => v || null),
  isFavourite: booleanString.optional(),
})

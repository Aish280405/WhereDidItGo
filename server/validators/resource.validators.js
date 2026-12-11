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
export const createResourceSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('link'), url: httpUrl, metadata: linkMetadata, ...shared }),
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

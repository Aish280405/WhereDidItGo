import { z } from 'zod'
import { objectId, httpUrl, optionalHttpUrl, tags, pagination } from './common.js'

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

export const listResourcesQuery = z.object({
  ...pagination,
  collectionId: objectId.optional(),
})

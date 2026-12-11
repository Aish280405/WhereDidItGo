import { z } from 'zod'

const name = z.string().trim().min(1, 'Name is required').max(80, 'Name must be 80 characters or fewer')
const description = z.string().trim().max(500, 'Description must be 500 characters or fewer')

export const createCollectionSchema = z.object({ name, description: description.optional() })

export const updateCollectionSchema = z
  .object({ name: name.optional(), description: description.optional() })
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update')

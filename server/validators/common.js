import { z } from 'zod'
import { isHttpUrl } from '../utils/url.js'

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id')

export const idParams = z.object({ id: objectId })

export const httpUrl = z
  .string()
  .trim()
  .max(2048, 'URL is too long')
  .refine(isHttpUrl, 'Enter a valid http or https URL')

/** Optional image URL that may also be cleared with an empty string. */
export const optionalHttpUrl = z.union([httpUrl, z.literal('')]).optional()

export const tags = z
  .array(z.string().trim().toLowerCase().min(1, 'Tags cannot be empty').max(40, 'Tags must be 40 characters or fewer'))
  .max(20, 'A resource can have at most 20 tags')
  .transform((list) => [...new Set(list)])

export const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}

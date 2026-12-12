import { z } from 'zod'

export const limitQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(6),
})

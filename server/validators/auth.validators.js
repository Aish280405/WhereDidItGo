import { z } from 'zod'

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(254))

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    // bcrypt ignores everything after 72 bytes
    .refine((p) => Buffer.byteLength(p) <= 72, 'Password must be at most 72 bytes'),
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(200),
})

import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5050),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+\s*(ms|s|m|h|d|w|y)?$/i, 'JWT_EXPIRES_IN must look like 7d, 12h or 3600')
    .default('7d'),
  // Number of proxies in front of the app (Render/Railway: 1). Needed for correct client IPs in rate limiting.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).optional(),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
})

let cached

/** Parse and validate environment variables, failing fast with a readable message. */
export function loadEnv(source = process.env) {
  const result = schema.safeParse(source)
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')
    throw new Error(`Invalid environment configuration:\n${problems}`)
  }
  cached = result.data
  return cached
}

/** Validated environment, loaded once on first use. */
export function env() {
  return cached ?? loadEnv()
}

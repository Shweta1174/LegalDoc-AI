import { z } from 'zod'

const databaseUrlSchema = z.string().superRefine((value, context) => {
  let url

  try {
    url = new URL(value)
  } catch {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'must be a valid PostgreSQL URL',
    })
    return
  }

  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'must use the postgres or postgresql protocol',
    })
  }
})

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CORS_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: databaseUrlSchema,
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
})

const result = envSchema.safeParse(process.env)

if (!result.success) {
  const details = result.error.issues
    .map((issue) => `${issue.path.join('.') || 'environment'}: ${issue.message}`)
    .join('\n')

  throw new Error(`Invalid environment configuration:\n${details}`)
}

export const env = result.data

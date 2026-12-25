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

const baseEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CORS_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: databaseUrlSchema,
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
  AUTH_ACCESS_TOKEN_SECRET: z
    .string()
    .regex(/^[A-Za-z0-9_-]+$/, 'must be a base64url-encoded secret')
    .superRefine((value, context) => {
      const secret = Buffer.from(value, 'base64url')
      if (
        secret.length < 32 ||
        secret.toString('base64url') !== value
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'must encode at least 32 bytes of secret material',
        })
      }
    }),
  AUTH_ACCESS_TOKEN_ISSUER: z.string().min(1).default('legal-doc-api'),
  AUTH_ACCESS_TOKEN_AUDIENCE: z.string().min(1).default('legal-doc-app'),
  AUTH_ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(300).max(900).default(600),
  AUTH_REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  AUTH_DEV_VERIFICATION_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
})

export const envSchema = baseEnvSchema.superRefine((value, context) => {
  if (value.NODE_ENV === 'production' && value.AUTH_DEV_VERIFICATION_ENABLED) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['AUTH_DEV_VERIFICATION_ENABLED'],
      message: 'must be false in production',
    })
  }
})

const result = envSchema.safeParse(process.env)

if (!result.success) {
  const details = result.error.issues
    .map((issue) => `${issue.path.join('.') || 'environment'}: ${issue.message}`)
    .join('\n')

  throw new Error(`Invalid environment configuration:\n${details}`)
}

export const env = result.data

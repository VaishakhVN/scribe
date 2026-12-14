import { existsSync } from 'node:fs';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z
    .string({ error: 'is required. Copy .env.example to .env for local development.' })
    .regex(/^postgres(ql)?:\/\//, 'must be a postgres:// connection string'),
});

export function loadConfig() {
  // Real environment variables take precedence over .env.
  if (existsSync('.env')) process.loadEnvFile('.env');

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
    throw new Error(`Invalid configuration:\n  ${problems.join('\n  ')}`);
  }
  return {
    isProduction: parsed.data.NODE_ENV === 'production',
    port: parsed.data.PORT,
    databaseUrl: parsed.data.DATABASE_URL,
  };
}

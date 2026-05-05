import { z } from 'zod';
import dotenv from 'dotenv';

// 1. Load the variables from .env
dotenv.config();

// 2. Define the schema based on Stage 3 requirements
const envSchema = z.object({
  // Database
  DATABASE_URL: z
    .string()
    .url('DATABASE_URL must be a valid PostgreSQL connection string'),

  // Server
  PORT: z
    .string()
    .transform((val) => parseInt(val, 10))
    .default(3000),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),

  // GitHub OAuth (Required for Stage 3)
  GITHUB_CLIENT_ID: z.string().min(1, 'GitHub Client ID is required'),
  GITHUB_CLIENT_SECRET: z.string().min(1, 'GitHub Client Secret is required'),
  GITHUB_CALLBACK_URL: z
    .string()
    .url('Github Callback URL must be a valid URL'),

  // GITHUB_CLIENT_ID_CLI: z.string().min(1, "GitHub Client ID is required"),
  // GITHUB_CLIENT_SECRET_CLI: z
  //   .string()
  //   .min(1, "GitHub Client Secret is required"),

  // JWT Secrets
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'Access secret should be at least 32 characters'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'Refresh secret should be at least 32 characters'),
  CSRF_SECRET: z
    .string()
    .min(32, 'Refresh secret should be at least 32 characters'),

  REDIS_HOST: z.string().url().optional().default('localhost'),
  REDIS_PORT: z
    .string()
    .transform((val) => parseInt(val, 10))
    .default(6379),
});

// 3. Validate process.env
const envServer = envSchema.safeParse(process.env);

if (!envServer.success) {
  console.error('❌ Invalid environment variables:', envServer.error.format());
  process.exit(1); // Stop the server immediately
}

// 4. Export typed variables
export const env = envServer.data;

// This allows you to use types elsewhere, e.g., env.PORT will be a number
export type EnvConfig = z.infer<typeof envSchema>;

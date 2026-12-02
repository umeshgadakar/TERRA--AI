import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  GROQ_API_KEY: z.string().optional().default(''),
  GROQ_MODEL: z.string().min(1).default('openai/gpt-oss-120b'),
  GROQ_VISION_MODEL: z.string().min(1).default('qwen/qwen3.8-27b'),
  GROQ_FAST_MODEL: z.string().min(1).default('openai/gpt-oss-20b'),
  GROQ_TPM_LIMIT: z.coerce.number().int().positive().optional(),
  MAX_FILE_SIZE_MB: z.coerce.number().positive().default(15),
  MAX_FILES_PER_MESSAGE: z.coerce.number().int().positive().default(8),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  ...raw,
  maxFileSizeBytes: Math.floor(raw.MAX_FILE_SIZE_MB * 1024 * 1024),
  isGroqConfigured:
    Boolean(raw.GROQ_API_KEY) &&
    raw.GROQ_API_KEY !== 'your_groq_api_key_here' &&
    raw.GROQ_API_KEY.trim().length > 10,
  isSupabaseConfigured: Boolean(
    raw.SUPABASE_URL.trim() && raw.SUPABASE_SERVICE_ROLE_KEY.trim()
  ),
  dataDir: path.resolve(process.cwd(), 'data'),
  tempUploadDir: path.resolve(process.cwd(), 'tmp_uploads'),
};

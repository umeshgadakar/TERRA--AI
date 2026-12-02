import fs from 'node:fs/promises';
import path from 'node:path';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

async function cleanupTempDirectory(): Promise<void> {
  try {
    await fs.mkdir(env.tempUploadDir, { recursive: true });
    const entries = await fs.readdir(env.tempUploadDir);
    await Promise.all(
      entries.map((entry) => fs.unlink(path.join(env.tempUploadDir, entry)).catch(() => undefined))
    );
  } catch {
    // ignore cleanup errors
  }
}

async function bootstrap(): Promise<void> {
  await cleanupTempDirectory();

  const app = createApp();
  const server = app.listen(env.PORT, "0.0.0.0", () => {
    logger.info(`Terra AI backend running on http://localhost:${env.PORT}`, {
      groqConfigured: env.isGroqConfigured,
      defaultModel: env.GROQ_MODEL,
      visionModel: env.GROQ_VISION_MODEL,
      supabaseReady: env.isSupabaseConfigured,
    });

    if (!env.isGroqConfigured) {
      logger.warn(
        'GROQ_API_KEY is not set. Create server/.env from server/.env.example and set GROQ_API_KEY to enable live AI completions.'
      );
    }
  });

  const shutdown = () => {
    logger.info('Shutting down server gracefully...');
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  logger.error('Failed to start server', err);
  process.exit(1);
});

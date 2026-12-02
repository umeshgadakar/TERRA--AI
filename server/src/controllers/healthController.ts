import { Request, Response } from 'express';
import { env } from '../config/env.js';
import { getRepository } from '../db/index.js';

export function getHealth(_req: Request, res: Response): void {
  const repo = getRepository();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    groqConfigured: env.isGroqConfigured,
    defaultModel: env.GROQ_MODEL,
    visionModel: env.GROQ_VISION_MODEL,
    storageProvider: repo.providerName,
    supabaseReady: env.isSupabaseConfigured,
  });
}

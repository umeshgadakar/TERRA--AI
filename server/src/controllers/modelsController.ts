import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { groqService } from '../services/groqService.js';

export async function getModels(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const refresh = req.query.refresh === 'true';
    const result = await groqService.listSupportedModels(refresh);
    res.json({
      models: result.models,
      source: result.source,
      defaultModel: env.GROQ_MODEL,
      defaultVisionModel: env.GROQ_VISION_MODEL,
      groqConfigured: env.isGroqConfigured,
    });
  } catch (err) {
    next(err);
  }
}

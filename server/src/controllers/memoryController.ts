import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { getRepository } from '../db/index.js';
import { NotFoundError } from '../utils/errors.js';

const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

function getUserId(req: Request): string {
  return req.header('x-user-id')?.trim() || DEFAULT_USER_ID;
}

function getParam(val: string | string[] | undefined): string {
  return Array.isArray(val) ? val[0] ?? '' : val ?? '';
}

const createMemorySchema = z.object({
  content: z.string().min(3).max(500),
  category: z.enum(['preference', 'fact', 'project', 'summary']).default('fact'),
  importance: z.number().int().min(1).max(5).default(3),
});

const updateMemorySchema = z.object({
  content: z.string().min(3).max(500).optional(),
  category: z.enum(['preference', 'fact', 'project', 'summary']).optional(),
  importance: z.number().int().min(1).max(5).optional(),
});

const updatePrefsSchema = z.object({
  displayName: z.string().min(1).max(60).optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
  defaultModel: z.string().min(1).optional(),
  responseStyle: z.enum(['concise', 'balanced', 'detailed']).optional(),
  memoryEnabled: z.boolean().optional(),
  customInstructions: z.string().max(1500).optional(),
});

export async function listMemories(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const memories = await getRepository().listMemories(getUserId(req));
    res.json({ memories });
  } catch (err) {
    next(err);
  }
}

export async function createMemory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = createMemorySchema.parse(req.body);
    const memory = await getRepository().addMemory({
      userId: getUserId(req),
      ...body,
    });
    res.status(201).json({ memory });
  } catch (err) {
    next(err);
  }
}

export async function updateMemory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = updateMemorySchema.parse(req.body);
    const updated = await getRepository().updateMemory(getParam(req.params.id), body);
    if (!updated) throw new NotFoundError('Memory entry not found.');
    res.json({ memory: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteMemory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const deleted = await getRepository().deleteMemory(getParam(req.params.id));
    if (!deleted) throw new NotFoundError('Memory entry not found.');
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function clearAllMemories(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await getRepository().clearMemories(getUserId(req));
    res.json({ cleared: true });
  } catch (err) {
    next(err);
  }
}

export async function getPreferences(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const preferences = await getRepository().getPreferences(getUserId(req));
    res.json({ preferences });
  } catch (err) {
    next(err);
  }
}

export async function updatePreferences(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = updatePrefsSchema.parse(req.body);
    const preferences = await getRepository().updatePreferences(getUserId(req), body);
    res.json({ preferences });
  } catch (err) {
    next(err);
  }
}

import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { getRepository } from '../db/index.js';
import { NotFoundError } from '../utils/errors.js';

const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

function getUserId(req: Request): string {
  return req.header('x-user-id')?.trim() || DEFAULT_USER_ID;
}

function getParam(val: string | string[] | undefined): string {
  return Array.isArray(val) ? val[0] ?? '' : val ?? '';
}

const createConvSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  model: z.string().optional(),
});

const renameConvSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  model: z.string().optional(),
  isArchived: z.boolean().optional(),
});

const feedbackSchema = z.object({
  feedback: z.enum(['up', 'down']).nullable(),
});

export async function listConversations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const conversations = await getRepository().listConversations(getUserId(req), search);
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
}

export async function getConversation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const conv = await getRepository().getConversation(getParam(req.params.id));
    if (!conv) throw new NotFoundError('Conversation not found.');
    res.json({ conversation: conv });
  } catch (err) {
    next(err);
  }
}

export async function createConversation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = createConvSchema.parse(req.body ?? {});
    const conv = await getRepository().createConversation({
      userId: getUserId(req),
      title: body.title ?? 'New Chat',
      model: body.model ?? env.GROQ_MODEL,
    });
    res.status(201).json({ conversation: { ...conv, messages: [] } });
  } catch (err) {
    next(err);
  }
}

export async function updateConversation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = renameConvSchema.parse(req.body);
    const updated = await getRepository().updateConversation(getParam(req.params.id), body);
    if (!updated) throw new NotFoundError('Conversation not found.');
    res.json({ conversation: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteConversation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const deleted = await getRepository().deleteConversation(getParam(req.params.id));
    if (!deleted) throw new NotFoundError('Conversation not found.');
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function setMessageFeedback(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = feedbackSchema.parse(req.body);
    const updated = await getRepository().updateMessage(
      getParam(req.params.id),
      getParam(req.params.messageId),
      { feedback: body.feedback }
    );
    if (!updated) throw new NotFoundError('Message not found.');
    res.json({ message: updated });
  } catch (err) {
    next(err);
  }
}

export async function exportConversation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const conv = await getRepository().getConversation(getParam(req.params.id));
    if (!conv) throw new NotFoundError('Conversation not found.');
    const format = req.query.format === 'json' ? 'json' : 'markdown';

    if (format === 'json') {
      res.setHeader('Content-Disposition', `attachment; filename="${conv.id}.json"`);
      res.json(conv);
      return;
    }

    const mdLines = [
      `# ${conv.title}`,
      `_Model: ${conv.model} | Exported: ${new Date().toISOString()}_`,
      '',
      ...conv.messages.flatMap((m) => [
        `### ${m.role === 'user' ? 'You' : 'Terra AI'}`,
        m.attachments?.length
          ? `_Attachments: ${m.attachments.map((a) => a.fileName).join(', ')}_`
          : '',
        m.content,
        '',
        '---',
        '',
      ]),
    ].filter((line) => line !== undefined);

    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${conv.id}.md"`);
    res.send(mdLines.join('\n'));
  } catch (err) {
    next(err);
  }
}

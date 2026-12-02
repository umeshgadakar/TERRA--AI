import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { chatService, StreamEvent } from '../services/chatService.js';
import { ProcessedAttachment } from '../types/chat.js';
import { AppError } from '../utils/errors.js';
import { getCachedAttachment } from './uploadController.js';

const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

function getUserId(req: Request): string {
  const headerId = req.header('x-user-id')?.trim();
  return headerId || DEFAULT_USER_ID;
}

const attachmentInputSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  fileSize: z.number(),
  kind: z.enum(['pdf', 'docx', 'doc', 'txt', 'csv', 'xlsx', 'xls', 'image']),
  extractedText: z.string().optional(),
  imageDataUrl: z.string().optional(),
  truncated: z.boolean().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

const streamChatSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().default(''),
  model: z.string().optional(),
  attachmentIds: z.array(z.string()).optional(),
  attachments: z.array(attachmentInputSchema).optional(),
});

const regenerateSchema = z.object({
  conversationId: z.string().min(1),
  model: z.string().optional(),
});

const editChatSchema = z.object({
  conversationId: z.string().min(1),
  messageId: z.string().min(1),
  content: z.string().min(1),
  model: z.string().optional(),
});

function setupSse(res: Response): {
  send: (event: StreamEvent) => void;
  close: () => void;
} {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const send = (event: StreamEvent) => {
    if (res.writableEnded) return;
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  const close = () => {
    if (!res.writableEnded) {
      res.end();
    }
  };

  return { send, close };
}

function handleStreamError(err: unknown, send: (event: StreamEvent) => void): void {
  if (err instanceof AppError) {
    send({ type: 'error', code: err.code, message: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Streaming failed unexpectedly.';
  send({ type: 'error', code: 'STREAM_ERROR', message });
}

export async function streamChat(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  let body;
  try {
    body = streamChatSchema.parse(req.body);
  } catch (err) {
    next(err);
    return;
  }

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  const { send, close } = setupSse(res);

  try {
    const resolvedAttachments: ProcessedAttachment[] = [];

    if (body.attachmentIds?.length) {
      for (const id of body.attachmentIds) {
        const cached = getCachedAttachment(id);
        if (cached) resolvedAttachments.push(cached);
      }
    }

    if (body.attachments?.length) {
      for (const att of body.attachments) {
        if (!resolvedAttachments.some((r) => r.id === att.id)) {
          resolvedAttachments.push(att as ProcessedAttachment);
        }
      }
    }

    await chatService.streamChatTurn({
      userId: getUserId(req),
      conversationId: body.conversationId,
      message: body.message,
      model: body.model,
      attachments: resolvedAttachments,
      signal: abortController.signal,
      emit: send,
    });
  } catch (err) {
    handleStreamError(err, send);
  } finally {
    close();
  }
}

export async function regenerateChat(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  let body;
  try {
    body = regenerateSchema.parse(req.body);
  } catch (err) {
    next(err);
    return;
  }

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  const { send, close } = setupSse(res);

  try {
    await chatService.regenerateLastAssistant({
      userId: getUserId(req),
      conversationId: body.conversationId,
      model: body.model,
      signal: abortController.signal,
      emit: send,
    });
  } catch (err) {
    handleStreamError(err, send);
  } finally {
    close();
  }
}

export async function editChatMessage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  let body;
  try {
    body = editChatSchema.parse(req.body);
  } catch (err) {
    next(err);
    return;
  }

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  const { send, close } = setupSse(res);

  try {
    await chatService.editUserMessageAndStream({
      userId: getUserId(req),
      conversationId: body.conversationId,
      messageId: body.messageId,
      newContent: body.content,
      model: body.model,
      signal: abortController.signal,
      emit: send,
    });
  } catch (err) {
    handleStreamError(err, send);
  } finally {
    close();
  }
}

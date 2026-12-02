import { NextFunction, Request, Response } from 'express';
import { fileProcessingService } from '../services/fileProcessingService.js';
import { ProcessedAttachment } from '../types/chat.js';
import { ValidationError } from '../utils/errors.js';

// Short-lived server cache so chat requests can reference attachment IDs securely
const processedAttachmentCache = new Map<
  string,
  { item: ProcessedAttachment; expiresAt: number }
>();

export function getCachedAttachment(id: string): ProcessedAttachment | undefined {
  const entry = processedAttachmentCache.get(id);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    processedAttachmentCache.delete(id);
    return undefined;
  }
  return entry.item;
}

export async function uploadAndExtractFiles(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) {
      throw new ValidationError('No files were uploaded.');
    }

    const processed = await fileProcessingService.processMultipleFiles(files);
    const expiresAt = Date.now() + 2 * 60 * 60 * 1000;

    for (const item of processed) {
      processedAttachmentCache.set(item.id, { item, expiresAt });
    }

    // Return lightweight previews + extracted summary stats (and preview snippet)
    res.json({
      attachments: processed.map((p) => ({
        id: p.id,
        fileName: p.fileName,
        mimeType: p.mimeType,
        fileSize: p.fileSize,
        kind: p.kind,
        imageDataUrl: p.imageDataUrl,
        extractedPreview: p.extractedText ? p.extractedText.slice(0, 320) : undefined,
        extractedCharCount: p.extractedText?.length ?? 0,
        truncated: p.truncated,
        metadata: p.metadata,
      })),
    });
  } catch (err) {
    next(err);
  }
}

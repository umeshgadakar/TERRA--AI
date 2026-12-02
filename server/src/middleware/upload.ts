import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';
import multer, { type FileFilterCallback } from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { ValidationError } from '../utils/errors.js';

fs.mkdirSync(env.tempUploadDir, { recursive: true });

export const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.csv',
  '.xls',
  '.xlsx',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/octet-stream', // Fallback when OS omits specific mime for valid extensions
]);

const storage = multer.diskStorage({
  destination: (
    _req: Request,
    _file: Express.Multer.File,
    cb: (error: Error | null, destination: string) => void
  ) => {
    fs.mkdirSync(env.tempUploadDir, { recursive: true });
    cb(null, env.tempUploadDir);
  },
  filename: (
    _req: Request,
    file: Express.Multer.File,
    cb: (error: Error | null, filename: string) => void
  ) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: env.MAX_FILES_PER_MESSAGE,
  },
  fileFilter: (
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback
  ) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(
        new ValidationError(
          `Unsupported file format "${ext}" for "${file.originalname}". Allowed formats: PDF, DOC, DOCX, TXT, CSV, XLS, XLSX, PNG, JPG, JPEG, WEBP.`
        )
      );
      return;
    }

    if (file.mimetype && !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        new ValidationError(
          `Unsupported MIME type "${file.mimetype}" for "${file.originalname}".`
        )
      );
      return;
    }

    cb(null, true);
  },
});

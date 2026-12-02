import { AttachmentKind } from '../types/chat';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api';

export const MAX_FILE_SIZE_MB = 15;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
export const MAX_FILES_PER_MESSAGE = 8;

export const DOCUMENT_ACCEPT = '.pdf,.doc,.docx,.txt,.csv,.xls,.xlsx';
export const IMAGE_ACCEPT = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';
export const ALL_ALLOWED_EXTENSIONS = new Set([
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

export function detectAttachmentKind(fileName: string): AttachmentKind | null {
  const ext = fileName.slice(fileName.lastIndexOf('.')).toLowerCase();
  switch (ext) {
    case '.pdf':
      return 'pdf';
    case '.doc':
      return 'doc';
    case '.docx':
      return 'docx';
    case '.txt':
      return 'txt';
    case '.csv':
      return 'csv';
    case '.xls':
      return 'xls';
    case '.xlsx':
      return 'xlsx';
    case '.png':
    case '.jpg':
    case '.jpeg':
    case '.webp':
      return 'image';
    default:
      return null;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const WELCOME_SUGGESTIONS = [
  {
    title: 'Explain a complex concept',
    subtitle: 'Deep dive with examples & trade-offs',
    prompt:
      'Explain how Transformer attention works from first principles, with a clear intuition, math overview, and real-world applications.',
  },
  {
    title: 'Debug or architect code',
    subtitle: 'Production TypeScript, React, or APIs',
    prompt:
      'Design a resilient rate-limiter and retry strategy in TypeScript for calling external LLM APIs, including clean code examples.',
  },
  {
    title: 'Analyze documents & spreadsheets',
    subtitle: 'Upload PDFs, Excel, CSV, or images via +',
    prompt:
      'What kinds of files can I attach here, and how should I structure my prompt to analyze multiple files together?',
  },
  {
    title: 'Hindi / Hinglish conversation',
    subtitle: 'Natural multilingual explanations',
    prompt:
      'Mujhe REST API aur GraphQL ke beech ka difference simple Hinglish mein examples ke saath samjhao.',
  },
];

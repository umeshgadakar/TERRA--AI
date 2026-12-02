import fs from 'node:fs/promises';
import path from 'node:path';
import { parse as parseCsvSync } from 'csv-parse/sync';
import mammoth from 'mammoth';
import type {} from 'multer';
import { PDFParse } from 'pdf-parse';
import { v4 as uuidv4 } from 'uuid';
import * as XLSX from 'xlsx';
import { AttachmentKind, ProcessedAttachment } from '../types/chat.js';
import { ValidationError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { sanitizeDocumentText, selectRelevantChunks } from '../utils/textChunker.js';

const EXTENSION_TO_KIND: Record<string, AttachmentKind> = {
  '.pdf': 'pdf',
  '.docx': 'docx',
  '.doc': 'doc',
  '.txt': 'txt',
  '.csv': 'csv',
  '.xlsx': 'xlsx',
  '.xls': 'xls',
  '.png': 'image',
  '.jpg': 'image',
  '.jpeg': 'image',
  '.webp': 'image',
};

const EXT_TO_IMAGE_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function formatSpreadsheetTable(
  rows: unknown[][],
  maxPreviewRows = 1000
): { text: string; rowCount: number; columnCount: number; truncated: boolean } {
  const rowCount = rows.length;
  const columnCount = rows.reduce((max, r) => Math.max(max, r.length), 0);

  if (rowCount === 0) {
    return { text: '(Empty sheet / table)', rowCount: 0, columnCount: 0, truncated: false };
  }

  const sliced = rows.slice(0, maxPreviewRows);
  const lines = sliced.map((row, idx) => {
    const cells = Array.from({ length: columnCount }, (_, cIdx) => {
      const val = row[cIdx];
      return val === null || val === undefined
        ? ''
        : String(val).replace(/\s+/g, ' ').trim();
    });
    return `Row ${idx + 1}: | ${cells.join(' | ')} |`;
  });

  return {
    text: lines.join('\n'),
    rowCount,
    columnCount,
    truncated: rowCount > maxPreviewRows,
  };
}

/**
 * Fallback ASCII/UTF-8 readable string extractor for legacy binary .doc files.
 */
function extractReadableTextFromLegacyDoc(buffer: Buffer): string {
  const latin1 = buffer.toString('latin1');
  const segments = latin1.match(/[A-Za-z0-9 ,.;:!?'"()\-\n\r\t/\\@#$%&*+=]{16,}/g) ?? [];
  return segments
    .filter((s) => /[a-zA-Z]{3,}/.test(s))
    .join('\n')
    .slice(0, 40000);
}

export class FileProcessingService {
  public async processUploadedFile(
    file: Express.Multer.File
  ): Promise<ProcessedAttachment> {
    const ext = path.extname(file.originalname).toLowerCase();
    const kind = EXTENSION_TO_KIND[ext];

    if (!kind) {
      await this.safeRemoveFile(file.path);
      throw new ValidationError(`Unsupported file extension "${ext}" for "${file.originalname}".`);
    }

    try {
      const buffer = await fs.readFile(file.path);

      if (kind === 'image') {
        const mimeType =
          file.mimetype && file.mimetype.startsWith('image/')
            ? file.mimetype
            : EXT_TO_IMAGE_MIME[ext] ?? 'image/png';
        const base64 = buffer.toString('base64');
        return {
          id: uuidv4(),
          fileName: file.originalname,
          mimeType,
          fileSize: file.size,
          kind: 'image',
          imageDataUrl: `data:${mimeType};base64,${base64}`,
        };
      }

      if (kind === 'pdf') {
        const parser = new PDFParse({ data: buffer });
        try {
          const result = await parser.getText();
          const cleaned = sanitizeDocumentText(result.text || '');
          if (!cleaned) {
            return {
              id: uuidv4(),
              fileName: file.originalname,
              mimeType: file.mimetype || 'application/pdf',
              fileSize: file.size,
              kind: 'pdf',
              extractedText:
                '[No selectable text could be extracted from this PDF. It may be a scanned/image-only PDF.]',
              metadata: {
                pageCount: result.total,
                warnings: ['PDF contains no extractable text layer (possibly scanned images).'],
              },
            };
          }

          return {
            id: uuidv4(),
            fileName: file.originalname,
            mimeType: file.mimetype || 'application/pdf',
            fileSize: file.size,
            kind: 'pdf',
            extractedText: cleaned,
            metadata: { pageCount: result.total },
          };
        } finally {
          await parser.destroy().catch(() => undefined);
        }
      }

      if (kind === 'docx') {
        const result = await mammoth.extractRawText({ buffer });
        const cleaned = sanitizeDocumentText(result.value || '');
        const warnings = result.messages
          .filter((m) => m.type === 'warning')
          .map((m) => m.message);

        return {
          id: uuidv4(),
          fileName: file.originalname,
          mimeType:
            file.mimetype ||
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSize: file.size,
          kind: 'docx',
          extractedText: cleaned || '[Document appears to be empty.]',
          metadata: warnings.length ? { warnings } : undefined,
        };
      }

      if (kind === 'doc') {
        const raw = extractReadableTextFromLegacyDoc(buffer);
        const cleaned = sanitizeDocumentText(raw);
        return {
          id: uuidv4(),
          fileName: file.originalname,
          mimeType: file.mimetype || 'application/msword',
          fileSize: file.size,
          kind: 'doc',
          extractedText:
            cleaned ||
            '[Legacy binary .doc format yielded limited readable text. Convert to .docx or .pdf for full fidelity.]',
          metadata: {
            warnings: ['Legacy .doc binary format extracted using heuristic text recovery.'],
          },
        };
      }

      if (kind === 'txt') {
        const cleaned = sanitizeDocumentText(buffer.toString('utf-8'));
        return {
          id: uuidv4(),
          fileName: file.originalname,
          mimeType: file.mimetype || 'text/plain',
          fileSize: file.size,
          kind: 'txt',
          extractedText: cleaned || '[Empty text file.]',
        };
      }

      if (kind === 'csv') {
        const rawCsv = buffer.toString('utf-8');
        const records = parseCsvSync(rawCsv, {
          skip_empty_lines: true,
          relax_column_count: true,
        }) as unknown[][];
        const formatted = formatSpreadsheetTable(records, 1000);
        return {
          id: uuidv4(),
          fileName: file.originalname,
          mimeType: file.mimetype || 'text/csv',
          fileSize: file.size,
          kind: 'csv',
          extractedText: sanitizeDocumentText(formatted.text),
          truncated: formatted.truncated,
          metadata: {
            rowCount: formatted.rowCount,
            columnCount: formatted.columnCount,
          },
        };
      }

      // xls / xlsx
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheetNames = workbook.SheetNames;
      let totalRows = 0;
      let maxCols = 0;
      let anyTruncated = false;

      const sheetSections = sheetNames.map((sheetName) => {
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          defval: '',
        });
        const formatted = formatSpreadsheetTable(rows, 800);
        totalRows += formatted.rowCount;
        maxCols = Math.max(maxCols, formatted.columnCount);
        if (formatted.truncated) anyTruncated = true;

        return `### Sheet: "${sheetName}" (${formatted.rowCount} rows x ${formatted.columnCount} cols)\n${formatted.text}`;
      });

      return {
        id: uuidv4(),
        fileName: file.originalname,
        mimeType:
          file.mimetype ||
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        fileSize: file.size,
        kind,
        extractedText: sanitizeDocumentText(sheetSections.join('\n\n')),
        truncated: anyTruncated,
        metadata: {
          sheetNames,
          rowCount: totalRows,
          columnCount: maxCols,
        },
      };
    } catch (err) {
      if (err instanceof ValidationError) throw err;
      logger.error(`Failed to extract content from "${file.originalname}"`, err);
      throw new ValidationError(
        `Could not read "${file.originalname}". Ensure the file is valid and not password-protected or corrupted.`
      );
    } finally {
      await this.safeRemoveFile(file.path);
    }
  }

  public async processMultipleFiles(
    files: Express.Multer.File[]
  ): Promise<ProcessedAttachment[]> {
    const results: ProcessedAttachment[] = [];
    for (const file of files) {
      results.push(await this.processUploadedFile(file));
    }
    return results;
  }

  /**
   * Formats text-based attachments into a structured, budget-bounded context block
   * using relevant-chunk retrieval based on the user's question.
   */
  public buildAttachmentContextPrompt(
    attachments: ProcessedAttachment[],
    userQuery: string,
    maxTotalChars = 11000
  ): { documentContext: string; imageAttachments: ProcessedAttachment[] } {
    const imageAttachments = attachments.filter(
      (a) => a.kind === 'image' && Boolean(a.imageDataUrl)
    );
    const docAttachments = attachments.filter((a) => a.kind !== 'image');

    if (docAttachments.length === 0 || maxTotalChars <= 0) {
      return { documentContext: '', imageAttachments };
    }

    // Score files by query relevance (filename match or keyword hits) to allocate budget fairly
    const queryLower = userQuery.toLowerCase();
    const queryTerms = Array.from(
      new Set(
        queryLower
          .split(/[^a-z0-9\u0900-\u097f]+/)
          .filter((t) => t.length >= 3)
      )
    );

    const scoredFiles = docAttachments.map((att) => {
      const textLower = (att.extractedText ?? '').toLowerCase();
      const nameLower = att.fileName.toLowerCase();
      let weight = 1;
      if (queryLower.includes(nameLower) || queryTerms.some((t) => nameLower.includes(t))) {
        weight += 2;
      }
      for (const t of queryTerms) {
        if (textLower.includes(t)) weight += 0.5;
      }
      return { att, weight };
    });

    const totalWeight = scoredFiles.reduce((acc, f) => acc + f.weight, 0) || 1;

    const blocks = scoredFiles.map(({ att, weight }, index) => {
      const text = att.extractedText ?? '';
      const headerOverhead = 140;
      const proportionalBudget = Math.max(
        700,
        Math.floor((maxTotalChars * weight) / totalWeight) - headerOverhead
      );
      const chunked = selectRelevantChunks(
        text,
        userQuery,
        proportionalBudget,
        Math.min(1800, Math.max(500, Math.floor(proportionalBudget * 0.5)))
      );

      const metaParts = [
        `Type: ${att.kind.toUpperCase()}`,
        `Size: ${(att.fileSize / 1024).toFixed(1)} KB`,
      ];
      if (att.metadata?.pageCount) metaParts.push(`Pages: ${att.metadata.pageCount}`);
      if (att.metadata?.sheetNames) {
        metaParts.push(`Sheets: ${att.metadata.sheetNames.join(', ')}`);
      }
      if (att.metadata?.rowCount !== undefined) {
        metaParts.push(`Rows: ${att.metadata.rowCount}`);
      }
      if (chunked.truncated || att.truncated) {
        metaParts.push(
          `Excerpted (${chunked.totalChunks} chunks indexed; retrieved most relevant sections)`
        );
      }

      return [
        `--- ATTACHED FILE ${index + 1}: "${att.fileName}" (${metaParts.join(' | ')}) ---`,
        chunked.selectedText,
        `--- END OF FILE "${att.fileName}" ---`,
      ].join('\n');
    });

    return {
      documentContext: blocks.join('\n\n'),
      imageAttachments,
    };
  }

  private async safeRemoveFile(filePath: string): Promise<void> {
    if (!filePath) return;
    await fs.unlink(filePath).catch(() => undefined);
  }
}

export const fileProcessingService = new FileProcessingService();

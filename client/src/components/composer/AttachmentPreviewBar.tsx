import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import { formatBytes } from '../../config/constants';
import { PendingAttachment } from '../../types/chat';

interface AttachmentPreviewBarProps {
  attachments: PendingAttachment[];
  onRemove: (localId: string) => void;
}

function getFileIcon(kind: PendingAttachment['kind']) {
  if (kind === 'csv' || kind === 'xls' || kind === 'xlsx') return FileSpreadsheet;
  if (kind === 'txt') return FileCode2;
  return FileText;
}

export const AttachmentPreviewBar: React.FC<AttachmentPreviewBarProps> = ({
  attachments,
  onRemove,
}) => {
  if (attachments.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2.5 border-b border-black/8 px-3.5 pt-3 pb-2.5 dark:border-white/8">
      <AnimatePresence initial={false}>
        {attachments.map((item) => {
          const isImage = item.kind === 'image' && item.previewUrl;
          const Icon = getFileIcon(item.kind);

          return (
            <motion.div
              key={item.localId}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.88 }}
              transition={{ duration: 0.15 }}
              className={`group relative overflow-hidden rounded-xl border ${
                item.status === 'error'
                  ? 'border-rose-500/50 bg-rose-500/10'
                  : 'border-black/10 bg-black/[0.03] dark:border-white/10 dark:bg-white/[0.05]'
              }`}
            >
              {isImage ? (
                <div className="relative h-16 w-16">
                  <img
                    src={item.previewUrl}
                    alt={item.fileName}
                    className="h-full w-full object-cover"
                  />
                  {item.status === 'uploading' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 text-[10px] font-medium text-white">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{item.progress}%</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex max-w-[calc(100vw-4rem)] items-center gap-2.5 px-2.5 py-2 pr-7 sm:w-52">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                    {item.status === 'uploading' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : item.status === 'error' ? (
                      <AlertCircle className="h-4 w-4 text-rose-500" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                      {item.fileName}
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">
                      {item.status === 'uploading'
                        ? `Processing ${item.progress}%`
                        : item.status === 'error'
                          ? 'Upload failed'
                          : `${item.kind.toUpperCase()} • ${formatBytes(item.fileSize)}`}
                    </div>
                  </div>
                </div>
              )}

              {item.status === 'uploading' && !isImage && (
                <div className="h-0.5 w-full bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-150"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              )}

              <button
                type="button"
                onClick={() => onRemove(item.localId)}
                aria-label={`Remove ${item.fileName}`}
                className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-white opacity-90 transition hover:bg-black"
              >
                <X className="h-3 w-3" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

import { useCallback, useState } from 'react';
import {
  ALL_ALLOWED_EXTENSIONS,
  detectAttachmentKind,
  MAX_FILES_PER_MESSAGE,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
} from '../config/constants';
import { uploadFilesWithProgress } from '../services/api';
import { PendingAttachment } from '../types/chat';

export function useAttachments() {
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  const addFiles = useCallback(
    async (incomingFiles: File[]) => {
      setAttachmentError(null);
      if (incomingFiles.length === 0) return;

      const availableSlots = MAX_FILES_PER_MESSAGE - attachments.length;
      if (availableSlots <= 0) {
        setAttachmentError(
          `Maximum ${MAX_FILES_PER_MESSAGE} attachments allowed per message.`
        );
        return;
      }

      const filesToProcess = incomingFiles.slice(0, availableSlots);
      if (incomingFiles.length > availableSlots) {
        setAttachmentError(
          `Only the first ${availableSlots} file(s) were added (max ${MAX_FILES_PER_MESSAGE} per message).`
        );
      }

      const validItems: PendingAttachment[] = [];
      const errors: string[] = [];

      for (const file of filesToProcess) {
        const extIndex = file.name.lastIndexOf('.');
        const ext = extIndex >= 0 ? file.name.slice(extIndex).toLowerCase() : '';
        const kind = detectAttachmentKind(file.name);

        if (!ext || !ALL_ALLOWED_EXTENSIONS.has(ext) || !kind) {
          errors.push(
            `"${file.name}" has an unsupported format. Supported: PDF, DOC, DOCX, TXT, CSV, XLS, XLSX, PNG, JPG, JPEG, WEBP.`
          );
          continue;
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
          errors.push(
            `"${file.name}" exceeds the ${MAX_FILE_SIZE_MB} MB limit.`
          );
          continue;
        }

        const previewUrl =
          kind === 'image' ? URL.createObjectURL(file) : undefined;

        validItems.push({
          localId: crypto.randomUUID(),
          file,
          fileName: file.name,
          fileSize: file.size,
          kind,
          previewUrl,
          status: 'uploading',
          progress: 5,
        });
      }

      if (errors.length > 0) {
        setAttachmentError(errors.join(' '));
      }

      if (validItems.length === 0) return;

      setAttachments((prev) => [...prev, ...validItems]);

      const localIds = new Set(validItems.map((v) => v.localId));

      try {
        const uploadedList = await uploadFilesWithProgress(
          validItems.map((v) => v.file),
          (percent) => {
            setAttachments((prev) =>
              prev.map((item) =>
                localIds.has(item.localId) ? { ...item, progress: percent } : item
              )
            );
          }
        );

        setAttachments((prev) =>
          prev.map((item) => {
            if (!localIds.has(item.localId)) return item;
            const matchIdx = validItems.findIndex((v) => v.localId === item.localId);
            const uploaded = uploadedList[matchIdx];
            return {
              ...item,
              status: 'ready',
              progress: 100,
              uploaded,
            };
          })
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to upload and process files.';
        setAttachmentError(msg);
        setAttachments((prev) =>
          prev.map((item) =>
            localIds.has(item.localId)
              ? { ...item, status: 'error', errorMessage: msg }
              : item
          )
        );
      }
    },
    [attachments.length]
  );

  const removeAttachment = useCallback((localId: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.localId === localId);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((a) => a.localId !== localId);
    });
  }, []);

  const clearAttachments = useCallback(() => {
    setAttachments((prev) => {
      for (const item of prev) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
      return [];
    });
    setAttachmentError(null);
  }, []);

  const isUploading = attachments.some((a) => a.status === 'uploading');
  const readyAttachmentIds = attachments
    .filter((a) => a.status === 'ready' && a.uploaded?.id)
    .map((a) => a.uploaded!.id);

  return {
    attachments,
    attachmentError,
    clearAttachmentError: () => setAttachmentError(null),
    addFiles,
    removeAttachment,
    clearAttachments,
    isUploading,
    readyAttachmentIds,
  };
}

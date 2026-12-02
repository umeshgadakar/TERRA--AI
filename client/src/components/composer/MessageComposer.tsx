import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Mic, MicOff, Plus, Square, X } from 'lucide-react';
import { DOCUMENT_ACCEPT, IMAGE_ACCEPT } from '../../config/constants';
import { PendingAttachment } from '../../types/chat';
import { AttachmentPreviewBar } from './AttachmentPreviewBar';
import { CameraCaptureModal } from './CameraCaptureModal';
import { PlusAttachmentMenu } from './PlusAttachmentMenu';

interface MessageComposerProps {
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  attachments: PendingAttachment[];
  attachmentError: string | null;
  clearAttachmentError: () => void;
  isUploading: boolean;
  isStreaming: boolean;
  isListening: boolean;
  isSpeechSupported: boolean;
  voiceError: string | null;
  clearVoiceError: () => void;
  onToggleListening: () => void;
  onAddFiles: (files: File[]) => void;
  onRemoveAttachment: (localId: string) => void;
  onSend: () => void;
  onStop: () => void;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({
  input,
  setInput,
  attachments,
  attachmentError,
  clearAttachmentError,
  isUploading,
  isStreaming,
  isListening,
  isSpeechSupported,
  voiceError,
  clearVoiceError,
  onToggleListening,
  onAddFiles,
  onRemoveAttachment,
  onSend,
  onStop,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const canSend =
    !isStreaming &&
    !isUploading &&
    (input.trim().length > 0 ||
      attachments.some((a) => a.status === 'ready'));

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length > 0) {
      onAddFiles(selected);
    }
    e.target.value = '';
  };

  const activeError = attachmentError || voiceError;

  return (
    <div className="shrink-0 bg-[var(--bg-app)] px-3 pt-2 pb-[max(0.85rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="mx-auto max-w-3xl">
        {activeError && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-300">
            <span>{activeError}</span>
            <button
              type="button"
              onClick={() => {
                clearAttachmentError();
                clearVoiceError();
              }}
              className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="relative rounded-3xl border border-black/12 bg-[var(--bg-surface)] shadow-sm transition focus-within:border-black/25 dark:border-white/12 dark:focus-within:border-white/25">
          <AttachmentPreviewBar
            attachments={attachments}
            onRemove={onRemoveAttachment}
          />

          <div className="flex items-end gap-1.5 px-2.5 py-2">
            {/* Plus (+) Attachment Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Add files, photos, or images"
                title="Attach files, take photo, or upload image"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition ${
                  menuOpen
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-500'
                    : 'border-black/10 text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)] dark:border-white/10 dark:hover:bg-white/10'
                }`}
              >
                <Plus
                  className={`h-4.5 w-4.5 transition-transform duration-150 ${
                    menuOpen ? 'rotate-45' : ''
                  }`}
                />
              </button>

              <PlusAttachmentMenu
                isOpen={menuOpen}
                onClose={() => setMenuOpen(false)}
                onUploadFiles={() => fileInputRef.current?.click()}
                onTakePhoto={() => setCameraOpen(true)}
                onUploadImages={() => imageInputRef.current?.click()}
              />
            </div>

            {/* Hidden File Inputs */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={DOCUMENT_ACCEPT}
              onChange={handleFilesSelected}
              className="hidden"
            />
            <input
              ref={imageInputRef}
              type="file"
              multiple
              accept={IMAGE_ACCEPT}
              onChange={handleFilesSelected}
              className="hidden"
            />

            {/* Multiline Textarea */}
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask Terra AI anything, or attach files via + ..."
              rows={1}
              className="max-h-[180px] min-h-[38px] flex-1 resize-none bg-transparent px-2 py-2 text-[15px] leading-snug text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />

            {/* Voice Input Microphone */}
            <button
              type="button"
              onClick={onToggleListening}
              title={
                isSpeechSupported
                  ? isListening
                    ? 'Stop voice input'
                    : 'Voice input (speech-to-text)'
                  : 'Voice input (browser speech recognition)'
              }
              aria-label="Voice input"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                isListening
                  ? 'animate-pulse bg-rose-500/15 text-rose-500'
                  : 'text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/10'
              }`}
            >
              {isListening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>

            {/* Send / Stop Generating */}
            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                title="Stop generating"
                aria-label="Stop generating"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--text-primary)] text-[var(--bg-app)] transition hover:opacity-85"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend}
                title="Send message"
                aria-label="Send message"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--text-primary)] text-[var(--bg-app)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ArrowUp className="h-4.5 w-4.5" />
              </button>
            )}
          </div>
        </div>

        <p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
          Terra AI uses Groq API. Supports multi-file analysis (PDF, DOCX, XLSX, CSV, TXT, Images). Verify important details.
        </p>
      </div>

      <CameraCaptureModal
        isOpen={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onAttachPhoto={(file) => onAddFiles([file])}
      />
    </div>
  );
};

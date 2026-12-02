import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Copy,
  FileSpreadsheet,
  FileText,
  Pencil,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatBytes } from '../../config/constants';
import { ChatMessage } from '../../types/chat';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageBubbleProps {
  message: ChatMessage;
  isLastAssistant: boolean;
  isStreaming: boolean;
  speakingMessageId: string | null;
  isTtsSupported: boolean;
  onRegenerate: () => void;
  onEditUserMessage: (messageId: string, newContent: string) => void;
  onFeedback: (messageId: string, feedback: 'up' | 'down' | null) => void;
  onSpeak: (messageId: string, text: string) => void;
}

function AttachmentBadge({
  att,
}: {
  att: NonNullable<ChatMessage['attachments']>[number];
}) {
  if (att.kind === 'image' && att.imageDataUrl) {
    return (
      <div className="group relative overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
        <img
          src={att.imageDataUrl}
          alt={att.fileName}
          className="h-36 w-36 object-cover transition duration-200 group-hover:scale-[1.02]"
        />
        <div className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-1 text-[11px] text-white backdrop-blur-xs">
          {att.fileName}
        </div>
      </div>
    );
  }

  const isSheet = att.kind === 'csv' || att.kind === 'xls' || att.kind === 'xlsx';
  const Icon = isSheet ? FileSpreadsheet : FileText;

  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-black/10 bg-black/[0.03] px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.04]">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <div className="max-w-[180px] truncate font-medium text-[var(--text-primary)]">
          {att.fileName}
        </div>
        <div className="text-[11px] text-[var(--text-muted)]">
          {att.kind.toUpperCase()} • {formatBytes(att.fileSize)}
          {att.metadata?.pageCount ? ` • ${att.metadata.pageCount}p` : ''}
          {att.metadata?.sheetNames?.length
            ? ` • ${att.metadata.sheetNames.length} sheet(s)`
            : ''}
        </div>
      </div>
    </div>
  );
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isLastAssistant,
  isStreaming,
  speakingMessageId,
  isTtsSupported,
  onRegenerate,
  onEditUserMessage,
  onFeedback,
  onSpeak,
}) => {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const isUser = message.role === 'user';
  const isSpeaking = speakingMessageId === message.id;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSaveEdit = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setIsEditing(false);
    if (trimmed !== message.content) {
      onEditUserMessage(message.id, trimmed);
    }
  };

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="group flex w-full justify-end"
      >
        <div className="flex max-w-[85%] flex-col items-end gap-2 sm:max-w-[75%]">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) => (
                <AttachmentBadge key={att.id} att={att} />
              ))}
            </div>
          )}

          {isEditing ? (
            <div className="w-full min-w-[280px] rounded-2xl border border-black/15 bg-[var(--bg-surface)] p-3 shadow-sm sm:min-w-[420px] dark:border-white/15">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                className="w-full resize-y bg-transparent text-sm text-[var(--text-primary)] outline-none"
                autoFocus
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(message.content);
                    setIsEditing(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                >
                  Save &amp; Send
                </button>
              </div>
            </div>
          ) : (
            <div className="relative flex items-start gap-2">
              {!isStreaming && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(message.content);
                    setIsEditing(true);
                  }}
                  title="Edit message"
                  className="mt-2 rounded-lg p-1.5 text-[var(--text-muted)] opacity-75 transition hover:bg-black/5 hover:text-[var(--text-primary)] md:opacity-0 md:group-hover:opacity-100 dark:hover:bg-white/10"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
              <div className="rounded-3xl bg-[var(--bg-user-bubble)] px-4.5 py-3 text-[15px] leading-relaxed text-[var(--text-primary)] shadow-xs">
                <p className="whitespace-pre-wrap">{message.content}</p>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="group flex w-full items-start gap-3.5 sm:gap-4"
    >
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
        <Sparkles className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span className="font-semibold text-[var(--text-primary)]">Terra AI</span>
          {message.model && (
            <span className="rounded-full bg-black/[0.04] px-2 py-0.5 font-mono text-[10.5px] dark:bg-white/[0.06]">
              {message.model}
            </span>
          )}
        </div>

        <MarkdownRenderer content={message.content} />

        {!isStreaming && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1 opacity-85 transition-opacity group-hover:opacity-100">
            <button
              type="button"
              onClick={handleCopy}
              title="Copy response"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[var(--text-muted)] transition hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/10"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {isLastAssistant && (
              <button
                type="button"
                onClick={onRegenerate}
                title="Regenerate response"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[var(--text-muted)] transition hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onFeedback(message.id, message.feedback === 'up' ? null : 'up')
              }
              title="Good response"
              className={`rounded-lg p-1.5 transition hover:bg-black/5 dark:hover:bg-white/10 ${
                message.feedback === 'up'
                  ? 'text-emerald-500'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                onFeedback(message.id, message.feedback === 'down' ? null : 'down')
              }
              title="Needs improvement"
              className={`rounded-lg p-1.5 transition hover:bg-black/5 dark:hover:bg-white/10 ${
                message.feedback === 'down'
                  ? 'text-rose-500'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>

            {isTtsSupported && (
              <button
                type="button"
                onClick={() => onSpeak(message.id, message.content)}
                title={isSpeaking ? 'Stop speaking' : 'Read aloud'}
                className={`rounded-lg p-1.5 transition hover:bg-black/5 dark:hover:bg-white/10 ${
                  isSpeaking
                    ? 'text-emerald-500'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isSpeaking ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, Sparkles } from 'lucide-react';
import { ChatMessage } from '../../types/chat';
import { MarkdownRenderer } from './MarkdownRenderer';
import { MessageBubble } from './MessageBubble';
import { WelcomeScreen } from './WelcomeScreen';

interface MessageListProps {
  messages: ChatMessage[];
  streamingText: string;
  streamingModel: string;
  isStreaming: boolean;
  groqConfigured: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  showScrollButton: boolean;
  speakingMessageId: string | null;
  isTtsSupported: boolean;
  onScroll: () => void;
  onScrollToBottom: () => void;
  onSelectPrompt: (prompt: string) => void;
  onRegenerate: () => void;
  onEditUserMessage: (messageId: string, newContent: string) => void;
  onFeedback: (messageId: string, feedback: 'up' | 'down' | null) => void;
  onSpeak: (messageId: string, text: string) => void;
}

export const MessageList: React.FC<MessageListProps> = ({
  messages,
  streamingText,
  streamingModel,
  isStreaming,
  groqConfigured,
  containerRef,
  showScrollButton,
  speakingMessageId,
  isTtsSupported,
  onScroll,
  onScrollToBottom,
  onSelectPrompt,
  onRegenerate,
  onEditUserMessage,
  onFeedback,
  onSpeak,
}) => {
  const lastAssistantId = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant')?.id;

  return (
    <div className="relative flex-1 overflow-hidden">
      <div
        ref={containerRef}
        onScroll={onScroll}
        className="h-full overflow-y-auto scroll-smooth"
      >
        {messages.length === 0 && !isStreaming ? (
          <WelcomeScreen
            groqConfigured={groqConfigured}
            onSelectPrompt={onSelectPrompt}
          />
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-7 px-4 py-6 pb-10 sm:px-6">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isLastAssistant={msg.id === lastAssistantId}
                isStreaming={isStreaming}
                speakingMessageId={speakingMessageId}
                isTtsSupported={isTtsSupported}
                onRegenerate={onRegenerate}
                onEditUserMessage={onEditUserMessage}
                onFeedback={onFeedback}
                onSpeak={onSpeak}
              />
            ))}

            {isStreaming && (
              <div className="flex w-full items-start gap-3.5 sm:gap-4">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
                  <Sparkles className="h-4 w-4 animate-pulse" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Terra AI
                    </span>
                    {streamingModel && (
                      <span className="rounded-full bg-black/[0.04] px-2 py-0.5 font-mono text-[10.5px] dark:bg-white/[0.06]">
                        {streamingModel}
                      </span>
                    )}
                  </div>

                  {streamingText ? (
                    <div className="relative">
                      <MarkdownRenderer content={streamingText} />
                      <span className="ml-1 inline-block h-4 w-2 animate-pulse rounded-xs bg-emerald-500 align-middle" />
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 py-2">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-500 [animation-delay:-0.3s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-500 [animation-delay:-0.15s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-500" />
                      <span className="ml-2 text-xs text-[var(--text-muted)]">
                        Thinking with Groq...
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Scroll-to-Bottom Button */}
      <AnimatePresence>
        {showScrollButton && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            transition={{ duration: 0.16 }}
            onClick={onScrollToBottom}
            aria-label="Scroll to latest message"
            className="absolute bottom-4 left-1/2 z-20 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-black/15 bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-lg backdrop-blur-md transition hover:scale-105 hover:border-emerald-500/50 dark:border-white/15"
          >
            <ArrowDown className="h-4 w-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

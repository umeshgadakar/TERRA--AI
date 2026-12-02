import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, FileUp, Info, X } from 'lucide-react';
import { MessageList } from '../components/chat/MessageList';
import { MessageComposer } from '../components/composer/MessageComposer';
import { Sidebar } from '../components/layout/Sidebar';
import { TopBar } from '../components/layout/TopBar';
import { SettingsModal } from '../components/modals/SettingsModal';
import { useAttachments } from '../hooks/useAttachments';
import { useSmartScroll } from '../hooks/useSmartScroll';
import { useTheme } from '../hooks/useTheme';
import { useVoiceInput } from '../hooks/useVoiceInput';
import {
  addMemory,
  ChatStreamEvent,
  clearMemories,
  deleteConversation,
  fetchConversation,
  fetchConversations,
  fetchHealth,
  fetchMemories,
  fetchModels,
  fetchPreferences,
  removeMemory,
  renameConversation,
  savePreferences,
  streamChatTurn,
  streamEditMessage,
  streamRegenerate,
  submitMessageFeedback,
} from '../services/api';
import {
  ChatMessage,
  Conversation,
  GroqModelInfo,
  HealthStatus,
  MemoryCategory,
  UserMemory,
  UserPreferences,
} from '../types/chat';

export const ChatPage: React.FC = () => {
  const { theme, setTheme, toggleTheme } = useTheme('dark');

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [models, setModels] = useState<GroqModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState('openai/gpt-oss-120b');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [memories, setMemories] = useState<UserMemory[]>([]);

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingModel, setStreamingModel] = useState('');

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const [isSidebarOpenDesktop, setIsSidebarOpenDesktop] = useState(true);
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const dragCounterRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const {
    attachments,
    attachmentError,
    clearAttachmentError,
    addFiles,
    removeAttachment,
    clearAttachments,
    isUploading,
    readyAttachmentIds,
  } = useAttachments();

  const {
    containerRef,
    showScrollButton,
    handleScroll,
    scrollToBottom,
  } = useSmartScroll({
    messageCount: messages.length,
    streamingText,
    isStreaming,
    conversationId: activeConversationId,
  });

  const {
    isListening,
    voiceError,
    clearVoiceError,
    isSpeechInputSupported,
    isTtsSupported,
    speakingMessageId,
    toggleListening,
    speakMessage,
  } = useVoiceInput((transcript) => {
    setInput((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
  });

  const refreshConversations = useCallback(async (query?: string) => {
    try {
      const list = await fetchConversations(query);
      setConversations(list);
    } catch {
      // handled gracefully
    }
  }, []);

  const refreshMemories = useCallback(async () => {
    try {
      const list = await fetchMemories();
      setMemories(list);
    } catch {
      // ignore
    }
  }, []);

  // Initial bootstrap
  useEffect(() => {
    (async () => {
      try {
        const [healthRes, modelsRes, convList, prefsRes, memList] = await Promise.all([
          fetchHealth(),
          fetchModels(),
          fetchConversations(),
          fetchPreferences(),
          fetchMemories(),
        ]);
        setHealth(healthRes);
        setModels(modelsRes.models);
        setConversations(convList);
        setPreferences(prefsRes);
        setMemories(memList);

        const availableIds = new Set(modelsRes.models.map((m) => m.id));
        const defaultMod =
          (prefsRes.defaultModel && availableIds.has(prefsRes.defaultModel)
            ? prefsRes.defaultModel
            : null) ||
          (availableIds.has(modelsRes.defaultModel) ? modelsRes.defaultModel : null) ||
          modelsRes.models[0]?.id;
        if (defaultMod) setSelectedModel(defaultMod);
        if (prefsRes.theme) setTheme(prefsRes.theme);
      } catch (err) {
        setBannerError(
          err instanceof Error
            ? `Could not connect to backend API: ${err.message}`
            : 'Could not connect to backend API.'
        );
      }
    })();
  }, [setTheme]);

  // Search conversations
  useEffect(() => {
    const timer = setTimeout(() => {
      refreshConversations(searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, refreshConversations]);

  const handleSelectConversation = async (id: string) => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
    }
    setBannerError(null);
    setBannerNotice(null);
    try {
      const conv = await fetchConversation(id);
      setActiveConversationId(conv.id);
      setMessages(conv.messages);
      if (conv.model) setSelectedModel(conv.model);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Failed to load conversation.'
      );
    }
  };

  const handleNewChat = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
    }
    setActiveConversationId(undefined);
    setMessages([]);
    setStreamingText('');
    setBannerError(null);
    setBannerNotice(null);
    clearAttachments();
  };

  const handleStreamEvent = useCallback(
    (event: ChatStreamEvent) => {
      if (event.type === 'meta') {
        setActiveConversationId(event.conversation.id);
        setStreamingModel(event.model);
        if (event.notice) setBannerNotice(event.notice);
        setMessages((prev) => {
          const withoutOptimistic = prev.filter((m) => !m.id.startsWith('optimistic-'));
          const exists = withoutOptimistic.some((m) => m.id === event.userMessage.id);
          return exists ? withoutOptimistic : [...withoutOptimistic, event.userMessage];
        });
      } else if (event.type === 'token') {
        setStreamingText((prev) => prev + event.content);
      } else if (event.type === 'done') {
        setMessages((prev) => [...prev, event.assistantMessage]);
        setStreamingText('');
        setIsStreaming(false);
        refreshConversations(searchQuery);
        refreshMemories();
      } else if (event.type === 'error') {
        setBannerError(event.message);
        setStreamingText('');
        setIsStreaming(false);
      }
    },
    [refreshConversations, refreshMemories, searchQuery]
  );

  const handleSend = async (overridePrompt?: string) => {
    const promptText = (overridePrompt ?? input).trim();
    if (!promptText && readyAttachmentIds.length === 0) return;
    if (isStreaming || isUploading) return;

    setBannerError(null);
    setBannerNotice(null);

    const optimisticUserMsg: ChatMessage = {
      id: `optimistic-${Date.now()}`,
      conversationId: activeConversationId ?? 'pending',
      role: 'user',
      content:
        promptText ||
        `Analyze the attached ${readyAttachmentIds.length === 1 ? 'file' : 'files'}.`,
      attachments: attachments
        .filter((a) => a.status === 'ready' && a.uploaded)
        .map((a) => a.uploaded!),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const currentAttachmentIds = [...readyAttachmentIds];

    if (!overridePrompt) setInput('');
    clearAttachments();
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setIsStreaming(true);
    setStreamingText('');
    setStreamingModel(selectedModel);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await streamChatTurn({
        conversationId: activeConversationId,
        message: promptText,
        model: selectedModel,
        attachmentIds: currentAttachmentIds,
        signal: controller.signal,
        onEvent: handleStreamEvent,
      });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setBannerError(
          err instanceof Error ? err.message : 'Failed to stream response.'
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingText('');
      abortControllerRef.current = null;
    }
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
  };

  const handleRegenerate = async () => {
    if (!activeConversationId || isStreaming) return;
    setBannerError(null);
    setBannerNotice(null);

    // Trim trailing assistant message locally before streaming replacement
    setMessages((prev) => {
      const lastUserIdx = [...prev].reverse().findIndex((m) => m.role === 'user');
      if (lastUserIdx === -1) return prev;
      return prev.slice(0, prev.length - lastUserIdx);
    });

    setIsStreaming(true);
    setStreamingText('');
    setStreamingModel(selectedModel);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await streamRegenerate({
        conversationId: activeConversationId,
        model: selectedModel,
        signal: controller.signal,
        onEvent: handleStreamEvent,
      });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setBannerError(
          err instanceof Error ? err.message : 'Failed to regenerate response.'
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingText('');
      abortControllerRef.current = null;
    }
  };

  const handleEditUserMessage = async (messageId: string, newContent: string) => {
    if (!activeConversationId || isStreaming) return;
    setBannerError(null);
    setBannerNotice(null);

    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === messageId);
      if (idx === -1) return prev;
      const updated = { ...prev[idx], content: newContent };
      return [...prev.slice(0, idx), updated];
    });

    setIsStreaming(true);
    setStreamingText('');
    setStreamingModel(selectedModel);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await streamEditMessage({
        conversationId: activeConversationId,
        messageId,
        content: newContent,
        model: selectedModel,
        signal: controller.signal,
        onEvent: handleStreamEvent,
      });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setBannerError(
          err instanceof Error ? err.message : 'Failed to edit and resend message.'
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingText('');
      abortControllerRef.current = null;
    }
  };

  const handleFeedback = async (
    messageId: string,
    feedback: 'up' | 'down' | null
  ) => {
    if (!activeConversationId) return;
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback } : m))
    );
    try {
      await submitMessageFeedback(activeConversationId, messageId, feedback);
    } catch {
      // ignore
    }
  };

  const handleRenameConversation = async (id: string, title: string) => {
    await renameConversation(id, title);
    await refreshConversations(searchQuery);
  };

  const handleDeleteConversation = async (id: string) => {
    await deleteConversation(id);
    if (id === activeConversationId) {
      handleNewChat();
    }
    await refreshConversations(searchQuery);
  };

  const handleUpdatePreferences = async (
    patch: Partial<Omit<UserPreferences, 'userId' | 'updatedAt'>>
  ) => {
    const updated = await savePreferences(patch);
    setPreferences(updated);
    if (patch.theme) setTheme(patch.theme);
    if (patch.defaultModel) setSelectedModel(patch.defaultModel);
  };

  // Drag & drop handlers on main workspace
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDraggingFiles(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDraggingFiles(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDraggingFiles(false);
    const dropped = Array.from(e.dataTransfer.files ?? []);
    if (dropped.length > 0) {
      addFiles(dropped);
    }
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isOpenDesktop={isSidebarOpenDesktop}
        isOpenMobile={isSidebarOpenMobile}
        displayName={preferences?.displayName || 'Guest User'}
        onCloseMobile={() => setIsSidebarOpenMobile(false)}
        onToggleDesktop={() => setIsSidebarOpenDesktop((v) => !v)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main
        className="relative flex min-w-0 flex-1 flex-col"
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <TopBar
          models={models}
          selectedModel={selectedModel}
          onSelectModel={setSelectedModel}
          isSidebarOpenDesktop={isSidebarOpenDesktop}
          onToggleDesktopSidebar={() => setIsSidebarOpenDesktop((v) => !v)}
          onOpenMobileSidebar={() => setIsSidebarOpenMobile(true)}
          activeConversationId={activeConversationId}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        {/* Status / Notice / Error Banners */}
        {(bannerError || bannerNotice) && (
          <div className="mx-auto w-full max-w-3xl px-4 pt-2 sm:px-6">
            {bannerError && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{bannerError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBannerError(null)}
                  className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {bannerNotice && !bannerError && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                <div className="flex items-center gap-2">
                  <Info className="h-4 w-4 shrink-0" />
                  <span>{bannerNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBannerNotice(null)}
                  className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        <MessageList
          messages={messages}
          streamingText={streamingText}
          streamingModel={streamingModel}
          isStreaming={isStreaming}
          groqConfigured={health?.groqConfigured ?? true}
          containerRef={containerRef}
          showScrollButton={showScrollButton}
          speakingMessageId={speakingMessageId}
          isTtsSupported={isTtsSupported}
          onScroll={handleScroll}
          onScrollToBottom={() => scrollToBottom('smooth')}
          onSelectPrompt={(prompt) => handleSend(prompt)}
          onRegenerate={handleRegenerate}
          onEditUserMessage={handleEditUserMessage}
          onFeedback={handleFeedback}
          onSpeak={speakMessage}
        />

        <MessageComposer
          input={input}
          setInput={setInput}
          attachments={attachments}
          attachmentError={attachmentError}
          clearAttachmentError={clearAttachmentError}
          isUploading={isUploading}
          isStreaming={isStreaming}
          isListening={isListening}
          isSpeechSupported={isSpeechInputSupported}
          voiceError={voiceError}
          clearVoiceError={clearVoiceError}
          onToggleListening={toggleListening}
          onAddFiles={addFiles}
          onRemoveAttachment={removeAttachment}
          onSend={() => handleSend()}
          onStop={handleStop}
        />

        {/* Drag & Drop Fullscreen Overlay */}
        <AnimatePresence>
          {isDraggingFiles && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-emerald-500/10 p-6 backdrop-blur-xs"
            >
              <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-emerald-500 bg-[var(--bg-surface)]/95 px-10 py-8 text-center shadow-2xl">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
                  <FileUp className="h-6 w-6" />
                </div>
                <div className="text-base font-semibold text-[var(--text-primary)]">
                  Drop files or images to attach
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  Supports PDF, DOC, DOCX, TXT, CSV, XLS, XLSX, PNG, JPG, JPEG, WEBP
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        preferences={preferences}
        memories={memories}
        models={models}
        health={health}
        onUpdatePreferences={handleUpdatePreferences}
        onAddMemory={async (m: {
          content: string;
          category: MemoryCategory;
          importance?: number;
        }) => {
          const created = await addMemory(m);
          setMemories((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
        }}
        onDeleteMemory={async (id) => {
          await removeMemory(id);
          setMemories((prev) => prev.filter((m) => m.id !== id));
        }}
        onClearMemories={async () => {
          await clearMemories();
          setMemories([]);
        }}
      />
    </div>
  );
};

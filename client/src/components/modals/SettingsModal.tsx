import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Brain,
  Database,
  Plus,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import {
  GroqModelInfo,
  HealthStatus,
  MemoryCategory,
  UserMemory,
  UserPreferences,
} from '../../types/chat';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  preferences: UserPreferences | null;
  memories: UserMemory[];
  models: GroqModelInfo[];
  health: HealthStatus | null;
  onUpdatePreferences: (
    patch: Partial<Omit<UserPreferences, 'userId' | 'updatedAt'>>
  ) => Promise<void>;
  onAddMemory: (input: {
    content: string;
    category: MemoryCategory;
    importance?: number;
  }) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onClearMemories: () => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  preferences,
  memories,
  models,
  health,
  onUpdatePreferences,
  onAddMemory,
  onDeleteMemory,
  onClearMemories,
}) => {
  const [tab, setTab] = useState<'general' | 'memory' | 'system'>('general');
  const [newMemText, setNewMemText] = useState('');
  const [newMemCategory, setNewMemCategory] = useState<MemoryCategory>('fact');

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMemText.trim();
    if (trimmed.length < 3) return;
    await onAddMemory({ content: trimmed, category: newMemCategory, importance: 4 });
    setNewMemText('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-black/10 bg-[var(--bg-surface)] shadow-2xl dark:border-white/15"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Settings &amp; AI Memory
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/10"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 border-b border-[var(--border-subtle)] px-5 py-2">
              {[
                { id: 'general' as const, label: 'General', icon: Settings2 },
                { id: 'memory' as const, label: `Memory (${memories.length})`, icon: Brain },
                { id: 'system' as const, label: 'Architecture', icon: Database },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      tab === t.id
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/8'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {tab === 'general' && preferences && (
                <div className="space-y-4 text-sm">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={preferences.displayName}
                      onChange={(e) =>
                        onUpdatePreferences({ displayName: e.target.value })
                      }
                      className="w-full rounded-xl border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-white/15"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Theme
                      </label>
                      <select
                        value={preferences.theme}
                        onChange={(e) =>
                          onUpdatePreferences({
                            theme: e.target.value as UserPreferences['theme'],
                          })
                        }
                        className="w-full rounded-xl border border-black/15 bg-[var(--bg-surface)] px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-white/15"
                      >
                        <option value="dark">Dark</option>
                        <option value="light">Light</option>
                        <option value="system">System</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Response Depth
                      </label>
                      <select
                        value={preferences.responseStyle}
                        onChange={(e) =>
                          onUpdatePreferences({
                            responseStyle: e.target.value as UserPreferences['responseStyle'],
                          })
                        }
                        className="w-full rounded-xl border border-black/15 bg-[var(--bg-surface)] px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-white/15"
                      >
                        <option value="balanced">Balanced (Proportional)</option>
                        <option value="detailed">Detailed &amp; Comprehensive</option>
                        <option value="concise">Concise</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      Default Groq Model
                    </label>
                    <select
                      value={preferences.defaultModel}
                      onChange={(e) =>
                        onUpdatePreferences({ defaultModel: e.target.value })
                      }
                      className="w-full rounded-xl border border-black/15 bg-[var(--bg-surface)] px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-white/15"
                    >
                      {models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      Custom Instructions
                    </label>
                    <textarea
                      rows={3}
                      value={preferences.customInstructions}
                      onChange={(e) =>
                        onUpdatePreferences({ customInstructions: e.target.value })
                      }
                      placeholder="e.g., Prefer TypeScript examples, explain trade-offs clearly..."
                      className="w-full rounded-xl border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-white/15"
                    />
                  </div>
                </div>
              )}

              {tab === 'memory' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3.5">
                    <div>
                      <div className="text-sm font-medium text-[var(--text-primary)]">
                        Long-Term AI Memory
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Automatically remembers preferences &amp; facts across conversations.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences?.memoryEnabled ?? true}
                      onChange={(e) =>
                        onUpdatePreferences({ memoryEnabled: e.target.checked })
                      }
                      className="h-4 w-4 accent-emerald-500"
                    />
                  </div>

                  <form onSubmit={handleAddMemory} className="flex gap-2">
                    <select
                      value={newMemCategory}
                      onChange={(e) => setNewMemCategory(e.target.value as MemoryCategory)}
                      className="rounded-xl border border-black/15 bg-[var(--bg-surface)] px-2.5 py-2 text-xs outline-none dark:border-white/15"
                    >
                      <option value="fact">Fact</option>
                      <option value="preference">Preference</option>
                      <option value="project">Project</option>
                    </select>
                    <input
                      type="text"
                      value={newMemText}
                      onChange={(e) => setNewMemText(e.target.value)}
                      placeholder="Add something for Terra AI to remember..."
                      className="flex-1 rounded-xl border border-black/15 bg-transparent px-3 py-2 text-xs outline-none focus:border-emerald-500 dark:border-white/15"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Save
                    </button>
                  </form>

                  <div className="space-y-2">
                    {memories.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                        No stored memories yet. Say "Remember that..." in chat or add one above.
                      </p>
                    ) : (
                      memories.map((mem) => (
                        <div
                          key={mem.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3"
                        >
                          <div className="min-w-0">
                            <span className="mr-2 inline-block rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 uppercase dark:text-emerald-400">
                              {mem.category}
                            </span>
                            <span className="text-xs text-[var(--text-primary)]">
                              {mem.content}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteMemory(mem.id)}
                            className="shrink-0 rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-500"
                            title="Delete memory"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {memories.length > 0 && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={onClearMemories}
                        className="text-xs font-medium text-rose-500 hover:underline"
                      >
                        Clear all memories
                      </button>
                    </div>
                  )}
                </div>
              )}

              {tab === 'system' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                    <div className="font-semibold text-[var(--text-primary)]">
                      Groq Inference Status
                    </div>
                    <div className="mt-1 text-[var(--text-secondary)]">
                      API Key Configured:{' '}
                      <span
                        className={
                          health?.groqConfigured ? 'text-emerald-500 font-medium' : 'text-amber-500 font-medium'
                        }
                      >
                        {health?.groqConfigured ? 'Connected' : 'Not Configured (set GROQ_API_KEY in server/.env)'}
                      </span>
                    </div>
                    <div className="mt-1 text-[var(--text-muted)]">
                      Default Text Model: <code className="font-mono">{health?.defaultModel}</code>
                    </div>
                    <div className="mt-0.5 text-[var(--text-muted)]">
                      Default Vision Model: <code className="font-mono">{health?.visionModel}</code>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                    <div className="font-semibold text-[var(--text-primary)]">
                      Persistence &amp; Supabase Readiness
                    </div>
                    <div className="mt-1 text-[var(--text-secondary)]">
                      Active Storage:{' '}
                      <code className="font-mono">{health?.storageProvider || 'local-json'}</code>
                    </div>
                    <div className="mt-1 text-[var(--text-muted)]">
                      Supabase Adapter:{' '}
                      {health?.supabaseReady
                        ? 'Active'
                        : 'Standby (run supabase/schema.sql and set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY to switch)'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

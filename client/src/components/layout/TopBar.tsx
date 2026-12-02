import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  Eye,
  Menu,
  Moon,
  PanelLeftOpen,
  Sun,
} from 'lucide-react';
import { getExportUrl } from '../../services/api';
import { GroqModelInfo } from '../../types/chat';

interface TopBarProps {
  models: GroqModelInfo[];
  selectedModel: string;
  onSelectModel: (modelId: string) => void;
  isSidebarOpenDesktop: boolean;
  onToggleDesktopSidebar: () => void;
  onOpenMobileSidebar: () => void;
  activeConversationId?: string;
  theme: 'light' | 'dark' | 'system';
  onToggleTheme: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  models,
  selectedModel,
  onSelectModel,
  isSidebarOpenDesktop,
  onToggleDesktopSidebar,
  onOpenMobileSidebar,
  activeConversationId,
  theme,
  onToggleTheme,
}) => {
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!modelMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [modelMenuOpen]);

  const currentModel = models.find((m) => m.id === selectedModel);
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-app)]/90 px-3 backdrop-blur-md sm:px-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open menu"
          className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)] md:hidden dark:hover:bg-white/10"
        >
          <Menu className="h-5 w-5" />
        </button>

        {!isSidebarOpenDesktop && (
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)] md:inline-flex dark:hover:bg-white/10"
          >
            <PanelLeftOpen className="h-4.5 w-4.5" />
          </button>
        )}

        {/* Model Selector */}
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setModelMenuOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] transition hover:bg-black/5 dark:hover:bg-white/8"
          >
            <span className="max-w-[190px] truncate sm:max-w-[260px]">
              {currentModel?.name || selectedModel}
            </span>
            {currentModel?.supportsVision && (
              <span className="hidden items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-medium text-emerald-600 sm:inline-flex dark:text-emerald-400">
                <Eye className="h-3 w-3" />
                Vision
              </span>
            )}
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
          </button>

          {modelMenuOpen && (
            <div className="absolute top-11 left-0 z-30 max-h-80 w-[calc(100vw-2rem)] max-w-80 overflow-y-auto rounded-2xl border border-black/10 bg-[var(--bg-surface)] p-1.5 shadow-2xl dark:border-white/15">
              <div className="px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-muted)] uppercase">
                Groq Supported Models
              </div>
              {models.map((m) => {
                const active = m.id === selectedModel;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onSelectModel(m.id);
                      setModelMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                      active
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'hover:bg-black/5 dark:hover:bg-white/8'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 truncate text-xs font-semibold text-[var(--text-primary)]">
                        <span className="truncate">{m.name}</span>
                        {m.supportsVision && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-500">
                            Vision
                          </span>
                        )}
                      </div>
                      <div className="truncate font-mono text-[10.5px] text-[var(--text-muted)]">
                        {m.id}
                      </div>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-emerald-500" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1.5">
        {activeConversationId && (
          <a
            href={getExportUrl(activeConversationId, 'markdown')}
            download
            title="Export conversation as Markdown"
            className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-black/5 hover:text-[var(--text-primary)] dark:border-white/10 dark:hover:bg-white/8"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export</span>
          </a>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle theme"
          className="rounded-xl p-2 text-[var(--text-secondary)] transition hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/10"
        >
          {isDark ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
        </button>
      </div>
    </header>
  );
};

import React from 'react';
import { motion } from 'framer-motion';
import { Code2, FileSpreadsheet, Languages, Lightbulb, Sparkles } from 'lucide-react';
import { WELCOME_SUGGESTIONS } from '../../config/constants';

interface WelcomeScreenProps {
  groqConfigured: boolean;
  onSelectPrompt: (prompt: string) => void;
}

const ICONS = [Lightbulb, Code2, FileSpreadsheet, Languages];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  groqConfigured,
  onSelectPrompt,
}) => {
  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/20 to-teal-500/10 text-emerald-500 shadow-sm"
      >
        <Sparkles className="h-7 w-7" />
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.05 }}
        className="text-center text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl"
      >
        How can I help you today?
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.1 }}
        className="mt-2 max-w-xl text-center text-sm text-[var(--text-secondary)]"
      >
        Powered by Groq LPU inference. Ask anything, write code, or click{' '}
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-black/15 font-semibold dark:border-white/20">
          +
        </span>{' '}
        to analyze PDFs, Word docs, Excel sheets, CSVs, and photos together.
      </motion.p>

      {!groqConfigured && (
        <div className="mt-4 w-full max-w-xl rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
          <strong>Groq API key needed:</strong> Set <code className="font-mono">GROQ_API_KEY</code> in{' '}
          <code className="font-mono">server/.env</code> and restart the backend server to enable live AI responses.
        </div>
      )}

      <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        {WELCOME_SUGGESTIONS.map((item, idx) => {
          const Icon = ICONS[idx % ICONS.length];
          return (
            <motion.button
              key={item.title}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: 0.08 + idx * 0.04 }}
              onClick={() => onSelectPrompt(item.prompt)}
              className="group flex flex-col items-start rounded-2xl border border-black/10 bg-[var(--bg-surface)] p-4 text-left transition hover:border-emerald-500/40 hover:bg-black/[0.02] dark:border-white/10 dark:hover:bg-white/[0.04]"
            >
              <div className="mb-2 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <Icon className="h-4 w-4" />
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  {item.title}
                </span>
              </div>
              <span className="text-xs text-[var(--text-muted)]">{item.subtitle}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};

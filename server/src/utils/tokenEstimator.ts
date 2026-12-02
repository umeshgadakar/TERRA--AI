import { env } from '../config/env.js';

export interface TokenBudget {
  contextWindow: number;
  maxCompletionTokens: number;
  maxInputTokens: number;
  effectiveTpmLimit: number;
}

/**
 * Conservative, fast token estimator calibrated for LLaMA / GPT-OSS / Qwen BPE tokenizers.
 * - ASCII prose/code averages ~3.3-3.8 chars/token; dense punctuation/JSON/tables ~2.8 chars/token.
 * - Non-ASCII scripts (e.g. Hindi Devanagari) average ~1.4-2.0 chars/token.
 * Using a conservative estimate prevents silent 400/413 context-limit errors.
 */
export function estimateTextTokens(text: string): number {
  if (!text) return 0;

  let asciiCount = 0;
  let nonAsciiCount = 0;
  let symbolCount = 0;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code > 127) {
      nonAsciiCount++;
    } else {
      asciiCount++;
      if (
        (code >= 33 && code <= 47) ||
        (code >= 58 && code <= 64) ||
        (code >= 91 && code <= 96) ||
        (code >= 123 && code <= 126)
      ) {
        symbolCount++;
      }
    }
  }

  // Dense symbols/pipes/brackets (tables, CSV, code) consume slightly more tokens
  const asciiRate = symbolCount > asciiCount * 0.12 ? 2.9 : 3.4;
  const asciiTokens = Math.ceil(asciiCount / asciiRate);
  const nonAsciiTokens = Math.ceil(nonAsciiCount / 1.5);

  return asciiTokens + nonAsciiTokens;
}

export type EstimatableMessage = {
  role: string;
  content:
    | string
    | Array<
        | { type: 'text'; text: string }
        | { type: 'image_url'; image_url: { url: string } }
      >;
};

export function estimateMessageTokens(msg: EstimatableMessage): number {
  const overhead = 4;
  if (typeof msg.content === 'string') {
    return overhead + estimateTextTokens(msg.content);
  }

  let total = overhead;
  for (const part of msg.content) {
    if (part.type === 'text') {
      total += estimateTextTokens(part.text);
    } else if (part.type === 'image_url') {
      // High-detail vision tile budget estimate per image
      total += 850;
    }
  }
  return total;
}

export function estimateMessagesTokens(messages: EstimatableMessage[]): number {
  let sum = 3; // assistant reply priming
  for (const m of messages) {
    sum += estimateMessageTokens(m);
  }
  return sum;
}

export function charsForTokenBudget(tokens: number): number {
  return Math.max(200, Math.floor(tokens * 3.1));
}

export function computeModelTokenBudget(params: {
  contextWindow?: number;
  modelMaxCompletionTokens?: number;
  observedTpmLimit?: number;
  tightenFactor?: number;
}): TokenBudget {
  const contextWindow = params.contextWindow ?? 131072;
  const modelMaxOut = params.modelMaxCompletionTokens ?? 4096;

  // Never set max_tokens >= contextWindow (e.g. allam-2-7b has 4096 contextWindow)
  const safeMaxCompletion = Math.max(
    512,
    Math.min(
      4096,
      modelMaxOut,
      Math.floor(contextWindow * 0.4)
    )
  );

  // Default conservatively to 8000 TPM (Groq free/on-demand baseline) unless headers or env indicate higher
  const effectiveTpmLimit =
    env.GROQ_TPM_LIMIT ??
    params.observedTpmLimit ??
    8000;

  // Leave safety headroom for tokenizer variance + reply/reasoning tokens within TPM
  const tpmSafeInput =
    effectiveTpmLimit <= 12000
      ? Math.max(1800, Math.floor(effectiveTpmLimit * 0.7))
      : Math.max(4000, Math.floor(effectiveTpmLimit * 0.8));

  const contextSafeInput = Math.max(1024, contextWindow - safeMaxCompletion - 128);
  const rawMaxInput = Math.min(contextSafeInput, tpmSafeInput);
  const tighten = params.tightenFactor ?? 1;

  return {
    contextWindow,
    maxCompletionTokens: safeMaxCompletion,
    maxInputTokens: Math.max(800, Math.floor(rawMaxInput * tighten)),
    effectiveTpmLimit,
  };
}

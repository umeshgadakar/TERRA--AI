import Groq from 'groq-sdk';
import { env } from '../config/env.js';
import { GroqModelInfo } from '../types/chat.js';
import {
  ConfigurationError,
  ContextLengthError,
  ProviderError,
  RateLimitError,
} from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { computeModelTokenBudget, TokenBudget } from '../utils/tokenEstimator.js';

export type GroqMessageContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface GroqChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | GroqMessageContentPart[];
}

const KNOWN_MODEL_META: Record<
  string,
  {
    name: string;
    supportsVision: boolean;
    tier: 'production' | 'preview';
    contextWindow: number;
    maxCompletionTokens: number;
    priority: number;
  }
> = {
  'openai/gpt-oss-120b': {
    name: 'GPT-OSS 120B',
    supportsVision: false,
    tier: 'production',
    contextWindow: 131072,
    maxCompletionTokens: 65536,
    priority: 100,
  },
  'qwen/qwen3.8-27b': {
    name: 'Qwen 3.8 27B (Vision)',
    supportsVision: true,
    tier: 'production',
    contextWindow: 131072,
    maxCompletionTokens: 16384,
    priority: 95,
  },
  'openai/gpt-oss-20b': {
    name: 'GPT-OSS 20B',
    supportsVision: false,
    tier: 'production',
    contextWindow: 131072,
    maxCompletionTokens: 65536,
    priority: 90,
  },
  'openai/gpt-oss-safeguard-20b': {
    name: 'GPT-OSS Safeguard 20B',
    supportsVision: false,
    tier: 'production',
    contextWindow: 131072,
    maxCompletionTokens: 65536,
    priority: 40,
  },
  'llama-3.3-70b-versatile': {
    name: 'Llama 3.3 70B Versatile',
    supportsVision: false,
    tier: 'production',
    contextWindow: 131072,
    maxCompletionTokens: 32768,
    priority: 98,
  },
  'llama-3.1-8b-instant': {
    name: 'Llama 3.1 8B Instant',
    supportsVision: false,
    tier: 'production',
    contextWindow: 131072,
    maxCompletionTokens: 131072,
    priority: 85,
  },
  'meta-llama/llama-4-scout-17b-16e-instruct': {
    name: 'Llama 4 Scout 17B (Vision)',
    supportsVision: true,
    tier: 'production',
    contextWindow: 131072,
    maxCompletionTokens: 8192,
    priority: 92,
  },
  'allam-2-7b': {
    name: 'Allam 2 7B (4K Context)',
    supportsVision: false,
    tier: 'production',
    contextWindow: 4096,
    maxCompletionTokens: 4096,
    priority: 10,
  },
};

function isVisionModelId(id: string): boolean {
  if (KNOWN_MODEL_META[id]?.supportsVision) return true;
  const lower = id.toLowerCase();
  return (
    lower.includes('llama-4-scout') ||
    lower.includes('llama-4-maverick') ||
    lower.includes('vision') ||
    lower.includes('qwen3.8') ||
    lower.includes('muse-spark')
  );
}

function isChatCapableModel(id: string): boolean {
  const lower = id.toLowerCase();
  return (
    !lower.includes('whisper') &&
    !lower.includes('guard') &&
    !lower.includes('orpheus') &&
    !lower.includes('tts') &&
    !lower.includes('stt')
  );
}

class GroqService {
  private client: Groq | null = null;
  private cachedModels: { items: GroqModelInfo[]; fetchedAt: number } | null = null;
  private readonly cacheTtlMs = 5 * 60 * 1000;
  private observedTpmByModel = new Map<string, number>();

  private getClient(): Groq {
    if (!env.isGroqConfigured) {
      throw new ConfigurationError(
        'GROQ_API_KEY is not configured. Add a valid GROQ_API_KEY in server/.env and restart the server.'
      );
    }

    if (!this.client) {
      this.client = new Groq({
        apiKey: env.GROQ_API_KEY,
        timeout: env.REQUEST_TIMEOUT_MS,
        maxRetries: 2,
      });
    }
    return this.client;
  }

  private recordRateLimitHeaders(
    modelId: string,
    headers: { get(name: string): string | null } | undefined
  ): void {
    if (!headers) return;
    const tpmRaw = headers.get('x-ratelimit-limit-tokens');
    if (tpmRaw) {
      const parsed = Number.parseInt(tpmRaw, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        this.observedTpmByModel.set(modelId, parsed);
      }
    }
  }

  public getFallbackModels(): GroqModelInfo[] {
    return Object.entries(KNOWN_MODEL_META)
      .sort((a, b) => b[1].priority - a[1].priority)
      .map(([id, meta]) => ({
        id,
        name: meta.name,
        ownedBy: id.includes('/') ? id.split('/')[0] : 'Groq',
        contextWindow: meta.contextWindow,
        maxCompletionTokens: meta.maxCompletionTokens,
        supportsVision: meta.supportsVision,
        tier: meta.tier,
        isDefault: id === env.GROQ_MODEL,
        isDefaultVision: id === env.GROQ_VISION_MODEL,
      }));
  }

  public async listSupportedModels(forceRefresh = false): Promise<{
    models: GroqModelInfo[];
    source: 'live-groq-api' | 'configured-catalog';
  }> {
    if (!env.isGroqConfigured) {
      return { models: this.getFallbackModels(), source: 'configured-catalog' };
    }

    if (
      !forceRefresh &&
      this.cachedModels &&
      Date.now() - this.cachedModels.fetchedAt < this.cacheTtlMs
    ) {
      return { models: this.cachedModels.items, source: 'live-groq-api' };
    }

    try {
      const client = this.getClient();
      const response = await client.models.list();
      const rawList = response.data ?? [];

      const models: GroqModelInfo[] = rawList
        .filter((m) => m.id && isChatCapableModel(m.id))
        .map((m) => {
          const known = KNOWN_MODEL_META[m.id];
          const rawAny = m as {
            context_window?: number;
            max_completion_tokens?: number;
          };
          return {
            id: m.id,
            name: known?.name ?? m.id,
            ownedBy: m.owned_by ?? 'Groq',
            contextWindow: rawAny.context_window ?? known?.contextWindow ?? 32768,
            maxCompletionTokens:
              rawAny.max_completion_tokens ?? known?.maxCompletionTokens ?? 4096,
            supportsVision: isVisionModelId(m.id),
            tier: known?.tier ?? 'production',
            isDefault: m.id === env.GROQ_MODEL,
            isDefaultVision: m.id === env.GROQ_VISION_MODEL,
          };
        })
        .sort((a, b) => {
          if (a.isDefault) return -1;
          if (b.isDefault) return 1;
          if (a.isDefaultVision) return -1;
          if (b.isDefaultVision) return 1;
          const prioA = KNOWN_MODEL_META[a.id]?.priority ?? (a.contextWindow ?? 0) / 1000;
          const prioB = KNOWN_MODEL_META[b.id]?.priority ?? (b.contextWindow ?? 0) / 1000;
          if (prioB !== prioA) return prioB - prioA;
          return (b.contextWindow ?? 0) - (a.contextWindow ?? 0);
        });

      if (models.length > 0) {
        this.cachedModels = { items: models, fetchedAt: Date.now() };
        return { models, source: 'live-groq-api' };
      }
    } catch (err) {
      logger.warn('Failed to fetch live Groq model list; using configured catalog', {
        error: err instanceof Error ? err.message : String(err),
      });
    }

    return { models: this.getFallbackModels(), source: 'configured-catalog' };
  }

  public async getModelInfo(modelId: string): Promise<GroqModelInfo | undefined> {
    const { models } = await this.listSupportedModels();
    return models.find((m) => m.id === modelId);
  }

  public async getTokenBudget(
    modelId: string,
    tightenFactor = 1
  ): Promise<TokenBudget> {
    const info = await this.getModelInfo(modelId);
    const known = KNOWN_MODEL_META[modelId];
    return computeModelTokenBudget({
      contextWindow: info?.contextWindow ?? known?.contextWindow,
      modelMaxCompletionTokens:
        info?.maxCompletionTokens ?? known?.maxCompletionTokens,
      observedTpmLimit: this.observedTpmByModel.get(modelId),
      tightenFactor,
    });
  }

  private pickBestTextFallback(models: GroqModelInfo[]): GroqModelInfo | undefined {
    const preferredOrder = [
      env.GROQ_MODEL,
      'openai/gpt-oss-120b',
      'llama-3.3-70b-versatile',
      'qwen/qwen3.8-27b',
      'openai/gpt-oss-20b',
      'llama-3.1-8b-instant',
    ];
    for (const id of preferredOrder) {
      const match = models.find((m) => m.id === id);
      if (match) return match;
    }
    return [...models].sort(
      (a, b) => (b.contextWindow ?? 0) - (a.contextWindow ?? 0)
    )[0];
  }

  /**
   * Resolves and validates the model to use for a request, automatically switching
   * to a verified vision-capable model when images are attached and avoiding small-context
   * fallbacks like 4K models when large-context models are available.
   */
  public async resolveModel(
    requestedModel: string | undefined,
    requiresVision: boolean
  ): Promise<{ modelId: string; switchedForVision: boolean; reason?: string }> {
    const { models, source } = await this.listSupportedModels();
    const candidate = requestedModel?.trim() || env.GROQ_MODEL;
    const findModel = (id: string) => models.find((m) => m.id === id);

    if (requiresVision) {
      const requested = findModel(candidate);
      if (requested?.supportsVision) {
        return { modelId: requested.id, switchedForVision: false };
      }
      if (source !== 'live-groq-api' && isVisionModelId(candidate)) {
        return { modelId: candidate, switchedForVision: false };
      }

      const preferredVision = findModel(env.GROQ_VISION_MODEL);
      if (preferredVision) {
        return {
          modelId: preferredVision.id,
          switchedForVision: true,
          reason: `Switched from "${candidate}" to vision-capable model "${preferredVision.id}" to analyze attached images.`,
        };
      }

      const anyVision = models.find((m) => m.supportsVision);
      if (anyVision) {
        return {
          modelId: anyVision.id,
          switchedForVision: true,
          reason: `Switched from "${candidate}" to vision-capable model "${anyVision.id}" to analyze attached images.`,
        };
      }

      throw new ProviderError(
        `The selected model "${candidate}" does not support image input, and no vision-capable Groq model is currently available in your account.`,
        400,
        'VISION_MODEL_UNAVAILABLE'
      );
    }

    if (source === 'live-groq-api') {
      const found = findModel(candidate);
      if (!found) {
        const fallback = this.pickBestTextFallback(models);
        if (!fallback) {
          throw new ProviderError(
            `Model "${candidate}" is not available on your Groq account.`,
            400,
            'MODEL_UNAVAILABLE'
          );
        }
        logger.warn(
          `Requested model "${candidate}" unavailable on Groq; falling back to "${fallback.id}"`
        );
        return {
          modelId: fallback.id,
          switchedForVision: false,
          reason: `Model "${candidate}" is not enabled on your Groq account; automatically using "${fallback.id}".`,
        };
      }
    }

    return { modelId: candidate, switchedForVision: false };
  }

  public isContextOrTpmError(err: unknown): boolean {
    const anyErr = err as { status?: number; message?: string; code?: string };
    const msg = (anyErr?.message || '').toLowerCase();
    return (
      anyErr?.status === 413 ||
      msg.includes('reduce the length of the messages') ||
      msg.includes('context_length_exceeded') ||
      msg.includes('request too large') ||
      (anyErr?.status === 400 && msg.includes('messages'))
    );
  }

  public translateGroqError(err: unknown): Error {
    if (
      err instanceof ConfigurationError ||
      err instanceof ProviderError ||
      err instanceof RateLimitError ||
      err instanceof ContextLengthError
    ) {
      return err;
    }

    const anyErr = err as { status?: number; message?: string; code?: string; name?: string };
    const status = anyErr?.status;
    const msg = anyErr?.message || 'Groq API request failed.';

    if (anyErr?.name === 'AbortError') {
      return new ProviderError('Generation stopped by user.', 499, 'ABORTED');
    }

    if (status === 401) {
      return new ConfigurationError(
        'Groq API authentication failed. Please check that GROQ_API_KEY in server/.env is valid.'
      );
    }

    if (this.isContextOrTpmError(err)) {
      return new ContextLengthError(
        'The combined conversation or document payload exceeded the Groq model token limit for a single request. Try asking about a specific section or uploading fewer files at once.',
        { providerMessage: msg }
      );
    }

    if (status === 429) {
      return new RateLimitError(
        'Groq API rate limit reached. Please wait a few seconds before sending another request.'
      );
    }

    if (
      status === 404 ||
      msg.toLowerCase().includes('model_not_found') ||
      msg.toLowerCase().includes('decommissioned')
    ) {
      return new ProviderError(
        `The configured Groq model is unavailable or deprecated: ${msg}`,
        400,
        'MODEL_UNAVAILABLE'
      );
    }

    if (status === 408 || msg.toLowerCase().includes('timeout')) {
      return new ProviderError(
        'Groq API request timed out. Please try again or shorten the attached context.',
        504,
        'PROVIDER_TIMEOUT'
      );
    }

    return new ProviderError(msg, status && status >= 400 ? status : 502, 'GROQ_API_ERROR');
  }

  public async streamChatCompletion(params: {
    model: string;
    messages: GroqChatMessage[];
    temperature?: number;
    maxTokens?: number;
    signal?: AbortSignal;
    onToken: (token: string) => void;
  }): Promise<{
    content: string;
    tokenUsage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
  }> {
    const client = this.getClient();
    const budget = await this.getTokenBudget(params.model);
    const effectiveMaxTokens = Math.min(
      params.maxTokens ?? budget.maxCompletionTokens,
      budget.maxCompletionTokens
    );

    try {
      const { data: stream, response } = await client.chat.completions
        .create(
          {
            model: params.model,
            messages: params.messages as any,
            temperature: params.temperature ?? 0.6,
            max_tokens: effectiveMaxTokens,
            stream: true,
          },
          {
            signal: params.signal,
            timeout: env.REQUEST_TIMEOUT_MS,
          }
        )
        .withResponse();

      this.recordRateLimitHeaders(params.model, response.headers);

      let fullContent = '';
      let tokenUsage:
        | { promptTokens?: number; completionTokens?: number; totalTokens?: number }
        | undefined;

      for await (const chunk of stream) {
        if (params.signal?.aborted) break;
        const delta = chunk.choices?.[0]?.delta?.content ?? '';
        if (delta) {
          fullContent += delta;
          params.onToken(delta);
        }

        const usage = (chunk as any).x_groq?.usage ?? (chunk as any).usage;
        if (usage) {
          tokenUsage = {
            promptTokens: usage.prompt_tokens,
            completionTokens: usage.completion_tokens,
            totalTokens: usage.total_tokens,
          };
        }
      }

      return { content: fullContent, tokenUsage };
    } catch (err) {
      throw this.translateGroqError(err);
    }
  }

  public async completeText(params: {
    model?: string;
    messages: GroqChatMessage[];
    temperature?: number;
    maxTokens?: number;
  }): Promise<string> {
    const client = this.getClient();
    const { modelId } = await this.resolveModel(params.model ?? env.GROQ_FAST_MODEL, false);
    const budget = await this.getTokenBudget(modelId);
    const safeMaxTokens = Math.min(params.maxTokens ?? 512, budget.maxCompletionTokens);

    try {
      const { data: completion, response } = await client.chat.completions
        .create(
          {
            model: modelId,
            messages: params.messages as any,
            temperature: params.temperature ?? 0.3,
            max_tokens: safeMaxTokens,
            stream: false,
          },
          { timeout: 25000 }
        )
        .withResponse();

      this.recordRateLimitHeaders(modelId, response.headers);
      return completion.choices?.[0]?.message?.content?.trim() ?? '';
    } catch (err) {
      throw this.translateGroqError(err);
    }
  }
}

export const groqService = new GroqService();

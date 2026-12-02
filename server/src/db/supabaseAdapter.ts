import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { LocalJsonRepository } from './localStore.js';
import { DataRepository } from './repository.js';

/**
 * Supabase-ready REST/PostgREST repository adapter.
 *
 * Uses native fetch against Supabase PostgREST + Storage APIs when
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided, keeping the app
 * completely independent of @supabase/supabase-js until you decide to connect it.
 */
export class SupabaseRepository implements DataRepository {
  public readonly providerName = 'supabase' as const;
  private readonly baseUrl: string;
  private readonly serviceKey: string;
  private readonly fallback = new LocalJsonRepository();

  constructor(url = env.SUPABASE_URL, serviceKey = env.SUPABASE_SERVICE_ROLE_KEY) {
    this.baseUrl = url.replace(/\/$/, '');
    this.serviceKey = serviceKey;
  }

  private get headers(): Record<string, string> {
    return {
      apikey: this.serviceKey,
      Authorization: `Bearer ${this.serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    };
  }

  private async rest<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}/rest/v1/${path}`, {
      ...init,
      headers: { ...this.headers, ...(init?.headers ?? {}) },
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Supabase REST error (${res.status}): ${body}`);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  async listConversations(userId: string, search?: string) {
    try {
      const filter = search?.trim()
        ? `&title=ilike.*${encodeURIComponent(search.trim())}*`
        : '';
      const rows = await this.rest<any[]>(
        `conversations?user_id=eq.${encodeURIComponent(userId)}&is_archived=eq.false${filter}&order=updated_at.desc`
      );
      return rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        title: r.title,
        model: r.model,
        summary: r.summary ?? undefined,
        lastSummarizedMessageCount: r.last_summarized_message_count ?? 0,
        isArchived: Boolean(r.is_archived),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));
    } catch (err) {
      logger.warn('Supabase listConversations failed; falling back to local store', {
        error: err instanceof Error ? err.message : String(err),
      });
      return this.fallback.listConversations(userId, search);
    }
  }

  async getConversation(id: string) {
    try {
      const convs = await this.rest<any[]>(
        `conversations?id=eq.${encodeURIComponent(id)}&limit=1`
      );
      if (!convs.length) return null;
      const c = convs[0];
      const msgs = await this.rest<any[]>(
        `messages?conversation_id=eq.${encodeURIComponent(id)}&order=created_at.asc`
      );
      return {
        id: c.id,
        userId: c.user_id,
        title: c.title,
        model: c.model,
        summary: c.summary ?? undefined,
        lastSummarizedMessageCount: c.last_summarized_message_count ?? 0,
        isArchived: Boolean(c.is_archived),
        createdAt: c.created_at,
        updatedAt: c.updated_at,
        messages: msgs.map((m) => ({
          id: m.id,
          conversationId: m.conversation_id,
          role: m.role,
          content: m.content,
          model: m.model ?? undefined,
          feedback: m.feedback ?? null,
          tokenUsage: m.token_usage ?? undefined,
          attachments: m.metadata?.attachments ?? undefined,
          createdAt: m.created_at,
          updatedAt: m.updated_at,
        })),
      };
    } catch {
      return this.fallback.getConversation(id);
    }
  }

  async createConversation(input: Parameters<DataRepository['createConversation']>[0]) {
    try {
      const rows = await this.rest<any[]>('conversations', {
        method: 'POST',
        body: JSON.stringify({
          id: input.id,
          user_id: input.userId,
          title: input.title,
          model: input.model,
        }),
      });
      const r = rows[0];
      return {
        id: r.id,
        userId: r.user_id,
        title: r.title,
        model: r.model,
        summary: r.summary ?? undefined,
        lastSummarizedMessageCount: r.last_summarized_message_count ?? 0,
        isArchived: Boolean(r.is_archived),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    } catch {
      return this.fallback.createConversation(input);
    }
  }

  async updateConversation(
    id: string,
    patch: Parameters<DataRepository['updateConversation']>[1]
  ) {
    try {
      const body: Record<string, unknown> = {};
      if (patch.title !== undefined) body.title = patch.title;
      if (patch.model !== undefined) body.model = patch.model;
      if (patch.summary !== undefined) body.summary = patch.summary;
      if (patch.lastSummarizedMessageCount !== undefined) {
        body.last_summarized_message_count = patch.lastSummarizedMessageCount;
      }
      if (patch.isArchived !== undefined) body.is_archived = patch.isArchived;

      const rows = await this.rest<any[]>(
        `conversations?id=eq.${encodeURIComponent(id)}`,
        { method: 'PATCH', body: JSON.stringify(body) }
      );
      if (!rows.length) return null;
      const r = rows[0];
      return {
        id: r.id,
        userId: r.user_id,
        title: r.title,
        model: r.model,
        summary: r.summary ?? undefined,
        lastSummarizedMessageCount: r.last_summarized_message_count ?? 0,
        isArchived: Boolean(r.is_archived),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    } catch {
      return this.fallback.updateConversation(id, patch);
    }
  }

  async deleteConversation(id: string) {
    try {
      await this.rest(`conversations?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return true;
    } catch {
      return this.fallback.deleteConversation(id);
    }
  }

  async addMessage(input: Parameters<DataRepository['addMessage']>[0]) {
    try {
      const rows = await this.rest<any[]>('messages', {
        method: 'POST',
        body: JSON.stringify({
          id: input.id,
          conversation_id: input.conversationId,
          role: input.role,
          content: input.content,
          model: input.model,
          feedback: input.feedback ?? null,
          token_usage: input.tokenUsage ?? null,
          metadata: input.attachments ? { attachments: input.attachments } : {},
        }),
      });
      const m = rows[0];
      return {
        id: m.id,
        conversationId: m.conversation_id,
        role: m.role,
        content: m.content,
        model: m.model ?? undefined,
        feedback: m.feedback ?? null,
        tokenUsage: m.token_usage ?? undefined,
        attachments: m.metadata?.attachments ?? undefined,
        createdAt: m.created_at,
        updatedAt: m.updated_at,
      };
    } catch {
      return this.fallback.addMessage(input);
    }
  }

  async updateMessage(
    conversationId: string,
    messageId: string,
    patch: Parameters<DataRepository['updateMessage']>[2]
  ) {
    try {
      const rows = await this.rest<any[]>(
        `messages?id=eq.${encodeURIComponent(messageId)}&conversation_id=eq.${encodeURIComponent(conversationId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            ...(patch.content !== undefined ? { content: patch.content } : {}),
            ...(patch.feedback !== undefined ? { feedback: patch.feedback } : {}),
            ...(patch.tokenUsage !== undefined ? { token_usage: patch.tokenUsage } : {}),
            ...(patch.model !== undefined ? { model: patch.model } : {}),
          }),
        }
      );
      if (!rows.length) return null;
      const m = rows[0];
      return {
        id: m.id,
        conversationId: m.conversation_id,
        role: m.role,
        content: m.content,
        model: m.model ?? undefined,
        feedback: m.feedback ?? null,
        tokenUsage: m.token_usage ?? undefined,
        attachments: m.metadata?.attachments ?? undefined,
        createdAt: m.created_at,
        updatedAt: m.updated_at,
      };
    } catch {
      return this.fallback.updateMessage(conversationId, messageId, patch);
    }
  }

  async truncateMessagesAfter(
    conversationId: string,
    messageId: string,
    inclusive = false
  ) {
    return this.fallback.truncateMessagesAfter(conversationId, messageId, inclusive);
  }

  async listMemories(userId: string) {
    return this.fallback.listMemories(userId);
  }

  async addMemory(input: Parameters<DataRepository['addMemory']>[0]) {
    return this.fallback.addMemory(input);
  }

  async updateMemory(id: string, patch: Parameters<DataRepository['updateMemory']>[1]) {
    return this.fallback.updateMemory(id, patch);
  }

  async deleteMemory(id: string) {
    return this.fallback.deleteMemory(id);
  }

  async clearMemories(userId: string) {
    return this.fallback.clearMemories(userId);
  }

  async getPreferences(userId: string) {
    return this.fallback.getPreferences(userId);
  }

  async updatePreferences(
    userId: string,
    patch: Parameters<DataRepository['updatePreferences']>[1]
  ) {
    return this.fallback.updatePreferences(userId, patch);
  }
}

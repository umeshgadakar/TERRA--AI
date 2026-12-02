import fs from 'node:fs/promises';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import {
  ChatMessage,
  Conversation,
  ConversationWithMessages,
  UserMemory,
  UserPreferences,
} from '../types/chat.js';
import { DataRepository } from './repository.js';

interface StoreSchema {
  conversations: Record<string, Conversation>;
  messages: Record<string, ChatMessage[]>;
  memories: UserMemory[];
  preferences: Record<string, UserPreferences>;
}

const DEFAULT_STORE: StoreSchema = {
  conversations: {},
  messages: {},
  memories: [],
  preferences: {},
};

export class LocalJsonRepository implements DataRepository {
  public readonly providerName = 'local-json' as const;
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();
  private cache: StoreSchema | null = null;

  constructor(dataDir = env.dataDir) {
    this.filePath = path.join(dataDir, 'store.json');
  }

  private async ensureLoaded(): Promise<StoreSchema> {
    if (this.cache) return this.cache;

    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const raw = await fs.readFile(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreSchema>;
      this.cache = {
        conversations: parsed.conversations ?? {},
        messages: parsed.messages ?? {},
        memories: parsed.memories ?? [],
        preferences: parsed.preferences ?? {},
      };
    } catch {
      this.cache = structuredClone(DEFAULT_STORE);
      await this.persist();
    }
    return this.cache;
  }

  private async persist(): Promise<void> {
    const snapshot = this.cache;
    if (!snapshot) return;

    this.writeQueue = this.writeQueue.then(async () => {
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });
      const tmpPath = `${this.filePath}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(snapshot, null, 2), 'utf-8');
      await fs.rename(tmpPath, this.filePath);
    });

    await this.writeQueue;
  }

  async listConversations(userId: string, search?: string): Promise<Conversation[]> {
    const store = await this.ensureLoaded();
    const q = search?.trim().toLowerCase();

    return Object.values(store.conversations)
      .filter((c) => c.userId === userId && !c.isArchived)
      .filter((c) => {
        if (!q) return true;
        if (c.title.toLowerCase().includes(q)) return true;
        const msgs = store.messages[c.id] ?? [];
        return msgs.some((m) => m.content.toLowerCase().includes(q));
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async getConversation(id: string): Promise<ConversationWithMessages | null> {
    const store = await this.ensureLoaded();
    const conv = store.conversations[id];
    if (!conv) return null;
    const messages = [...(store.messages[id] ?? [])];
    return { ...conv, messages };
  }

  async createConversation(
    input: Pick<Conversation, 'userId' | 'title' | 'model'> & { id?: string }
  ): Promise<Conversation> {
    const store = await this.ensureLoaded();
    const now = new Date().toISOString();
    const conv: Conversation = {
      id: input.id ?? uuidv4(),
      userId: input.userId,
      title: input.title || 'New Chat',
      model: input.model || env.GROQ_MODEL,
      lastSummarizedMessageCount: 0,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    store.conversations[conv.id] = conv;
    store.messages[conv.id] = store.messages[conv.id] ?? [];
    await this.persist();
    return conv;
  }

  async updateConversation(
    id: string,
    patch: Partial<
      Pick<
        Conversation,
        'title' | 'model' | 'summary' | 'lastSummarizedMessageCount' | 'isArchived'
      >
    >
  ): Promise<Conversation | null> {
    const store = await this.ensureLoaded();
    const existing = store.conversations[id];
    if (!existing) return null;

    const updated: Conversation = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    store.conversations[id] = updated;
    await this.persist();
    return updated;
  }

  async deleteConversation(id: string): Promise<boolean> {
    const store = await this.ensureLoaded();
    if (!store.conversations[id]) return false;
    delete store.conversations[id];
    delete store.messages[id];
    await this.persist();
    return true;
  }

  async addMessage(
    input: Omit<ChatMessage, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<ChatMessage> {
    const store = await this.ensureLoaded();
    const now = new Date().toISOString();
    const msg: ChatMessage = {
      ...input,
      id: input.id ?? uuidv4(),
      feedback: input.feedback ?? null,
      createdAt: now,
      updatedAt: now,
    };

    const list = store.messages[input.conversationId] ?? [];
    list.push(msg);
    store.messages[input.conversationId] = list;

    if (store.conversations[input.conversationId]) {
      store.conversations[input.conversationId].updatedAt = now;
    }

    await this.persist();
    return msg;
  }

  async updateMessage(
    conversationId: string,
    messageId: string,
    patch: Partial<Pick<ChatMessage, 'content' | 'feedback' | 'tokenUsage' | 'model'>>
  ): Promise<ChatMessage | null> {
    const store = await this.ensureLoaded();
    const list = store.messages[conversationId];
    if (!list) return null;

    const idx = list.findIndex((m) => m.id === messageId);
    if (idx === -1) return null;

    const updated: ChatMessage = {
      ...list[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    list[idx] = updated;

    if (store.conversations[conversationId]) {
      store.conversations[conversationId].updatedAt = updated.updatedAt;
    }

    await this.persist();
    return updated;
  }

  async truncateMessagesAfter(
    conversationId: string,
    messageId: string,
    inclusive = false
  ): Promise<number> {
    const store = await this.ensureLoaded();
    const list = store.messages[conversationId];
    if (!list) return 0;

    const idx = list.findIndex((m) => m.id === messageId);
    if (idx === -1) return 0;

    const keepUntil = inclusive ? idx : idx + 1;
    const removed = list.length - keepUntil;
    store.messages[conversationId] = list.slice(0, keepUntil);
    await this.persist();
    return removed;
  }

  async listMemories(userId: string): Promise<UserMemory[]> {
    const store = await this.ensureLoaded();
    return store.memories
      .filter((m) => m.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async addMemory(
    input: Omit<UserMemory, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<UserMemory> {
    const store = await this.ensureLoaded();
    const normalized = input.content.trim().toLowerCase();
    const existing = store.memories.find(
      (m) => m.userId === input.userId && m.content.trim().toLowerCase() === normalized
    );
    if (existing) {
      existing.updatedAt = new Date().toISOString();
      existing.importance = Math.max(existing.importance, input.importance);
      await this.persist();
      return existing;
    }

    const now = new Date().toISOString();
    const memory: UserMemory = {
      ...input,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };
    store.memories.push(memory);
    await this.persist();
    return memory;
  }

  async updateMemory(
    id: string,
    patch: Partial<Pick<UserMemory, 'content' | 'category' | 'importance'>>
  ): Promise<UserMemory | null> {
    const store = await this.ensureLoaded();
    const mem = store.memories.find((m) => m.id === id);
    if (!mem) return null;
    Object.assign(mem, patch, { updatedAt: new Date().toISOString() });
    await this.persist();
    return mem;
  }

  async deleteMemory(id: string): Promise<boolean> {
    const store = await this.ensureLoaded();
    const before = store.memories.length;
    store.memories = store.memories.filter((m) => m.id !== id);
    if (store.memories.length === before) return false;
    await this.persist();
    return true;
  }

  async clearMemories(userId: string): Promise<void> {
    const store = await this.ensureLoaded();
    store.memories = store.memories.filter((m) => m.userId !== userId);
    await this.persist();
  }

  async getPreferences(userId: string): Promise<UserPreferences> {
    const store = await this.ensureLoaded();
    if (store.preferences[userId]) {
      return store.preferences[userId];
    }

    const defaults: UserPreferences = {
      userId,
      displayName: 'Guest User',
      theme: 'dark',
      defaultModel: env.GROQ_MODEL,
      responseStyle: 'balanced',
      memoryEnabled: true,
      customInstructions: '',
      updatedAt: new Date().toISOString(),
    };
    store.preferences[userId] = defaults;
    await this.persist();
    return defaults;
  }

  async updatePreferences(
    userId: string,
    patch: Partial<Omit<UserPreferences, 'userId' | 'updatedAt'>>
  ): Promise<UserPreferences> {
    const current = await this.getPreferences(userId);
    const store = await this.ensureLoaded();
    const updated: UserPreferences = {
      ...current,
      ...patch,
      userId,
      updatedAt: new Date().toISOString(),
    };
    store.preferences[userId] = updated;
    await this.persist();
    return updated;
  }
}

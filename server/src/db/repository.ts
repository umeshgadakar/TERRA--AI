import {
  ChatMessage,
  Conversation,
  ConversationWithMessages,
  UserMemory,
  UserPreferences,
} from '../types/chat.js';

export interface DataRepository {
  readonly providerName: 'local-json' | 'supabase';

  listConversations(userId: string, search?: string): Promise<Conversation[]>;
  getConversation(id: string): Promise<ConversationWithMessages | null>;
  createConversation(
    input: Pick<Conversation, 'userId' | 'title' | 'model'> & { id?: string }
  ): Promise<Conversation>;
  updateConversation(
    id: string,
    patch: Partial<
      Pick<
        Conversation,
        'title' | 'model' | 'summary' | 'lastSummarizedMessageCount' | 'isArchived'
      >
    >
  ): Promise<Conversation | null>;
  deleteConversation(id: string): Promise<boolean>;

  addMessage(
    input: Omit<ChatMessage, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<ChatMessage>;
  updateMessage(
    conversationId: string,
    messageId: string,
    patch: Partial<Pick<ChatMessage, 'content' | 'feedback' | 'tokenUsage' | 'model'>>
  ): Promise<ChatMessage | null>;
  truncateMessagesAfter(
    conversationId: string,
    messageId: string,
    inclusive?: boolean
  ): Promise<number>;

  listMemories(userId: string): Promise<UserMemory[]>;
  addMemory(
    input: Omit<UserMemory, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<UserMemory>;
  updateMemory(
    id: string,
    patch: Partial<Pick<UserMemory, 'content' | 'category' | 'importance'>>
  ): Promise<UserMemory | null>;
  deleteMemory(id: string): Promise<boolean>;
  clearMemories(userId: string): Promise<void>;

  getPreferences(userId: string): Promise<UserPreferences>;
  updatePreferences(
    userId: string,
    patch: Partial<Omit<UserPreferences, 'userId' | 'updatedAt'>>
  ): Promise<UserPreferences>;
}

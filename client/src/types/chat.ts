export type MessageRole = 'system' | 'user' | 'assistant';

export type AttachmentKind =
  | 'pdf'
  | 'docx'
  | 'doc'
  | 'txt'
  | 'csv'
  | 'xlsx'
  | 'xls'
  | 'image';

export interface AttachmentItem {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  kind: AttachmentKind;
  imageDataUrl?: string;
  extractedPreview?: string;
  extractedCharCount?: number;
  truncated?: boolean;
  metadata?: {
    pageCount?: number;
    sheetNames?: string[];
    rowCount?: number;
    columnCount?: number;
    warnings?: string[];
  };
}

export interface PendingAttachment {
  localId: string;
  file: File;
  fileName: string;
  fileSize: number;
  kind: AttachmentKind;
  previewUrl?: string;
  status: 'uploading' | 'ready' | 'error';
  progress: number;
  errorMessage?: string;
  uploaded?: AttachmentItem;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  model?: string;
  attachments?: AttachmentItem[];
  feedback?: 'up' | 'down' | null;
  tokenUsage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  model: string;
  summary?: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationWithMessages extends Conversation {
  messages: ChatMessage[];
}

export interface GroqModelInfo {
  id: string;
  name: string;
  ownedBy: string;
  contextWindow?: number;
  supportsVision: boolean;
  tier: 'production' | 'preview' | 'custom';
  isDefault?: boolean;
  isDefaultVision?: boolean;
}

export type MemoryCategory = 'preference' | 'fact' | 'project' | 'summary';

export interface UserMemory {
  id: string;
  userId: string;
  sourceConversationId?: string;
  category: MemoryCategory;
  content: string;
  importance: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  userId: string;
  displayName: string;
  theme: 'light' | 'dark' | 'system';
  defaultModel: string;
  responseStyle: 'concise' | 'balanced' | 'detailed';
  memoryEnabled: boolean;
  customInstructions: string;
  updatedAt: string;
}

export interface HealthStatus {
  status: string;
  groqConfigured: boolean;
  defaultModel: string;
  visionModel: string;
  storageProvider: 'local-json' | 'supabase';
  supabaseReady: boolean;
}

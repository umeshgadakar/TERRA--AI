import { API_BASE_URL } from '../config/constants';
import {
  AttachmentItem,
  ChatMessage,
  Conversation,
  ConversationWithMessages,
  GroqModelInfo,
  HealthStatus,
  MemoryCategory,
  UserMemory,
  UserPreferences,
} from '../types/chat';
import { getActiveUserId } from './supabaseClient';

export type ChatStreamEvent =
  | {
      type: 'meta';
      conversation: Conversation;
      userMessage: ChatMessage;
      model: string;
      switchedForVision?: boolean;
      notice?: string;
    }
  | { type: 'token'; content: string }
  | {
      type: 'done';
      assistantMessage: ChatMessage;
      conversation: Conversation;
    }
  | { type: 'error'; code: string; message: string };

function baseHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    'x-user-id': getActiveUserId(),
    ...extra,
  };
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...baseHeaders(),
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error?.message) message = data.error.message;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export async function fetchHealth(): Promise<HealthStatus> {
  return requestJson<HealthStatus>('/health');
}

export async function fetchModels(refresh = false): Promise<{
  models: GroqModelInfo[];
  source: string;
  defaultModel: string;
  defaultVisionModel: string;
  groqConfigured: boolean;
}> {
  return requestJson(`/models${refresh ? '?refresh=true' : ''}`);
}

export async function fetchConversations(search?: string): Promise<Conversation[]> {
  const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
  const data = await requestJson<{ conversations: Conversation[] }>(`/conversations${qs}`);
  return data.conversations;
}

export async function fetchConversation(id: string): Promise<ConversationWithMessages> {
  const data = await requestJson<{ conversation: ConversationWithMessages }>(
    `/conversations/${encodeURIComponent(id)}`
  );
  return data.conversation;
}

export async function renameConversation(
  id: string,
  title: string
): Promise<Conversation> {
  const data = await requestJson<{ conversation: Conversation }>(
    `/conversations/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }
  );
  return data.conversation;
}

export async function deleteConversation(id: string): Promise<void> {
  await requestJson(`/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function submitMessageFeedback(
  conversationId: string,
  messageId: string,
  feedback: 'up' | 'down' | null
): Promise<ChatMessage> {
  const data = await requestJson<{ message: ChatMessage }>(
    `/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/feedback`,
    {
      method: 'PATCH',
      body: JSON.stringify({ feedback }),
    }
  );
  return data.message;
}

export function getExportUrl(conversationId: string, format: 'markdown' | 'json'): string {
  return `${API_BASE_URL}/conversations/${encodeURIComponent(conversationId)}/export?format=${format}`;
}

export function uploadFilesWithProgress(
  files: File[],
  onProgress: (percent: number) => void
): Promise<AttachmentItem[]> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file);
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}/uploads/extract`);
    xhr.setRequestHeader('x-user-id', getActiveUserId());

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const pct = Math.min(95, Math.round((event.loaded / event.total) * 95));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve(parsed.attachments ?? []);
        } else {
          reject(new Error(parsed?.error?.message || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error('Failed to parse upload response.'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading files.'));
    xhr.send(formData);
  });
}

async function consumeSseResponse(
  res: Response,
  onEvent: (event: ChatStreamEvent) => void
): Promise<void> {
  if (!res.ok) {
    let message = `Chat request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error?.message) message = data.error.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response body unavailable.');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      const lines = part.split('\n');
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const payload = line.slice(6).trim();
          if (!payload) continue;
          try {
            const event = JSON.parse(payload) as ChatStreamEvent;
            onEvent(event);
          } catch {
            // ignore malformed chunk
          }
        }
      }
    }
  }
}

export async function streamChatTurn(params: {
  conversationId?: string;
  message: string;
  model?: string;
  attachmentIds?: string[];
  signal?: AbortSignal;
  onEvent: (event: ChatStreamEvent) => void;
}): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...baseHeaders(),
    },
    body: JSON.stringify({
      conversationId: params.conversationId,
      message: params.message,
      model: params.model,
      attachmentIds: params.attachmentIds,
    }),
    signal: params.signal,
  });

  await consumeSseResponse(res, params.onEvent);
}

export async function streamRegenerate(params: {
  conversationId: string;
  model?: string;
  signal?: AbortSignal;
  onEvent: (event: ChatStreamEvent) => void;
}): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/chat/regenerate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...baseHeaders(),
    },
    body: JSON.stringify({
      conversationId: params.conversationId,
      model: params.model,
    }),
    signal: params.signal,
  });

  await consumeSseResponse(res, params.onEvent);
}

export async function streamEditMessage(params: {
  conversationId: string;
  messageId: string;
  content: string;
  model?: string;
  signal?: AbortSignal;
  onEvent: (event: ChatStreamEvent) => void;
}): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/chat/edit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...baseHeaders(),
    },
    body: JSON.stringify({
      conversationId: params.conversationId,
      messageId: params.messageId,
      content: params.content,
      model: params.model,
    }),
    signal: params.signal,
  });

  await consumeSseResponse(res, params.onEvent);
}

export async function fetchMemories(): Promise<UserMemory[]> {
  const data = await requestJson<{ memories: UserMemory[] }>('/memories');
  return data.memories;
}

export async function addMemory(input: {
  content: string;
  category: MemoryCategory;
  importance?: number;
}): Promise<UserMemory> {
  const data = await requestJson<{ memory: UserMemory }>('/memories', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.memory;
}

export async function removeMemory(id: string): Promise<void> {
  await requestJson(`/memories/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function clearMemories(): Promise<void> {
  await requestJson('/memories', { method: 'DELETE' });
}

export async function fetchPreferences(): Promise<UserPreferences> {
  const data = await requestJson<{ preferences: UserPreferences }>('/preferences');
  return data.preferences;
}

export async function savePreferences(
  patch: Partial<Omit<UserPreferences, 'userId' | 'updatedAt'>>
): Promise<UserPreferences> {
  const data = await requestJson<{ preferences: UserPreferences }>('/preferences', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return data.preferences;
}

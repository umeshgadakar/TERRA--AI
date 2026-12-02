import { env } from '../config/env.js';
import { getRepository } from '../db/index.js';
import { ChatMessage, Conversation, MemoryCategory, UserMemory } from '../types/chat.js';
import { logger } from '../utils/logger.js';
import { estimateTextTokens } from '../utils/tokenEstimator.js';
import { groqService } from './groqService.js';

const SHORT_TERM_KEEP_COUNT = 8;
const SUMMARIZE_THRESHOLD = 10;

export class MemoryService {
  /**
   * Builds the short-term message window + rolling summary so long chats stay
   * within token budgets without losing earlier context.
   */
  public async prepareConversationContext(
    conversation: Conversation,
    allMessages: ChatMessage[],
    keepRecentCount = SHORT_TERM_KEEP_COUNT
  ): Promise<{ summary?: string; recentMessages: ChatMessage[] }> {
    const nonSystem = allMessages.filter((m) => m.role !== 'system');

    if (nonSystem.length <= keepRecentCount) {
      return { summary: conversation.summary, recentMessages: nonSystem };
    }

    const splitIndex = nonSystem.length - keepRecentCount;
    const olderMessages = nonSystem.slice(0, splitIndex);
    const recentMessages = nonSystem.slice(splitIndex);

    let summary = conversation.summary;

    const unsummarizedCount =
      olderMessages.length - (conversation.lastSummarizedMessageCount ?? 0);

    if (nonSystem.length >= SUMMARIZE_THRESHOLD && unsummarizedCount >= 3) {
      summary = await this.summarizeMessages(conversation, olderMessages, summary);
    }

    return { summary, recentMessages };
  }

  /**
   * Produces an extractive fallback summary when LLM summarization is unavailable,
   * ensuring earlier turns and attached file names are never silently lost.
   */
  private buildExtractiveFallbackSummary(
    olderMessages: ChatMessage[],
    existingSummary?: string
  ): string {
    const lines = olderMessages.slice(-8).map((m) => {
      const files = m.attachments?.map((a) => a.fileName).join(', ');
      const fileNote = files ? ` [Files: ${files}]` : '';
      return `- ${m.role === 'user' ? 'User' : 'Terra AI'}${fileNote}: ${m.content
        .replace(/\s+/g, ' ')
        .slice(0, 140)}`;
    });

    const combined = [existingSummary, ...lines].filter(Boolean).join('\n');
    return combined.slice(-1600);
  }

  private async summarizeMessages(
    conversation: Conversation,
    olderMessages: ChatMessage[],
    existingSummary?: string
  ): Promise<string | undefined> {
    const repo = getRepository();

    // Cap transcript cleanly so the summarization call itself never exceeds ~2,500 tokens
    const transcriptLines: string[] = [];
    let runningTokens = existingSummary ? estimateTextTokens(existingSummary) : 0;
    const MAX_TRANSCRIPT_TOKENS = 2400;

    for (let i = olderMessages.length - 1; i >= 0; i--) {
      const m = olderMessages[i];
      const attachmentNames = m.attachments?.map((a) => a.fileName).join(', ');
      const attachTag = attachmentNames ? ` [Attachments: ${attachmentNames}]` : '';
      const line = `${m.role.toUpperCase()}${attachTag}: ${m.content.slice(0, 500)}`;
      const lineTokens = estimateTextTokens(line);
      if (runningTokens + lineTokens > MAX_TRANSCRIPT_TOKENS && transcriptLines.length > 0) {
        break;
      }
      transcriptLines.unshift(line);
      runningTokens += lineTokens;
    }

    if (!env.isGroqConfigured) {
      const fallback = this.buildExtractiveFallbackSummary(olderMessages, existingSummary);
      await repo.updateConversation(conversation.id, {
        summary: fallback,
        lastSummarizedMessageCount: olderMessages.length,
      });
      return fallback;
    }

    try {
      const prompt = [
        existingSummary ? `Previous summary:\n${existingSummary}\n` : '',
        'Newer turns to fold into the running summary:',
        transcriptLines.join('\n'),
      ]
        .filter(Boolean)
        .join('\n\n');

      const summary = await groqService.completeText({
        model: env.GROQ_FAST_MODEL,
        temperature: 0.2,
        maxTokens: 900,
        messages: [
          {
            role: 'system',
            content:
              'Summarize the conversation accurately and concisely in 4-7 bullet points (under 220 words). Preserve key facts, user goals, technical decisions, uploaded file names, and unresolved questions.',
          },
          { role: 'user', content: prompt },
        ],
      });

      const finalSummary =
        summary || this.buildExtractiveFallbackSummary(olderMessages, existingSummary);
      await repo.updateConversation(conversation.id, {
        summary: finalSummary,
        lastSummarizedMessageCount: olderMessages.length,
      });
      return finalSummary;
    } catch (err) {
      logger.warn('Rolling conversation summarization fell back to extractive summary', {
        error: err instanceof Error ? err.message : String(err),
      });
      const fallback = this.buildExtractiveFallbackSummary(olderMessages, existingSummary);
      await repo.updateConversation(conversation.id, {
        summary: fallback,
        lastSummarizedMessageCount: olderMessages.length,
      });
      return fallback;
    }

    return existingSummary;
  }

  public async getLongTermMemoryPrompt(userId: string): Promise<string> {
    const repo = getRepository();
    const prefs = await repo.getPreferences(userId);
    if (!prefs.memoryEnabled) return '';

    const memories = await repo.listMemories(userId);
    if (memories.length === 0) return '';

    const top = [...memories]
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 12);

    const lines = top.map((m) => `- [${m.category}] ${m.content}`);
    return `Long-term user memory (use naturally when relevant; do not invent details):\n${lines.join('\n')}`;
  }

  /**
   * Detects explicit or high-signal user facts/preferences from a user message
   * and stores them in long-term memory when memory is enabled.
   */
  public async extractAndStoreMemories(
    userId: string,
    conversationId: string,
    userText: string
  ): Promise<UserMemory[]> {
    const repo = getRepository();
    const prefs = await repo.getPreferences(userId);
    if (!prefs.memoryEnabled) return [];

    const trimmed = userText.trim();
    if (trimmed.length < 10) return [];

    const candidates: Array<{ category: MemoryCategory; content: string; importance: number }> = [];

    const rememberMatch = trimmed.match(
      /(?:please\s+)?remember\s+(?:that\s+)?(.{6,200})/i
    );
    if (rememberMatch?.[1]) {
      candidates.push({
        category: 'fact',
        content: rememberMatch[1].replace(/[.?!]+$/, '').trim(),
        importance: 5,
      });
    }

    const nameMatch = trimmed.match(
      /(?:my name is|call me|i am)\s+([A-Z][a-zA-Z]{1,30}(?:\s+[A-Z][a-zA-Z]{1,30})?)/
    );
    if (nameMatch?.[1]) {
      candidates.push({
        category: 'fact',
        content: `User's name is ${nameMatch[1].trim()}`,
        importance: 4,
      });
    }

    const prefMatch = trimmed.match(
      /(?:i prefer|always\s+(?:use|respond|explain|write)|from now on)\s+(.{6,180})/i
    );
    if (prefMatch?.[1]) {
      candidates.push({
        category: 'preference',
        content: prefMatch[0].replace(/[.?!]+$/, '').trim(),
        importance: 4,
      });
    }

    const saved: UserMemory[] = [];
    for (const c of candidates.slice(0, 3)) {
      const mem = await repo.addMemory({
        userId,
        sourceConversationId: conversationId,
        category: c.category,
        content: c.content,
        importance: c.importance,
      });
      saved.push(mem);
    }

    return saved;
  }
}

export const memoryService = new MemoryService();

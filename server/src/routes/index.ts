import { Router } from 'express';
import { env } from '../config/env.js';
import {
  editChatMessage,
  regenerateChat,
  streamChat,
} from '../controllers/chatController.js';
import {
  createConversation,
  deleteConversation,
  exportConversation,
  getConversation,
  listConversations,
  setMessageFeedback,
  updateConversation,
} from '../controllers/conversationController.js';
import { getHealth } from '../controllers/healthController.js';
import {
  clearAllMemories,
  createMemory,
  deleteMemory,
  getPreferences,
  listMemories,
  updateMemory,
  updatePreferences,
} from '../controllers/memoryController.js';
import { getModels } from '../controllers/modelsController.js';
import { uploadAndExtractFiles } from '../controllers/uploadController.js';
import { chatRateLimiter } from '../middleware/rateLimiter.js';
import { uploadMiddleware } from '../middleware/upload.js';

export const apiRouter = Router();

apiRouter.get('/health', getHealth);
apiRouter.get('/models', getModels);

// File upload & extraction
apiRouter.post(
  '/uploads/extract',
  uploadMiddleware.array('files', env.MAX_FILES_PER_MESSAGE),
  uploadAndExtractFiles
);

// Streaming AI chat
apiRouter.post('/chat/stream', chatRateLimiter, streamChat);
apiRouter.post('/chat/regenerate', chatRateLimiter, regenerateChat);
apiRouter.post('/chat/edit', chatRateLimiter, editChatMessage);

// Conversations
apiRouter.get('/conversations', listConversations);
apiRouter.post('/conversations', createConversation);
apiRouter.get('/conversations/:id', getConversation);
apiRouter.patch('/conversations/:id', updateConversation);
apiRouter.delete('/conversations/:id', deleteConversation);
apiRouter.get('/conversations/:id/export', exportConversation);
apiRouter.patch('/conversations/:id/messages/:messageId/feedback', setMessageFeedback);

// Long-term memory & preferences
apiRouter.get('/memories', listMemories);
apiRouter.post('/memories', createMemory);
apiRouter.patch('/memories/:id', updateMemory);
apiRouter.delete('/memories/:id', deleteMemory);
apiRouter.delete('/memories', clearAllMemories);

apiRouter.get('/preferences', getPreferences);
apiRouter.patch('/preferences', updatePreferences);

import { ConversationSession, Message, UploadedFile } from './types';
import { nanoid } from 'nanoid';

// In-memory store for sessions (in production, use a database)
const sessions = new Map<string, ConversationSession>();

export function createSession(): ConversationSession {
  const sessionId = nanoid();
  const session: ConversationSession = {
    id: sessionId,
    messages: [],
    uploadedFiles: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  
  sessions.set(sessionId, session);
  console.log('[Session] Created new session:', sessionId);
  return session;
}

export function getSession(sessionId: string): ConversationSession | undefined {
  const session = sessions.get(sessionId);
  if (session) {
    console.log('[Session] Retrieved session:', sessionId, 'Messages:', session.messages.length);
  } else {
    console.log('[Session] Session not found:', sessionId);
  }
  return session;
}

export function updateSession(sessionId: string, updates: Partial<ConversationSession>): void {
  const session = sessions.get(sessionId);
  if (session) {
    Object.assign(session, updates, { updatedAt: new Date() });
    sessions.set(sessionId, session);
    console.log('[Session] Updated session:', sessionId);
  } else {
    console.log('[Session] Cannot update - session not found:', sessionId);
  }
}

export function addMessageToSession(sessionId: string, message: Message): void {
  const session = sessions.get(sessionId);
  if (session) {
    session.messages.push(message);
    session.updatedAt = new Date();
    sessions.set(sessionId, session);
    console.log('[Session] Added message to session:', sessionId, 'Role:', message.role);
  } else {
    console.log('[Session] Cannot add message - session not found:', sessionId);
  }
}

export function addFileToSession(sessionId: string, file: UploadedFile): void {
  const session = sessions.get(sessionId);
  if (session) {
    session.uploadedFiles.push(file);
    session.updatedAt = new Date();
    sessions.set(sessionId, session);
    console.log('[Session] Added file to session:', sessionId, 'File:', file.fileName);
  } else {
    console.log('[Session] Cannot add file - session not found:', sessionId);
  }
}

export function setConversationId(sessionId: string, conversationId: string): void {
  const session = sessions.get(sessionId);
  if (session) {
    session.conversationId = conversationId;
    session.updatedAt = new Date();
    sessions.set(sessionId, session);
    console.log('[Session] Set conversation ID for session:', sessionId, 'Conversation:', conversationId);
  }
}

// Clean up old sessions (optional, run periodically)
export function cleanupOldSessions(maxAgeMs: number = 24 * 60 * 60 * 1000): void {
  const now = Date.now();
  let cleaned = 0;
  
  for (const [sessionId, session] of sessions.entries()) {
    if (now - session.updatedAt.getTime() > maxAgeMs) {
      sessions.delete(sessionId);
      cleaned++;
    }
  }
  
  if (cleaned > 0) {
    console.log('[Session] Cleaned up', cleaned, 'old sessions');
  }
}


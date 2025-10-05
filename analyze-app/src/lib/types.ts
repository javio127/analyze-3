import { z } from 'zod';

// Zod schemas for validation
export const UploadFileSchema = z.object({
  fileName: z.string().min(1, 'File name is required'),
  fileType: z.string().refine(
    (type) => type === 'application/pdf',
    'Only PDF files are allowed'
  ),
  fileSize: z.number().max(10 * 1024 * 1024, 'File size must be less than 10MB'),
});

export const ChatMessageSchema = z.object({
  message: z.string().min(1, 'Message cannot be empty').max(10000, 'Message too long'),
  conversationId: z.string().nullable().optional(),
  vectorStoreFileIds: z.array(z.string()).optional(),
});

// TypeScript types
export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  citations?: FileCitation[];
}

export interface FileCitation {
  file_id: string;
  filename: string;
  index: number;
}

export interface UploadedFile {
  fileId: string;
  vectorStoreFileId: string;
  fileName: string;
  uploadedAt: Date;
  status: 'processing' | 'completed' | 'failed';
}

export interface ConversationSession {
  id: string;
  conversationId?: string;
  messages: Message[];
  uploadedFiles: UploadedFile[];
  createdAt: Date;
  updatedAt: Date;
}

// Type inference from Zod schemas
export type UploadFileInput = z.infer<typeof UploadFileSchema>;
export type ChatMessageInput = z.infer<typeof ChatMessageSchema>;


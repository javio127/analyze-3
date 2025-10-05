'use client';

import { useState, useEffect, useRef } from 'react';
import { Message } from '@/lib/types';
import { ChatMessage } from './chat-message';
import { ChatInput } from './chat-input';
import { FileUpload } from './file-upload';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Loader2 } from 'lucide-react';
import { nanoid } from 'nanoid';

export function ChatInterface() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState<string>('');
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ id: string; fileName: string; fileId: string; vectorStoreFileId: string; uploadedAt: Date }>>([]);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize session on mount
  useEffect(() => {
    const initSession = async () => {
      console.log('[ChatInterface] Initializing session...');
      
      try {
        const response = await fetch('/api/session', {
          method: 'POST',
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to create session');
        }

        console.log('[ChatInterface] Session created:', data.sessionId);
        setSessionId(data.sessionId);
        
      } catch (error) {
        console.error('[ChatInterface] Failed to create session:', error);
      }
    };

    initSession();
  }, []);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingMessage]);

  const handleFileUploaded = (file: { id: string; fileName: string; fileId: string; vectorStoreFileId: string; uploadedAt: Date }) => {
    console.log('[ChatInterface] File uploaded:', file);
    setUploadedFiles(prev => [...prev, file]);
  };

  const handleSendMessage = async (messageText: string) => {
    if (!sessionId) {
      console.log('[ChatInterface] Cannot send message: No session');
      return;
    }

    console.log('[ChatInterface] Sending message:', messageText);

    // Add user message
    const userMessage: Message = {
      id: nanoid(),
      role: 'user',
      content: messageText,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setLoading(true);
    setStreamingMessage('');

    try {
      const payload: Record<string, unknown> = {
        message: messageText,
        sessionId,
      };

      if (conversationId) {
        payload.conversationId = conversationId;
      }
      if (uploadedFiles.length > 0) {
        payload.vectorStoreFileIds = uploadedFiles.map(f => f.vectorStoreFileId);
      }

      let response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        // If session invalid, recreate session once and retry
        if (errorData.error && typeof errorData.error === 'string' && errorData.error.toLowerCase().includes('invalid session')) {
          console.log('[ChatInterface] Session invalid. Recreating session and retrying...');
          const newSessionRes = await fetch('/api/session', { method: 'POST' });
          const newSessionData = await newSessionRes.json();
          if (newSessionRes.ok && newSessionData.sessionId) {
            setSessionId(newSessionData.sessionId);
            payload.sessionId = newSessionData.sessionId;
            response = await fetch('/api/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
          }
        }
        if (!response.ok) {
          const retryErr = await response.json().catch(() => ({}));
          throw new Error(retryErr.error || errorData.error || 'Failed to send message');
        }
      }

      // Handle streaming response
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No reader available');
      }

      let streamedText = '';
      let citations: Array<{ type: string; index: number; file_id: string; filename: string }> = [];
      let newConversationId = conversationId;

      console.log('[ChatInterface] Starting to read stream...');

      while (true) {
        const { done, value } = await reader.read();
        
        if (done) {
          console.log('[ChatInterface] Stream completed');
          break;
        }

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.slice(6));
            console.log('[ChatInterface] Stream event:', data.type);

            if (data.type === 'conversation_id') {
              newConversationId = data.conversationId;
              setConversationId(newConversationId);
              console.log('[ChatInterface] Conversation ID set:', newConversationId);
            }

            if (data.type === 'text_delta') {
              streamedText += data.delta;
              setStreamingMessage(streamedText);
            }

            if (data.type === 'completed') {
              citations = data.citations || [];
              console.log('[ChatInterface] Response completed with', citations.length, 'citations');
            }

            if (data.type === 'error') {
              console.error('[ChatInterface] Stream error:', data.error);
              throw new Error(data.error);
            }
          }
        }
      }

      // Add assistant message
      const assistantMessage: Message = {
        id: nanoid(),
        role: 'assistant',
        content: streamedText,
        timestamp: new Date(),
        citations: citations.length > 0 ? citations : undefined,
      };

      setMessages(prev => [...prev, assistantMessage]);
      setStreamingMessage('');

    } catch (error) {
      console.error('[ChatInterface] Error sending message:', error);
      
      // Add error message
      const errorMessage: Message = {
        id: nanoid(),
        role: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Failed to send message'}`,
        timestamp: new Date(),
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto max-w-6xl p-4 h-screen flex flex-col gap-4">
      {/* Header */}
      <div className="text-center py-4">
        <h1 className="text-3xl font-bold tracking-tight">PDF Analysis Chat</h1>
        <p className="text-muted-foreground mt-2">
          Upload PDFs and ask questions about their content
        </p>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 min-h-0">
        {/* File Upload Sidebar */}
        <div className="md:col-span-1">
          <FileUpload 
            sessionId={sessionId} 
            onFileUploaded={handleFileUploaded} 
          />
        </div>

        {/* Chat Area */}
        <div className="md:col-span-2 flex flex-col h-full">
          <Card className="flex-1 flex flex-col min-h-0">
            {/* Messages */}
            <ScrollArea className="flex-1 p-4">
              <div ref={scrollAreaRef} className="space-y-4">
                {messages.length === 0 && !streamingMessage && (
                  <div className="text-center text-muted-foreground py-12">
                    <p>Upload a PDF and start asking questions!</p>
                  </div>
                )}

                {messages.map((message) => (
                  <ChatMessage key={message.id} message={message} />
                ))}

                {streamingMessage && (
                  <ChatMessage
                    message={{
                      id: 'streaming',
                      role: 'assistant',
                      content: streamingMessage,
                      timestamp: new Date(),
                    }}
                  />
                )}

                {loading && !streamingMessage && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">Thinking...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            <Separator />

            {/* Input */}
            <div className="p-4">
              <ChatInput
                onSendMessage={handleSendMessage}
                disabled={!sessionId || uploadedFiles.length === 0}
                loading={loading}
              />
              {uploadedFiles.length === 0 && (
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  Upload a PDF to start chatting
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}


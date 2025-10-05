import { NextRequest } from 'next/server';
import { openai, getModel, getVectorStoreId } from '@/lib/openai';
import { getSession, addMessageToSession, setConversationId } from '@/lib/session-store';
import { ChatMessageSchema } from '@/lib/types';
import { nanoid } from 'nanoid';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  console.log('[API /chat] Received chat request');
  
  try {
    const body = await request.json();
    
    // Validate input
    const validation = ChatMessageSchema.safeParse(body);
    if (!validation.success) {
      console.log('[API /chat] Validation error:', validation.error);
      return new Response(
        JSON.stringify({ error: 'Invalid request', details: validation.error.issues }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { message, conversationId, vectorStoreFileIds } = validation.data;
    const sessionId = body.sessionId;

    if (!sessionId) {
      console.log('[API /chat] Error: No session ID provided');
      return new Response(
        JSON.stringify({ error: 'No session ID provided' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Get session
    const session = getSession(sessionId);
    if (!session) {
      console.log('[API /chat] Error: Invalid session ID:', sessionId);
      return new Response(
        JSON.stringify({ error: 'Invalid session ID' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    console.log('[API /chat] Processing message for session:', sessionId);
    console.log('[API /chat] Message:', message);
    console.log('[API /chat] Conversation ID:', conversationId || 'none');
    console.log('[API /chat] Vector Store File IDs:', vectorStoreFileIds || 'none');

    // Add user message to session
    const userMessage = {
      id: nanoid(),
      role: 'user' as const,
      content: message,
      timestamp: new Date(),
    };
    addMessageToSession(sessionId, userMessage);

    // Prepare tools (file search if files are uploaded or provided by client)
    const tools: Array<{ type: 'file_search'; vector_store_ids: string[] }> = [];
    const hasFiles = session.uploadedFiles.length > 0;
    const hasClientFiles = Array.isArray(vectorStoreFileIds) && vectorStoreFileIds.length > 0;

    if (hasFiles || hasClientFiles) {
      tools.push({
        type: 'file_search' as const,
        vector_store_ids: [getVectorStoreId()],
      });
      console.log('[API /chat] File search enabled with vector store');
    }

    // Build conversation history
    const conversationHistory = session.messages.map(msg => ({
      role: msg.role,
      content: msg.content,
    }));

    console.log('[API /chat] Conversation history length:', conversationHistory.length);
    console.log('[API /chat] Creating streaming response...');

    // Create streaming response
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Create response with OpenAI
          const responseStream = await openai.responses.create({
            model: getModel(),
            input: conversationHistory,
            tools: tools.length > 0 ? tools : undefined,
            conversation: conversationId || undefined,
            previous_response_id: undefined,
            stream: true,
            store: true,
          });

          let fullText = '';
          let newConversationId = conversationId;
          const citations: Array<{ type: string; index: number; file_id: string; filename: string }> = [];

          console.log('[API /chat] Stream started, processing events...');

          // Process streaming events
          for await (const event of responseStream) {
            // Log event type
            console.log('[API /chat] Event type:', event.type);

            // Handle conversation creation
            if (event.type === 'response.created') {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const createdEvent = event as any;
              if (createdEvent.conversation_id && !newConversationId && typeof createdEvent.conversation_id === 'string') {
                const convId: string = createdEvent.conversation_id;
                newConversationId = convId;
                setConversationId(sessionId, convId);
                console.log('[API /chat] Conversation created:', convId);
                
                // Send conversation ID to client
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ 
                    type: 'conversation_id', 
                    conversationId: convId 
                  })}\n\n`)
                );
              }
            }

            // Handle text deltas
            if (event.type === 'response.output_text.delta') {
              const delta = event.delta;
              fullText += delta;
              
              // Send delta to client
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ 
                  type: 'text_delta', 
                  delta 
                })}\n\n`)
              );
            }

            // Handle annotations/citations
            if (event.type === 'response.output_text.done') {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const doneEvent = event as any;
              if (doneEvent.annotations && doneEvent.annotations.length > 0) {
                console.log('[API /chat] Citations found:', doneEvent.annotations.length);
                citations.push(...doneEvent.annotations);
              }
            }

            // Handle file search events
            if (event.type === 'response.file_search_call.completed') {
              console.log('[API /chat] File search completed');
            }

            // Handle completion
            if (event.type === 'response.completed') {
              console.log('[API /chat] Response completed');
              console.log('[API /chat] Full text length:', fullText.length);
              
              // Add assistant message to session
              const assistantMessage = {
                id: nanoid(),
                role: 'assistant' as const,
                content: fullText,
                timestamp: new Date(),
                citations: citations.length > 0 ? citations : undefined,
              };
              addMessageToSession(sessionId, assistantMessage);

              // Send completion event
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ 
                  type: 'completed',
                  citations: citations.length > 0 ? citations : undefined,
                })}\n\n`)
              );
            }

            // Handle errors
            if (event.type === 'response.failed') {
              console.error('[API /chat] Response failed:', event);
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ 
                  type: 'error',
                  error: 'Response generation failed'
                })}\n\n`)
              );
            }
          }

          console.log('[API /chat] Stream processing completed');
          controller.close();
          
        } catch (error) {
          console.error('[API /chat] Stream error:', error);
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ 
              type: 'error',
              error: error instanceof Error ? error.message : 'Unknown error'
            })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error) {
    console.error('[API /chat] Error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Failed to process chat request',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}


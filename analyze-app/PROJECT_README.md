# PDF Analysis Chat Application

A Next.js web application that allows users to upload PDF documents and ask questions about them using OpenAI's Responses API with vector store integration, conversation state management, and real-time streaming responses.

## Features

✅ **PDF Upload** - Upload PDF documents securely (up to 10MB)
✅ **Vector Store Integration** - Documents are automatically indexed in OpenAI's vector store
✅ **File Search** - Ask questions and get contextual answers from your PDFs
✅ **Conversation State** - Maintains conversation history across multiple messages
✅ **Streaming Responses** - Real-time streaming of AI responses
✅ **Citations** - See which PDF documents were used to answer your questions
✅ **Session Management** - Per-session conversation history
✅ **Type Safety** - Full TypeScript support with Zod validation
✅ **Modern UI** - Clean, responsive interface using shadcn/ui components

## Technology Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **UI Components**: shadcn/ui
- **Styling**: Tailwind CSS
- **AI**: OpenAI Responses API
- **Validation**: Zod
- **Utilities**: nanoid, ai

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── chat/route.ts       # Streaming chat API endpoint
│   │   ├── upload/route.ts     # File upload API endpoint
│   │   └── session/route.ts    # Session management API endpoint
│   ├── layout.tsx              # Root layout
│   └── page.tsx                # Home page
├── components/
│   ├── chat-interface.tsx      # Main chat interface component
│   ├── chat-message.tsx        # Individual message component
│   ├── chat-input.tsx          # Message input component
│   ├── file-upload.tsx         # PDF upload component
│   └── ui/                     # shadcn/ui components
└── lib/
    ├── openai.ts               # OpenAI client configuration
    ├── types.ts                # TypeScript types and Zod schemas
    ├── session-store.ts        # Session management
    └── utils.ts                # Utility functions
```

## Setup Instructions

### 1. Environment Variables

The `.env.local` file should already be created with:

```env
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_VECTOR_STORE_ID=your_vector_store_id_here
OPENAI_MODEL=gpt-4o-mini
```

Make sure you've replaced the placeholder values with your actual:
- OpenAI API key from [platform.openai.com](https://platform.openai.com/api-keys)
- Vector store ID (create one using the OpenAI API or dashboard)

### 2. Install Dependencies

Dependencies should already be installed, but if needed:

```bash
npm install
```

### 3. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## How to Use

1. **Upload a PDF**
   - Click the "Upload PDF" button in the left sidebar
   - Select a PDF file (max 10MB)
   - Wait for the upload and indexing to complete

2. **Ask Questions**
   - Type your question in the chat input at the bottom
   - Press Enter or click the send button
   - Watch the AI response stream in real-time

3. **View Citations**
   - Answers that reference your PDFs will show citation badges
   - These indicate which documents were used to generate the answer

4. **Continue Conversation**
   - The conversation history is maintained throughout your session
   - Ask follow-up questions to dive deeper into your documents

## API Endpoints

### POST /api/session
Creates a new session for managing conversation state.

**Response:**
```json
{
  "success": true,
  "sessionId": "string",
  "createdAt": "timestamp"
}
```

### POST /api/upload
Uploads a PDF file and adds it to the vector store.

**Request:**
- `file`: PDF file (multipart/form-data)
- `sessionId`: Session ID

**Response:**
```json
{
  "success": true,
  "file": {
    "id": "string",
    "fileId": "string",
    "vectorStoreFileId": "string",
    "fileName": "string",
    "uploadedAt": "timestamp"
  }
}
```

### POST /api/chat
Sends a message and receives a streaming response.

**Request:**
```json
{
  "message": "string",
  "sessionId": "string",
  "conversationId": "string?",
  "vectorStoreFileIds": ["string[]?"]
}
```

**Response:** Server-Sent Events (SSE) stream with:
- `conversation_id`: New conversation ID (if created)
- `text_delta`: Streaming text chunks
- `completed`: Final message with citations
- `error`: Error message (if any)

## Key Features Explained

### Zod Type Validation
All API inputs are validated using Zod schemas:
- `UploadFileSchema`: Validates PDF files (type, size)
- `ChatMessageSchema`: Validates chat messages

### Conversation State Management
- Sessions are created for each user interaction
- Conversation history is maintained per session
- Messages and uploaded files are tracked
- OpenAI Conversations API is used for context persistence

### Response Streaming
- Real-time streaming using Server-Sent Events (SSE)
- Text appears as it's generated
- Loading states and animations during streaming

### Vector Store Integration
- PDFs are automatically uploaded to OpenAI Files API
- Files are indexed in the vector store
- File search tool is enabled when PDFs are uploaded
- Semantic search provides contextual answers

### Security
- API keys are kept server-side only (never exposed to client)
- File validation on both client and server
- Size limits enforced (10MB max)
- Type checking (PDF only)

## Console Logging

Comprehensive console logging is enabled throughout the application:
- `[API /...]` - API route logs
- `[OpenAI]` - OpenAI SDK operations
- `[Session]` - Session management
- `[ChatInterface]` - Client-side chat operations
- `[FileUpload]` - File upload operations

## Production Considerations

For production deployment:

1. **Database**: Replace in-memory session store with a database (PostgreSQL, Redis, etc.)
2. **Authentication**: Add user authentication and authorization
3. **Rate Limiting**: Implement rate limiting for API endpoints
4. **File Storage**: Consider using cloud storage for uploaded files
5. **Error Handling**: Enhance error handling and user feedback
6. **Monitoring**: Add monitoring and analytics
7. **Session Cleanup**: Implement periodic cleanup of old sessions

## Troubleshooting

### "No session available"
- Refresh the page to create a new session
- Check browser console for errors

### "Failed to upload file"
- Ensure file is a PDF and under 10MB
- Check OpenAI API key is valid
- Verify vector store ID is correct

### "Failed to send message"
- Check console logs for detailed error messages
- Verify OpenAI API key has sufficient credits
- Ensure vector store is accessible

### No streaming response
- Check browser console for network errors
- Verify API endpoint is responding
- Check OpenAI API status

## License

This project is for educational and demonstration purposes.


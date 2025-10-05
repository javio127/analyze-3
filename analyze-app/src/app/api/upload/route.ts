import { NextRequest, NextResponse } from 'next/server';
import { uploadFileToOpenAI, addFileToVectorStore } from '@/lib/openai';
import { addFileToSession, getSession } from '@/lib/session-store';
import { UploadFileSchema } from '@/lib/types';
import { nanoid } from 'nanoid';

export async function POST(request: NextRequest) {
  console.log('[API /upload] Received file upload request');
  
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const sessionId = formData.get('sessionId') as string;

    if (!file) {
      console.log('[API /upload] Error: No file provided');
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    if (!sessionId) {
      console.log('[API /upload] Error: No session ID provided');
      return NextResponse.json(
        { error: 'No session ID provided' },
        { status: 400 }
      );
    }

    // Verify session exists
    const session = getSession(sessionId);
    if (!session) {
      console.log('[API /upload] Error: Invalid session ID:', sessionId);
      return NextResponse.json(
        { error: 'Invalid session ID' },
        { status: 400 }
      );
    }

    // Validate file
    const validation = UploadFileSchema.safeParse({
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
    });

    if (!validation.success) {
      console.log('[API /upload] Validation error:', validation.error);
      return NextResponse.json(
        { error: 'Invalid file', details: validation.error.issues },
        { status: 400 }
      );
    }

    console.log('[API /upload] File validated:', file.name, 'Size:', file.size, 'Type:', file.type);

    // Upload file to OpenAI
    const fileId = await uploadFileToOpenAI(file);

    // Add to vector store
    const vectorStoreFileId = await addFileToVectorStore(fileId);

    // Add to session
    const uploadedFile = {
      fileId,
      vectorStoreFileId,
      fileName: file.name,
      uploadedAt: new Date(),
      status: 'completed' as const,
    };

    addFileToSession(sessionId, uploadedFile);

    console.log('[API /upload] File upload completed successfully');
    console.log('[API /upload] File ID:', fileId);
    console.log('[API /upload] Vector Store File ID:', vectorStoreFileId);

    return NextResponse.json({
      success: true,
      file: {
        id: nanoid(),
        fileId,
        vectorStoreFileId,
        fileName: file.name,
        uploadedAt: uploadedFile.uploadedAt,
      },
    });

  } catch (error) {
    console.error('[API /upload] Error during file upload:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to upload file',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}


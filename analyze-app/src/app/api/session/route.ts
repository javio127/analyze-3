import { NextResponse } from 'next/server';
import { createSession } from '@/lib/session-store';

export async function POST() {
  console.log('[API /session] Creating new session');
  
  try {
    const session = createSession();
    
    console.log('[API /session] Session created successfully:', session.id);
    
    return NextResponse.json({
      success: true,
      sessionId: session.id,
      createdAt: session.createdAt,
    });
    
  } catch (error) {
    console.error('[API /session] Error creating session:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to create session',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}


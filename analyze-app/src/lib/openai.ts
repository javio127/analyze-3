import OpenAI from 'openai';

// Initialize OpenAI client with environment variables
if (!process.env.OPENAI_API_KEY) {
  throw new Error('OPENAI_API_KEY is not set in environment variables');
}

export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Helper function to get vector store ID from environment
export const getVectorStoreId = (): string => {
  const vectorStoreId = process.env.OPENAI_VECTOR_STORE_ID;
  if (!vectorStoreId) {
    throw new Error('OPENAI_VECTOR_STORE_ID is not set in environment variables');
  }
  console.log('[OpenAI] Using vector store ID:', vectorStoreId);
  return vectorStoreId;
};

// Helper function to get model from environment with fallback
export const getModel = (): string => {
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  console.log('[OpenAI] Using model:', model);
  return model;
};

// Upload file to OpenAI Files API
export async function uploadFileToOpenAI(file: File): Promise<string> {
  console.log('[OpenAI] Uploading file:', file.name, 'Size:', file.size);
  
  const uploadedFile = await openai.files.create({
    file: file,
    purpose: 'assistants',
  });
  
  console.log('[OpenAI] File uploaded successfully. File ID:', uploadedFile.id);
  return uploadedFile.id;
}

// Add file to vector store
export async function addFileToVectorStore(fileId: string): Promise<string> {
  const vectorStoreId = getVectorStoreId();
  console.log('[OpenAI] Adding file', fileId, 'to vector store:', vectorStoreId);
  
  const vectorStoreFile = await openai.vectorStores.files.createAndPoll(
    vectorStoreId,
    { file_id: fileId }
  );
  
  console.log('[OpenAI] File added to vector store. Status:', vectorStoreFile.status);
  return vectorStoreFile.id;
}

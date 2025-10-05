'use client';

import { useState, useRef, ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Upload, FileText, X, Loader2, CheckCircle2 } from 'lucide-react';

interface UploadedFileInfo {
  id: string;
  fileName: string;
  fileId: string;
  vectorStoreFileId: string;
  uploadedAt: Date;
}

interface FileUploadProps {
  sessionId: string | null;
  onFileUploaded: (file: UploadedFileInfo) => void;
}

export function FileUpload({ sessionId, onFileUploaded }: FileUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    console.log('[FileUpload] File selected:', file.name, 'Size:', file.size);

    // Validate file type
    if (file.type !== 'application/pdf') {
      setError('Only PDF files are allowed');
      console.log('[FileUpload] Error: Invalid file type:', file.type);
      return;
    }

    // Validate file size (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be less than 10MB');
      console.log('[FileUpload] Error: File too large:', file.size);
      return;
    }

    if (!sessionId) {
      setError('No session available. Please refresh the page.');
      console.log('[FileUpload] Error: No session ID');
      return;
    }

    setError(null);
    setUploading(true);

    try {
      console.log('[FileUpload] Uploading file to server...');
      
      const formData = new FormData();
      formData.append('file', file);
      formData.append('sessionId', sessionId);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to upload file');
      }

      console.log('[FileUpload] File uploaded successfully:', data.file);

      const uploadedFile: UploadedFileInfo = {
        id: data.file.id,
        fileName: data.file.fileName,
        fileId: data.file.fileId,
        vectorStoreFileId: data.file.vectorStoreFileId,
        uploadedAt: new Date(data.file.uploadedAt),
      };

      setUploadedFiles(prev => [...prev, uploadedFile]);
      onFileUploaded(uploadedFile);

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

    } catch (err) {
      console.error('[FileUpload] Upload error:', err);
      setError(err instanceof Error ? err.message : 'Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveFile = (fileId: string) => {
    console.log('[FileUpload] Removing file:', fileId);
    setUploadedFiles(prev => prev.filter(f => f.id !== fileId));
  };

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Upload PDF Documents</h3>
              <p className="text-sm text-muted-foreground">
                Upload PDFs to ask questions about them
              </p>
            </div>
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={!sessionId || uploading}
              variant="default"
            >
              {uploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload PDF
                </>
              )}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          {error && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {uploadedFiles.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Uploaded Files:</p>
              {uploadedFiles.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between p-3 bg-muted rounded-md"
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm truncate">{file.fileName}</span>
                    <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => handleRemoveFile(file.id)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}


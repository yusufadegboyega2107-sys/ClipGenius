
export interface VideoClip {
  id: string;
  startTime: number;
  endTime: number;
  title: string;
  description: string;
  viralityScore: number;
}

export interface ProcessingState {
  status: 'idle' | 'uploading' | 'analyzing' | 'completed' | 'error';
  progress: number;
  error?: string;
}

export interface VideoMetadata {
  name: string;
  size: number;
  duration: number;
  type: string;
}

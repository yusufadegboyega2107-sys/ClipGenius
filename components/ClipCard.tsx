
import React from 'react';
import { VideoClip } from '../types';

interface ClipCardProps {
  clip: VideoClip;
  isActive: boolean;
  onClick: () => void;
  onExportClick: (e: React.MouseEvent) => void;
}

const ClipCard: React.FC<ClipCardProps> = ({ clip, isActive, onClick, onExportClick }) => {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const duration = (clip.endTime - clip.startTime).toFixed(1);

  return (
    <div 
      onClick={onClick}
      className={`p-4 rounded-xl cursor-pointer transition-all border group ${
        isActive 
          ? 'bg-indigo-600/20 border-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.2)]' 
          : 'bg-white/5 border-white/10 hover:bg-white/10'
      }`}
    >
      <div className="flex justify-between items-start mb-2">
        <h3 className="font-semibold text-white text-sm line-clamp-1">{clip.title}</h3>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/10 text-white/60">
          {duration}s
        </span>
      </div>
      <p className="text-xs text-white/50 mb-3 line-clamp-2 leading-relaxed">
        {clip.description}
      </p>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-indigo-400">
            {formatTime(clip.startTime)} - {formatTime(clip.endTime)}
          </span>
        </div>
        <div className="flex items-center gap-3">
           <div className="flex items-center gap-1">
            <div className="h-1 w-8 bg-white/10 rounded-full overflow-hidden">
              <div 
                className="h-full bg-indigo-500" 
                style={{ width: `${clip.viralityScore}%` }}
              />
            </div>
            <span className="text-[10px] font-bold text-indigo-300">
              {clip.viralityScore}
            </span>
          </div>
          
          <button 
            onClick={onExportClick}
            className="p-1.5 rounded-lg bg-white/10 text-white/70 hover:bg-indigo-600 hover:text-white transition-colors"
            title="Export Clip"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ClipCard;


import React, { useRef } from 'react';
import { VideoClip } from '../types';

interface ExportModalProps {
  clip: VideoClip;
  isOpen: boolean;
  isProcessing: boolean;
  progress: number;
  onClose: () => void;
  onExport: (format: 'mp4' | 'mov') => void;
  introFile: File | null;
  setIntroFile: (file: File | null) => void;
  outroFile: File | null;
  setOutroFile: (file: File | null) => void;
}

const ExportModal: React.FC<ExportModalProps> = ({ 
  clip, 
  isOpen, 
  isProcessing, 
  progress,
  onClose, 
  onExport,
  introFile,
  setIntroFile,
  outroFile,
  setOutroFile
}) => {
  const introInputRef = useRef<HTMLInputElement>(null);
  const outroInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, setter: (f: File | null) => void) => {
    if (e.target.files && e.target.files[0]) {
      setter(e.target.files[0]);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-[#111] border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold text-white">Export Clip</h3>
          {!isProcessing && (
            <button onClick={onClose} className="text-white/50 hover:text-white">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        <div className="mb-6">
          <p className="text-sm text-white/60 mb-2">Selected Clip:</p>
          <div className="bg-white/5 p-3 rounded-lg border border-white/10">
            <p className="font-semibold text-white text-sm line-clamp-1">{clip.title}</p>
            <p className="text-xs text-indigo-400 font-mono mt-1">
              {(clip.endTime - clip.startTime).toFixed(1)}s duration
            </p>
          </div>
        </div>

        {isProcessing ? (
          <div className="py-8 text-center">
            <div className="mb-4 relative h-2 w-full bg-white/10 rounded-full overflow-hidden">
              <div 
                className="absolute top-0 left-0 h-full bg-indigo-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-sm font-medium text-white animate-pulse">
              Processing video... {Math.round(progress)}%
            </p>
            <p className="text-xs text-white/40 mt-2">
              Appending intros, cutting clips, and rendering final output.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Branding Section */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-widest text-indigo-400">Branding</h4>
              
              {/* Intro Upload */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                   <p className="text-xs text-white/60">Intro (Image/Video)</p>
                   <input 
                     type="file" 
                     ref={introInputRef} 
                     onChange={(e) => handleFileChange(e, setIntroFile)} 
                     accept="video/*,image/*" 
                     className="hidden" 
                   />
                   <div className="flex items-center gap-2">
                     <button 
                       onClick={() => introInputRef.current?.click()}
                       className={`flex-1 h-10 rounded-lg border border-dashed flex items-center justify-center text-xs transition-colors ${introFile ? 'border-green-500/50 bg-green-500/10 text-green-400' : 'border-white/20 hover:bg-white/5'}`}
                     >
                       {introFile ? 'Intro Added' : '+ Add Intro'}
                     </button>
                     {introFile && (
                       <button onClick={() => setIntroFile(null)} className="p-2 text-white/40 hover:text-red-400">
                         <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                         </svg>
                       </button>
                     )}
                   </div>
                </div>

                {/* Outro Upload */}
                <div className="space-y-1">
                   <p className="text-xs text-white/60">Outro (Image/Video)</p>
                   <input 
                     type="file" 
                     ref={outroInputRef} 
                     onChange={(e) => handleFileChange(e, setOutroFile)} 
                     accept="video/*,image/*" 
                     className="hidden" 
                   />
                   <div className="flex items-center gap-2">
                     <button 
                       onClick={() => outroInputRef.current?.click()}
                       className={`flex-1 h-10 rounded-lg border border-dashed flex items-center justify-center text-xs transition-colors ${outroFile ? 'border-green-500/50 bg-green-500/10 text-green-400' : 'border-white/20 hover:bg-white/5'}`}
                     >
                       {outroFile ? 'Outro Added' : '+ Add Outro'}
                     </button>
                     {outroFile && (
                       <button onClick={() => setOutroFile(null)} className="p-2 text-white/40 hover:text-red-400">
                         <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                         </svg>
                       </button>
                     )}
                   </div>
                </div>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* Export Actions */}
            <div className="space-y-3">
              <p className="text-sm text-white/60 mb-2">Export Format:</p>
              <button
                onClick={() => onExport('mp4')}
                className="w-full flex items-center justify-between p-4 rounded-xl border border-white/10 hover:bg-indigo-600/20 hover:border-indigo-500/50 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-500/20 flex items-center justify-center text-indigo-400 group-hover:text-indigo-300">
                    <span className="font-bold text-xs">MP4</span>
                  </div>
                  <div className="text-left">
                    <span className="block font-semibold text-sm">MPEG-4 Video</span>
                    <span className="block text-xs text-white/40">Best for compatibility</span>
                  </div>
                </div>
                <svg className="w-5 h-5 text-white/20 group-hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>

              <button
                onClick={() => onExport('mov')}
                className="w-full flex items-center justify-between p-4 rounded-xl border border-white/10 hover:bg-purple-600/20 hover:border-purple-500/50 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center text-purple-400 group-hover:text-purple-300">
                    <span className="font-bold text-xs">MOV</span>
                  </div>
                  <div className="text-left">
                    <span className="block font-semibold text-sm">QuickTime Video</span>
                    <span className="block text-xs text-white/40">High quality</span>
                  </div>
                </div>
                <svg className="w-5 h-5 text-white/20 group-hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExportModal;

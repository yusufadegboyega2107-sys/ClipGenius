
import React, { useState, useCallback, useRef } from 'react';
import { VideoClip, ProcessingState, VideoMetadata } from './types';
import { analyzeVideoForClips } from './services/geminiService';
import { exportClipToFile } from './services/videoExporter';
import VideoPlayer from './components/VideoPlayer';
import ClipCard from './components/ClipCard';
import ExportModal from './components/ExportModal';

const App: React.FC = () => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoMetadata, setVideoMetadata] = useState<VideoMetadata | null>(null);
  const [processing, setProcessing] = useState<ProcessingState>({ status: 'idle', progress: 0 });
  const [clips, setClips] = useState<VideoClip[]>([]);
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  
  // Export State
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [clipToExport, setClipToExport] = useState<VideoClip | null>(null);
  const [exportProcessing, setExportProcessing] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  // Branding State
  const [introFile, setIntroFile] = useState<File | null>(null);
  const [outroFile, setOutroFile] = useState<File | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setVideoUrl(null);
    setVideoFile(null);
    setVideoMetadata(null);
    setProcessing({ status: 'idle', progress: 0 });
    setClips([]);
    setActiveClipId(null);
    setIntroFile(null);
    setOutroFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validation
    if (!file.type.startsWith('video/')) {
      alert('Please upload a valid video file.');
      return;
    }

    // 1.8GB safety limit for browser stability (though API supports 2GB)
    if (file.size > 1.8 * 1024 * 1024 * 1024) {
        alert('File is too large. Please upload a video smaller than 1.8GB to ensure browser stability.');
        return;
    }

    // Create a local URL for the player immediately
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setVideoFile(file);
    setVideoMetadata({
      name: file.name,
      size: file.size,
      duration: 0,
      type: file.type
    });
    
    // Start processing
    setProcessing({ status: 'uploading', progress: 0 });

    try {
      // Pass the raw File object to the service.
      const detectedClips = await analyzeVideoForClips(
        file, 
        (prog) => setProcessing(prev => ({ 
          ...prev, 
          // Map internal progress to status strings for better UX
          status: prog < 30 ? 'uploading' : 'analyzing',
          progress: prog 
        }))
      );
      
      setClips(detectedClips);
      setProcessing({ status: 'completed', progress: 100 });
      if (detectedClips.length > 0) setActiveClipId(detectedClips[0].id);

    } catch (error: any) {
      console.error(error);
      setProcessing({ 
        status: 'error', 
        progress: 0, 
        error: error.message || 'AI Analysis failed. Please check your connection and try again.' 
      });
    }
  };

  const openExportModal = (e: React.MouseEvent, clip: VideoClip) => {
    e.stopPropagation();
    setClipToExport(clip);
    setExportModalOpen(true);
    setExportProgress(0);
    setExportProcessing(false);
  };

  const handleExport = async (format: 'mp4' | 'mov') => {
    if (!videoFile || !clipToExport) return;

    setExportProcessing(true);
    setExportProgress(0);

    try {
      const blob = await exportClipToFile(
        videoFile,
        clipToExport,
        format,
        introFile,
        outroFile,
        (progress) => setExportProgress(progress)
      );

      // Trigger download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${clipToExport.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      setExportModalOpen(false);
    } catch (error) {
      console.error("Export failed", error);
      alert("Failed to export clip. If the video is very large, this feature may not work in some browsers due to memory limits.");
    } finally {
      setExportProcessing(false);
    }
  };

  const activeClip = clips.find(c => c.id === activeClipId);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Navigation */}
      <nav className="border-b border-white/5 bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center font-bold text-xl">C</div>
            <span className="font-bold text-xl tracking-tight">ClipGenius</span>
          </div>
          <button 
            onClick={resetState}
            className="text-xs font-medium px-4 py-2 rounded-full border border-white/10 hover:bg-white/5 transition-colors"
          >
            Start New Project
          </button>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8 lg:py-12">
        {processing.status === 'idle' ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center max-w-2xl mx-auto">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 gradient-text">
              Turn long videos into short viral clips.
            </h1>
            <p className="text-lg text-white/50 mb-10 leading-relaxed">
              Upload your podcast, webinar, or vlog. Our Gemini-powered AI identifies the most engaging segments and creates perfectly timed clips for TikTok, Reels, and Shorts.
            </p>
            
            <div className="w-full">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="video/*"
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="group relative w-full p-8 border-2 border-dashed border-indigo-500/30 rounded-3xl hover:border-indigo-500/60 hover:bg-indigo-500/5 transition-all duration-300"
              >
                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 mb-4 rounded-2xl bg-indigo-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <svg className="w-8 h-8 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <span className="text-xl font-semibold mb-1">Click to upload video</span>
                  <span className="text-sm text-white/40">MP4, MOV, or WebM (Max 2GB supported)</span>
                </div>
              </button>
            </div>
            
            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-left">
              {[
                { title: 'AI Detection', desc: 'Auto-finds viral moments' },
                { title: 'Social Ready', desc: 'Perfectly timed for Shorts' },
                { title: 'High Precision', desc: 'Frame-accurate timestamps' }
              ].map((item, idx) => (
                <div key={idx} className="p-4 rounded-2xl glass-panel">
                  <h4 className="font-bold text-sm mb-1">{item.title}</h4>
                  <p className="text-xs text-white/40">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column: Player & Analysis */}
            <div className="lg:col-span-2 space-y-6">
              {videoUrl ? (
                <VideoPlayer url={videoUrl} activeClip={activeClip} />
              ) : (
                <div className="aspect-video bg-white/5 rounded-xl animate-pulse flex items-center justify-center">
                  <span className="text-white/20">Loading video...</span>
                </div>
              )}

              {processing.status !== 'completed' && processing.status !== 'error' && (
                <div className="glass-panel p-8 rounded-2xl border-indigo-500/20">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="text-2xl font-bold mb-1">
                        {processing.status === 'uploading' ? 'Uploading & Processing...' : 'Analyzing Content...'}
                      </h2>
                      <p className="text-sm text-white/50">
                        {processing.status === 'uploading' 
                          ? 'Sending video to Gemini servers (this may take a while for large files)' 
                          : 'Gemini is scanning for viral potential'}
                      </p>
                    </div>
                    <div className="text-3xl font-mono font-bold text-indigo-500">
                      {Math.round(processing.progress)}%
                    </div>
                  </div>
                  
                  <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden mb-8">
                    <div 
                      className="h-full bg-indigo-500 transition-all duration-500 shadow-[0_0_15px_rgba(99,102,241,0.5)]" 
                      style={{ width: `${processing.progress}%` }}
                    />
                  </div>

                  <div className="space-y-4">
                    {[
                      { step: 'Uploading to Gemini Cloud', active: processing.progress > 0 },
                      { step: 'Processing video frames', active: processing.progress > 30 },
                      { step: 'Identifying high-energy segments', active: processing.progress > 50 },
                      { step: 'Generating virality metadata', active: processing.progress > 85 }
                    ].map((item, idx) => (
                      <div key={idx} className={`flex items-center gap-3 transition-opacity duration-300 ${item.active ? 'opacity-100' : 'opacity-20'}`}>
                        <div className={`w-2 h-2 rounded-full ${item.active ? 'bg-indigo-500 animate-pulse' : 'bg-white/20'}`} />
                        <span className="text-sm font-medium">{item.step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {processing.status === 'error' && (
                <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-2xl animate-in fade-in slide-in-from-bottom-4 duration-300">
                  <div className="flex items-start gap-4">
                    <div className="p-2 bg-red-500/20 rounded-lg text-red-400 shrink-0">
                      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                         <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    </div>
                    <div>
                       <h3 className="text-red-400 font-bold mb-1">Analysis Failed</h3>
                       <p className="text-sm text-red-400/80 mb-4 leading-relaxed">{processing.error}</p>
                       <button 
                        onClick={resetState}
                        className="px-4 py-2 bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-colors text-xs font-bold rounded-lg"
                      >
                        Try Another Video
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {processing.status === 'completed' && activeClip && (
                <div className="glass-panel p-6 rounded-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold">Clip Details</h2>
                    <div className="flex gap-2">
                       <button 
                        onClick={(e) => openExportModal(e, activeClip)}
                        className="px-3 py-1.5 bg-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2"
                       >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Export Clip
                       </button>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <span className="text-[10px] uppercase tracking-widest text-indigo-400 font-bold mb-1 block">Title</span>
                      <p className="text-lg font-semibold">{activeClip.title}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-widest text-indigo-400 font-bold mb-1 block">AI Analysis</span>
                      <p className="text-sm text-white/60 leading-relaxed">{activeClip.description}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Clips Sidebar */}
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">Detected Clips</h2>
                <span className="text-xs font-medium px-2 py-0.5 bg-white/10 rounded-full text-white/50">
                  {clips.length} segments
                </span>
              </div>
              
              <div className="space-y-3 overflow-y-auto max-h-[calc(100vh-200px)] pr-2 scrollbar-hide">
                {clips.map(clip => (
                  <ClipCard 
                    key={clip.id} 
                    clip={clip} 
                    isActive={activeClipId === clip.id}
                    onClick={() => setActiveClipId(clip.id)}
                    onExportClick={(e) => openExportModal(e, clip)}
                  />
                ))}
                
                {processing.status !== 'completed' && processing.status !== 'error' && (
                  <div className="space-y-3">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="h-32 bg-white/5 rounded-xl animate-pulse border border-white/5" />
                    ))}
                  </div>
                )}

                {processing.status === 'completed' && clips.length === 0 && (
                  <div className="text-center py-12 px-4 border border-dashed border-white/10 rounded-2xl">
                    <p className="text-sm text-white/30 italic">No viral segments detected in this recording.</p>
                  </div>
                )}
              </div>

              {processing.status === 'completed' && (
                <div className="mt-8 p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                  <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-1">Creator Note</p>
                  <p className="text-xs text-indigo-200/70">These clips were generated by analyzing speech peaks, scene changes, and semantic importance.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Export Modal */}
        {clipToExport && (
          <ExportModal 
            clip={clipToExport}
            isOpen={exportModalOpen}
            isProcessing={exportProcessing}
            progress={exportProgress}
            onClose={() => setExportModalOpen(false)}
            onExport={handleExport}
            introFile={introFile}
            setIntroFile={setIntroFile}
            outroFile={outroFile}
            setOutroFile={setOutroFile}
          />
        )}
      </main>
      
      {/* Footer Branding */}
      <footer className="py-12 border-t border-white/5 mt-20">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2 opacity-50">
            <div className="w-6 h-6 bg-white/20 rounded-md flex items-center justify-center font-bold text-sm">C</div>
            <span className="font-bold text-sm">ClipGenius AI</span>
          </div>
          <p className="text-xs text-white/20">Powered by Gemini 3 Flash. Built for the modern creator economy.</p>
          <div className="flex gap-6 text-xs text-white/30">
            <a href="#" className="hover:text-white transition-colors">Documentation</a>
            <a href="#" className="hover:text-white transition-colors">Privacy</a>
            <a href="#" className="hover:text-white transition-colors">Terms</a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;

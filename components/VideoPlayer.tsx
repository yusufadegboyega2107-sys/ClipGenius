
import React, { useRef, useEffect, useState } from 'react';
import { VideoClip } from '../types';

interface VideoPlayerProps {
  url: string;
  activeClip?: VideoClip;
  onTimeUpdate?: (time: number) => void;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ url, activeClip, onTimeUpdate }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeClip) return;

    // When clip changes, seek to start
    video.currentTime = activeClip.startTime;
    video.play().catch(() => {});
    setIsPlaying(true);
  }, [activeClip]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      if (onTimeUpdate) onTimeUpdate(video.currentTime);
      
      // If we are playing a specific clip, loop it
      if (activeClip && video.currentTime >= activeClip.endTime) {
        video.currentTime = activeClip.startTime;
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    return () => video.removeEventListener('timeupdate', handleTimeUpdate);
  }, [activeClip, onTimeUpdate]);

  return (
    <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden shadow-2xl border border-white/10">
      <video
        ref={videoRef}
        src={url}
        className="w-full h-full object-contain"
        controls
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />
      
      {activeClip && (
        <div className="absolute top-4 left-4 z-10">
          <span className="px-3 py-1 bg-indigo-600/90 text-white text-xs font-bold rounded-full uppercase tracking-widest animate-pulse">
            Live Clip Preview
          </span>
        </div>
      )}
    </div>
  );
};

export default VideoPlayer;

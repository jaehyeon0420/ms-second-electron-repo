import React, { useEffect, useRef } from "react";

interface IntroViewProps {
  onComplete: () => void;
}

const IntroView: React.FC<IntroViewProps> = ({ onComplete }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
        // Ensure the video is at the start
        video.currentTime = 0;
        
        let playbackStarted = false;

        const handleEnded = () => {
             onComplete();
        };

        const handleError = (e: any) => {
            console.error("Video play failed, skipping intro", e);
            onComplete();
        };

        const handleCanPlay = () => {
            if (!playbackStarted) {
                video.play().catch(handleError);
                playbackStarted = true;
            }
        };

        // Safety timeout: if it hasn't started playing or finished in 6 seconds, just skip
        const safetyTimeout = setTimeout(() => {
            if (!playbackStarted) {
                console.warn("Intro video playback timed out, skipping.");
                onComplete();
            }
        }, 6000);

        video.addEventListener('ended', handleEnded);
        video.addEventListener('error', handleError);
        video.addEventListener('canplaythrough', handleCanPlay);

        // Explicitly load
        video.load();

        return () => {
            clearTimeout(safetyTimeout);
            video.removeEventListener('ended', handleEnded);
            video.removeEventListener('error', handleError);
            video.removeEventListener('canplaythrough', handleCanPlay);
        };
    }
  }, [onComplete]);

  const handleSkip = () => {
    onComplete();
  };

  return (
    <div 
        className="fixed inset-0 w-full h-full bg-black z-50 flex items-center justify-center cursor-pointer"
        onClick={handleSkip}
        title="Click to skip"
    >
      <video
        ref={videoRef}
        src="./intro.mp4"
        autoPlay
        playsInline
        preload="auto"
        className="w-full h-full object-cover"
      />
      <div className="absolute bottom-10 right-10 text-white/50 text-sm font-light tracking-widest uppercase animate-pulse">
        Click to skip
      </div>
    </div>
  );
};

export default IntroView;
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Play, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { CONFIG } from '../config';
import { soundEngine } from '../utils/soundEngine';

/**
 * Scene 2: Rafayel's Birthday Wishes
 * - Ocean & sakura "memory portal" frame with a soft heartbeat aura.
 * - Plays /assets/rafayel-video.mp4 with playsInline, poster, loading state,
 *   autoplay fallback button, synced subtitles from config.js, Replay & Continue.
 */
export default function Scene2Rafayel({ onComplete, globalMuted }) {
  const prefersReducedMotion = useReducedMotion();
  const { scene2, assets } = CONFIG;

  const videoRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [localMuteOverride, setLocalMuteOverride] = useState(null);
  const [needsManualPlay, setNeedsManualPlay] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [hasEnded, setHasEnded] = useState(false);
  const [showContinue, setShowContinue] = useState(false);
  const autoAdvanceTimerRef = useRef(null);

  const videoMuted = localMuteOverride !== null ? localMuteOverride : Boolean(globalMuted);

  // Keep DOM video element mute state synchronized
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = videoMuted;
    }
  }, [videoMuted]);

  // Safety delay to show Continue button even if she pauses or video doesn't auto-end
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowContinue(true);
    }, (scene2.continueDelaySeconds || 10) * 1000);
    return () => clearTimeout(timer);
  }, [scene2.continueDelaySeconds]);

  // Attempt playback on mount & duck BGM while Rafayel speaks
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    soundEngine.setDuckedForVideo(true);

    const attemptPlay = async () => {
      try {
        video.muted = Boolean(globalMuted);
        await video.play();
        setIsPlaying(true);
        setNeedsManualPlay(false);
      } catch {
        // Browser blocked unmuted autoplay after transition; show clear Play button
        setNeedsManualPlay(true);
        setIsLoading(false);
      }
    };

    attemptPlay();

    return () => {
      soundEngine.setDuckedForVideo(false);
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    };
  }, [globalMuted]);

  const handleManualPlay = async () => {
    const video = videoRef.current;
    if (!video) return;
    soundEngine.unlockAndStartMusic();
    soundEngine.setDuckedForVideo(true);
    try {
      video.muted = Boolean(globalMuted);
      await video.play();
      setIsPlaying(true);
      setNeedsManualPlay(false);
    } catch {
      // Fallback: play muted if audio policy still blocks
      video.muted = true;
      setLocalMuteOverride(true);
      await video.play().catch(() => {});
      setIsPlaying(true);
      setNeedsManualPlay(false);
    }
  };

  const handleReplay = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    soundEngine.playPop();
    soundEngine.setDuckedForVideo(true);
    video.currentTime = 0;
    setCurrentTime(0);
    setHasEnded(false);
    try {
      await video.play();
      setIsPlaying(true);
      setNeedsManualPlay(false);
    } catch {
      setNeedsManualPlay(true);
    }
  };

  const handleToggleVideoMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !videoMuted;
    video.muted = nextMuted;
    setLocalMuteOverride(nextMuted);
    soundEngine.playPop();
  };

  const activeSubtitle = useMemo(() => {
    return scene2.subtitles.find(
      (line) => currentTime >= line.start && currentTime <= line.end
    );
  }, [currentTime, scene2.subtitles]);

  const handleContinueClick = () => {
    soundEngine.playSparkle();
    soundEngine.setDuckedForVideo(false);
    onComplete?.();
  };

  return (
    <motion.section
      key="scene-2"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.65, ease: 'easeOut' }}
      className="relative z-10 flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 py-16 sm:px-6"
    >
      {/* Header */}
      <div className="mb-4 text-center">
        <p className="mb-1.5 text-xs font-semibold tracking-widest text-[#7cb8f7] uppercase">
          {scene2.eyebrow}
        </p>
        <h2 className="font-display text-2xl font-bold text-[#fdf6f0] sm:text-3xl">
          {scene2.title}
        </h2>
        <p className="font-jp mt-1 text-xs text-[#f8b4c8]/90 sm:text-sm">
          {scene2.japaneseAccent}
        </p>
      </div>

      {/* Glowing Magic Mirror / Memory Portal Frame */}
      <div className="relative flex items-center justify-center w-full max-w-[340px] sm:max-w-[380px]">
        {/* Soft Heartbeat Aura Behind Portal */}
        <motion.div
          aria-hidden="true"
          animate={
            prefersReducedMotion
              ? { opacity: 0.45 }
              : {
                  scale: [1, 1.07, 1.01, 1.09, 1],
                  opacity: [0.35, 0.62, 0.42, 0.68, 0.35],
                }
          }
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -inset-4 rounded-[2.6rem] blur-2xl"
          style={{
            background:
              'radial-gradient(circle, rgba(248,180,200,0.45) 0%, rgba(124,184,247,0.32) 55%, transparent 80%)',
          }}
        />

        {/* Ornate Portal Border */}
        <div className="relative w-full overflow-hidden rounded-[2rem] border-2 border-[#f6d379]/55 bg-[#071327]/90 p-1.5 shadow-[0_0_45px_rgba(248,180,200,0.28),0_20px_50px_rgba(0,0,0,0.65)]">
          {/* Corner sparkles */}
          <span aria-hidden="true" className="pointer-events-none absolute top-2.5 left-3 z-20 text-xs text-[#f6d379]">✦</span>
          <span aria-hidden="true" className="pointer-events-none absolute top-2.5 right-3 z-20 text-xs text-[#f8b4c8]">✦</span>

          <div className="relative aspect-[9/14] w-full overflow-hidden rounded-[1.6rem] bg-[#061020]">
            {!videoError ? (
              <video
                ref={videoRef}
                src={assets.rafayelVideo}
                poster={assets.rafayelPoster}
                playsInline
                preload="auto"
                onLoadStart={() => setIsLoading(true)}
                onCanPlay={() => setIsLoading(false)}
                onWaiting={() => setIsLoading(true)}
                onPlaying={() => {
                  setIsLoading(false);
                  setIsPlaying(true);
                  setNeedsManualPlay(false);
                }}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onEnded={() => {
                  setIsPlaying(false);
                  setHasEnded(true);
                  setShowContinue(true);
                  soundEngine.setDuckedForVideo(false);
                  if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
                  autoAdvanceTimerRef.current = setTimeout(() => {
                    onComplete?.();
                  }, 2800);
                }}
                onError={() => {
                  setVideoError(true);
                  setIsLoading(false);
                  setShowContinue(true);
                  soundEngine.setDuckedForVideo(false);
                }}
                className="h-full w-full object-cover"
              />
            ) : (
              /* Graceful Fallback if video asset is missing or unplayable */
              <div className="relative flex h-full w-full flex-col items-center justify-end">
                <img
                  src={assets.rafayelPoster}
                  alt="Rafayel holding roses"
                  className="absolute inset-0 h-full w-full object-cover opacity-85"
                />
                <div className="relative z-10 m-4 rounded-2xl border border-white/15 bg-[#071327]/85 p-4 text-center backdrop-blur-md">
                  <p className="text-sm font-semibold text-[#f6d379]">
                    {scene2.videoMissingTitle}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#fdf6f0]/85">
                    {scene2.videoMissingMessage}
                  </p>
                </div>
              </div>
            )}

            {/* Loading Shimmer Overlay */}
            <AnimatePresence>
              {isLoading && !needsManualPlay && !videoError && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#071327]/70 backdrop-blur-sm"
                >
                  <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#f8b4c8]/30 border-t-[#f6d379]" />
                  <p className="mt-3 text-xs font-medium text-[#fdf6f0]/85">
                    {scene2.loadingText}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Fallback Play Button if Browser Blocked Autoplay */}
            <AnimatePresence>
              {needsManualPlay && !videoError && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#071327]/60 backdrop-blur-[2px] px-4"
                >
                  <motion.button
                    type="button"
                    whileHover={prefersReducedMotion ? undefined : { scale: 1.06 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
                    onClick={handleManualPlay}
                    className="flex cursor-pointer items-center gap-2.5 rounded-full bg-gradient-to-r from-[#f8b4c8] to-[#f6d379] px-6 py-3.5 text-sm font-bold text-[#071327] shadow-[0_8px_30px_rgba(248,180,200,0.5)] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {scene2.playFallbackButton}
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Portal Video Mute/Unmute Pill */}
            {!videoError && (
              <button
                type="button"
                onClick={handleToggleVideoMute}
                aria-label={videoMuted ? 'Unmute video' : 'Mute video'}
                className="absolute right-3 bottom-3 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[#071327]/70 text-[#fdf6f0] backdrop-blur-md transition hover:bg-[#071327]/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379]"
              >
                {videoMuted ? <VolumeX className="h-4 w-4 text-[#f8b4c8]" /> : <Volume2 className="h-4 w-4 text-[#f6d379]" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Synced Subtitles Box */}
      <div
        aria-live="polite"
        className="mt-4 flex min-h-[76px] w-full max-w-md items-center justify-center"
      >
        <AnimatePresence mode="wait">
          {activeSubtitle ? (
            <motion.div
              key={activeSubtitle.text}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22 }}
              className="w-full rounded-2xl border border-[#f8b4c8]/25 bg-[#0d2240]/75 px-4 py-2.5 text-center shadow-lg backdrop-blur-md"
            >
              {activeSubtitle.japanese && (
                <p className="font-jp text-xs font-medium text-[#f8b4c8]">
                  {activeSubtitle.japanese}
                </p>
              )}
              <p className="mt-0.5 text-sm font-medium leading-relaxed text-[#fdf6f0]">
                {activeSubtitle.text}
              </p>
            </motion.div>
          ) : (
            <p className="text-xs text-[#cbd5e1]/65">
              {videoMuted
                ? scene2.soundHintMuted
                : isPlaying
                  ? scene2.soundHintOn
                  : hasEnded
                    ? '✦'
                    : ''}
            </p>
          )}
        </AnimatePresence>
      </div>

      {/* Replay & Continue Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {!videoError && (
          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
            onClick={handleReplay}
            className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-[#fdf6f0] backdrop-blur-md transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f8b4c8]"
          >
            <RotateCcw className="h-4 w-4" />
            {scene2.replayButton}
          </motion.button>
        )}

        <AnimatePresence>
          {showContinue && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              whileHover={prefersReducedMotion ? undefined : { scale: 1.05 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
              onClick={handleContinueClick}
              className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#f8b4c8] via-[#f497b6] to-[#f6d379] px-7 py-2.5 text-sm font-bold text-[#071327] shadow-[0_8px_26px_rgba(248,180,200,0.4)] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Sparkles className="h-4 w-4" />
              {scene2.continueButton}
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}

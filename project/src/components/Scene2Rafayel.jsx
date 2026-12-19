import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CONFIG } from '../config';
import { soundEngine } from '../utils/soundEngine';
import { useStageSize } from '../hooks/useStageSize';

const VALID_MODES = new Set(['pan', 'blur', 'landscape']);

function getActiveVideoMode(configMode) {
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('videoMode');
    if (param && VALID_MODES.has(param)) return param;
  }
  return VALID_MODES.has(configMode) ? configMode : 'pan';
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Smooth ease-in-out (cosine) interpolation across sorted [{ t, x }] keyframes.
 */
function interpolateFocusX(points, timeSec) {
  if (!Array.isArray(points) || points.length === 0) return 0.5;
  if (timeSec <= points[0].t) return clamp(points[0].x, 0, 1);
  const last = points[points.length - 1];
  if (timeSec >= last.t) return clamp(last.x, 0, 1);

  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (timeSec >= a.t && timeSec <= b.t) {
      const span = b.t - a.t;
      const u = span > 0 ? (timeSec - a.t) / span : 0;
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * u);
      return clamp(a.x + (b.x - a.x) * eased, 0, 1);
    }
  }
  return 0.5;
}

/**
 * Scene 2: Rafayel's Birthday Wishes
 * Supports three display modes in code (no video re-encoding):
 * - "pan": portrait cover crop with smooth translateX focus tracking (RVFC + timeupdate fallback)
 * - "blur": full-width contain video centered vertically over blurred cover video backdrop
 * - "landscape": sideways hint + fullscreen landscape lock; full-screen contain in landscape
 */
export default function Scene2Rafayel({ onComplete, globalMuted }) {
  const prefersReducedMotion = useReducedMotion();
  const stage = useStageSize();
  const { scene2, assets } = CONFIG;

  const mode = useMemo(() => getActiveVideoMode(scene2.videoMode), [scene2.videoMode]);
  const sortedFocus = useMemo(() => {
    const pts = Array.isArray(scene2.videoFocus) ? [...scene2.videoFocus] : [];
    return pts.sort((a, b) => a.t - b.t);
  }, [scene2.videoFocus]);

  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const backdropVideoRef = useRef(null);
  const autoAdvanceTimerRef = useRef(null);

  const [videoAspect, setVideoAspect] = useState(16 / 9);
  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [localMuteOverride, setLocalMuteOverride] = useState(null);
  const [needsManualPlay, setNeedsManualPlay] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [hasEnded, setHasEnded] = useState(false);
  const [showContinue, setShowContinue] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const videoMuted = localMuteOverride !== null ? localMuteOverride : Boolean(globalMuted);

  // Phone = full-bleed edge-to-edge (no decorative frame); Desktop = centred portrait frame
  const isDesktop = stage.width >= 768;
  const isPortraitScreen = !stage.isLandscape;

  // Frame dimensions inside the 100dvh stage
  const frameWidth = useMemo(() => {
    if (!isDesktop || (mode === 'landscape' && stage.isLandscape)) {
      return stage.width;
    }
    const maxH = Math.max(360, stage.height - 28);
    return Math.round(Math.min(430, stage.width - 32, maxH * (9 / 16)));
  }, [isDesktop, mode, stage.height, stage.isLandscape, stage.width]);

  const frameHeight = useMemo(() => {
    if (!isDesktop || (mode === 'landscape' && stage.isLandscape)) {
      return stage.height;
    }
    return Math.round(Math.min(stage.height - 28, Math.max(540, frameWidth * (16 / 9))));
  }, [frameWidth, isDesktop, mode, stage.height, stage.isLandscape]);

  // Compute rendered dimensions for "pan" mode so object-fit: cover fills frameHeight
  // and transform: translateX pans without layout shifts or exposing edges
  const panLayout = useMemo(() => {
    if (mode !== 'pan') return { width: frameWidth, height: frameHeight };
    const frameAspect = frameWidth / Math.max(1, frameHeight);
    if (frameAspect < videoAspect) {
      return {
        width: Math.ceil(frameHeight * videoAspect),
        height: frameHeight,
      };
    }
    return { width: frameWidth, height: frameHeight };
  }, [frameHeight, frameWidth, mode, videoAspect]);

  // Apply transform: translateX for "pan" mode clamped so focus point stays in visible window
  const applyPanAtTime = useCallback(
    (timeSec) => {
      const video = videoRef.current;
      if (!video) return;
      if (mode !== 'pan') {
        video.style.transform = '';
        return;
      }
      const maxOverflow = panLayout.width - frameWidth;
      if (maxOverflow <= 0) {
        video.style.transform = 'translateX(0px)';
        return;
      }
      const focusX = interpolateFocusX(sortedFocus, timeSec);
      const rawTx = frameWidth / 2 - focusX * panLayout.width;
      const clampedTx = clamp(rawTx, -maxOverflow, 0);
      video.style.transform = `translateX(${clampedTx.toFixed(2)}px)`;
    },
    [frameWidth, mode, panLayout.width, sortedFocus]
  );

  // Sync mute state on DOM video element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = videoMuted;
    }
  }, [videoMuted]);

  // Track fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  // Safety delay for Continue button
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowContinue(true);
    }, (scene2.continueDelaySeconds || 10) * 1000);
    return () => clearTimeout(timer);
  }, [scene2.continueDelaySeconds]);

  // Attempt playback on mount & duck BGM
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    soundEngine.setDuckedForVideo(true);

    const attemptPlay = async () => {
      try {
        video.muted = Boolean(globalMuted);
        await video.play();
        if (backdropVideoRef.current) {
          backdropVideoRef.current.currentTime = video.currentTime;
          backdropVideoRef.current.play().catch(() => {});
        }
        setIsPlaying(true);
        setNeedsManualPlay(false);
      } catch {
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

  // Drive "pan" horizontal transform via requestVideoFrameCallback with timeupdate fallback
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    applyPanAtTime(video.currentTime || 0);
    if (mode !== 'pan') return undefined;

    let rvfcId = null;
    let active = true;
    const hasRvfc = typeof video.requestVideoFrameCallback === 'function';

    const onFrame = (_now, metadata) => {
      if (!active) return;
      const t = typeof metadata?.mediaTime === 'number' ? metadata.mediaTime : video.currentTime;
      applyPanAtTime(t);
      rvfcId = video.requestVideoFrameCallback(onFrame);
    };

    if (hasRvfc) {
      rvfcId = video.requestVideoFrameCallback(onFrame);
    }

    const onTimeOrSeek = () => {
      applyPanAtTime(video.currentTime || 0);
    };

    video.addEventListener('timeupdate', onTimeOrSeek);
    video.addEventListener('seeked', onTimeOrSeek);

    return () => {
      active = false;
      if (hasRvfc && rvfcId !== null && typeof video.cancelVideoFrameCallback === 'function') {
        video.cancelVideoFrameCallback(rvfcId);
      }
      video.removeEventListener('timeupdate', onTimeOrSeek);
      video.removeEventListener('seeked', onTimeOrSeek);
    };
  }, [applyPanAtTime, mode]);

  // Keep blurred backdrop video in sync in "blur" mode
  const syncBackdrop = useCallback((action) => {
    const main = videoRef.current;
    const bg = backdropVideoRef.current;
    if (!main || !bg) return;
    if (Math.abs(bg.currentTime - main.currentTime) > 0.25) {
      bg.currentTime = main.currentTime;
    }
    if (action === 'play') bg.play().catch(() => {});
    else if (action === 'pause') bg.pause();
  }, []);

  const handleManualPlay = async () => {
    const video = videoRef.current;
    if (!video) return;
    soundEngine.unlockAndStartMusic();
    soundEngine.setDuckedForVideo(true);
    try {
      video.muted = Boolean(globalMuted);
      await video.play();
      syncBackdrop('play');
      setIsPlaying(true);
      setNeedsManualPlay(false);
    } catch {
      video.muted = true;
      setLocalMuteOverride(true);
      await video.play().catch(() => {});
      syncBackdrop('play');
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
    if (backdropVideoRef.current) backdropVideoRef.current.currentTime = 0;
    setCurrentTime(0);
    setHasEnded(false);
    applyPanAtTime(0);
    try {
      await video.play();
      syncBackdrop('play');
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

  const handleToggleFullscreen = async () => {
    soundEngine.playPop();
    const target = stageRef.current || document.documentElement;
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (target.requestFullscreen) {
          await target.requestFullscreen();
        } else if (target.webkitRequestFullscreen) {
          await target.webkitRequestFullscreen();
        }
        if (window.screen?.orientation?.lock) {
          await window.screen.orientation.lock('landscape').catch(() => {});
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        await document.webkitExitFullscreen();
      }
    } catch {
      // Orientation lock or fullscreen unsupported on some iOS Safari browsers
    }
  };

  const handleLoadedMetadata = (e) => {
    const { videoWidth, videoHeight } = e.currentTarget;
    if (videoWidth > 0 && videoHeight > 0) {
      setVideoAspect(videoWidth / videoHeight);
    }
    applyPanAtTime(e.currentTarget.currentTime || 0);
  };

  const activeSubtitle = useMemo(() => {
    return scene2.subtitles.find(
      (line) => currentTime >= line.start && currentTime <= line.end
    );
  }, [currentTime, scene2.subtitles]);

  const handleContinueClick = () => {
    soundEngine.playSparkle();
    soundEngine.setDuckedForVideo(false);
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    onComplete?.();
  };

  // Frame styling: full-bleed on phones, centred portrait frame on desktop
  const isFullBleed = !isDesktop || (mode === 'landscape' && stage.isLandscape);
  const topTitlePadding = isFullBleed
    ? 'pt-[calc(var(--safe-top)+var(--header-reserve))]'
    : 'pt-5';

  const titleBlock = (
    <div className="pointer-events-none text-center">
      <p className="text-[clamp(10px,2.2vw,11px)] font-semibold tracking-widest text-[#7cb8f7] uppercase drop-shadow">
        {scene2.eyebrow}
      </p>
      <h2 className="font-display mt-0.5 text-[clamp(1rem,3.8vw,1.45rem)] font-bold leading-tight text-[#fdf6f0] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
        {scene2.title}
      </h2>
      <p className="font-jp mt-0.5 text-[clamp(10px,2.3vw,12px)] text-[#f8b4c8]/95 drop-shadow">
        {scene2.japaneseAccent}
      </p>
    </div>
  );

  const subtitlesAndControls = (
    <div className="pointer-events-none flex w-full flex-col items-center gap-2">
      {/* Subtitles over soft gradient */}
      <div
        aria-live="polite"
        className="flex min-h-[clamp(2.4rem,5.8dvh,3.4rem)] w-full max-w-lg items-center justify-center"
      >
        <AnimatePresence mode="wait">
          {activeSubtitle ? (
            <motion.div
              key={activeSubtitle.text}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="w-full rounded-2xl border border-[#f8b4c8]/30 bg-[#071327]/70 px-3.5 py-2 text-center shadow-lg backdrop-blur-md"
            >
              {activeSubtitle.japanese && (
                <p className="font-jp text-[clamp(10px,2.3vw,12px)] font-medium text-[#f8b4c8]">
                  {activeSubtitle.japanese}
                </p>
              )}
              <p className="mt-0.5 text-[clamp(11px,2.6vw,13px)] font-medium leading-snug text-[#fdf6f0]">
                {activeSubtitle.text}
              </p>
            </motion.div>
          ) : (
            <p className="rounded-full bg-[#071327]/55 px-3 py-0.5 text-[clamp(10px,2.2vw,11px)] text-[#cbd5e1]/85 backdrop-blur-sm">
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

      {/* Overlay Controls: Mute, Replay, Fullscreen (landscape mode), Continue */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
        {!videoError && (
          <button
            type="button"
            onClick={handleToggleVideoMute}
            aria-label={videoMuted ? 'Unmute video' : 'Mute video'}
            className="flex min-h-[clamp(36px,5dvh,42px)] cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-[#0d2240]/75 px-3 py-1.5 text-[clamp(11px,2.5vw,13px)] font-semibold text-[#fdf6f0] backdrop-blur-md transition hover:bg-[#0d2240]/95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379]"
          >
            {videoMuted ? (
              <VolumeX className="h-4 w-4 text-[#f8b4c8]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#f6d379]" />
            )}
            <span>{videoMuted ? 'Unmute' : 'Mute'}</span>
          </button>
        )}

        {!videoError && (
          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
            onClick={handleReplay}
            className="flex min-h-[clamp(36px,5dvh,42px)] cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-[#0d2240]/75 px-3.5 py-1.5 text-[clamp(11px,2.5vw,13px)] font-semibold text-[#fdf6f0] backdrop-blur-md transition hover:bg-[#0d2240]/95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f8b4c8]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {scene2.replayButton}
          </motion.button>
        )}

        {mode === 'landscape' && !videoError && (
          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? scene2.exitFullscreenButton : scene2.fullscreenButton}
            className="flex min-h-[clamp(36px,5dvh,42px)] cursor-pointer items-center gap-1.5 rounded-full border border-[#7cb8f7]/45 bg-[#0d2240]/80 px-3.5 py-1.5 text-[clamp(11px,2.5vw,13px)] font-semibold text-[#a5d8ff] backdrop-blur-md transition hover:bg-[#17355f] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7cb8f7]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span>{isFullscreen ? scene2.exitFullscreenButton : scene2.fullscreenButton}</span>
          </button>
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
              className="flex min-h-[clamp(36px,5dvh,42px)] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#f8b4c8]/95 via-[#f497b6]/95 to-[#f6d379]/95 px-4 py-1.5 text-[clamp(11px,2.5vw,13px)] font-bold text-[#071327] shadow-[0_6px_22px_rgba(248,180,200,0.45)] backdrop-blur-md focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {scene2.continueButton}
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  const videoOverlays = (
    <>
      {/* Loading Shimmer Overlay */}
      <AnimatePresence>
        {isLoading && !needsManualPlay && !videoError && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#071327]/70 backdrop-blur-sm"
          >
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#f8b4c8]/30 border-t-[#f6d379]" />
            <p className="mt-2.5 text-xs font-medium text-[#fdf6f0]/85">{scene2.loadingText}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Play-Button Fallback if Autoplay Blocked */}
      <AnimatePresence>
        {needsManualPlay && !videoError && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#071327]/45 px-4 backdrop-blur-[2px]"
          >
            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { scale: 1.06 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
              onClick={handleManualPlay}
              className="flex cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#f8b4c8] to-[#f6d379] px-6 py-3 text-sm font-bold text-[#071327] shadow-[0_8px_30px_rgba(248,180,200,0.5)] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Play className="h-4 w-4 fill-current" />
              {scene2.playFallbackButton}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );

  const mainVideoElement = !videoError ? (
    <video
      ref={videoRef}
      src={assets.rafayelVideo}
      poster={assets.rafayelPoster}
      playsInline
      preload="auto"
      onLoadedMetadata={handleLoadedMetadata}
      onLoadStart={() => setIsLoading(true)}
      onCanPlay={() => setIsLoading(false)}
      onWaiting={() => setIsLoading(true)}
      onPlaying={() => {
        setIsLoading(false);
        setIsPlaying(true);
        setNeedsManualPlay(false);
        syncBackdrop('play');
      }}
      onPause={() => {
        setIsPlaying(false);
        syncBackdrop('pause');
      }}
      onTimeUpdate={(e) => {
        setCurrentTime(e.currentTarget.currentTime);
        syncBackdrop();
      }}
      onEnded={() => {
        setIsPlaying(false);
        setHasEnded(true);
        setShowContinue(true);
        soundEngine.setDuckedForVideo(false);
        if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = setTimeout(() => {
          onComplete?.();
        }, 3200);
      }}
      onError={() => {
        setVideoError(true);
        setIsLoading(false);
        setShowContinue(true);
        soundEngine.setDuckedForVideo(false);
      }}
      style={
        mode === 'pan'
          ? {
              width: `${panLayout.width}px`,
              height: `${panLayout.height}px`,
              maxWidth: 'none',
              position: 'absolute',
              top: 0,
              left: 0,
              objectFit: 'cover',
              willChange: 'transform',
            }
          : undefined
      }
      className={
        mode === 'pan'
          ? 'object-cover select-none'
          : mode === 'blur'
            ? 'max-h-full w-full object-contain shadow-[0_14px_45px_rgba(0,0,0,0.6)] select-none'
            : 'h-full w-full object-contain select-none'
      }
    />
  ) : (
    <div className="relative flex h-full w-full flex-col items-center justify-center p-4">
      <img
        src={assets.rafayelPoster}
        alt="Rafayel holding roses"
        className="absolute inset-0 h-full w-full object-contain opacity-80"
      />
      <div className="relative z-10 max-w-sm rounded-2xl border border-white/15 bg-[#071327]/85 p-4 text-center backdrop-blur-md">
        <p className="text-sm font-semibold text-[#f6d379]">{scene2.videoMissingTitle}</p>
        <p className="mt-1 text-xs leading-relaxed text-[#fdf6f0]/85">
          {scene2.videoMissingMessage}
        </p>
      </div>
    </div>
  );

  return (
    <motion.section
      ref={stageRef}
      key="scene-2"
      data-video-mode={mode}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.55, ease: 'easeOut' }}
      className={`relative z-10 flex h-[100dvh] w-full items-center justify-center overflow-hidden ${
        isDesktop && !isFullBleed ? 'bg-transparent' : 'bg-[#040c1a]'
      }`}
    >
      {/* Frame: full-bleed on phones; centred portrait frame on desktop */}
      <div
        style={
          isFullBleed
            ? { width: '100%', height: '100dvh' }
            : { width: `${frameWidth}px`, height: `${frameHeight}px` }
        }
        className={
          isFullBleed
            ? 'relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#040c1a]'
            : 'relative flex flex-col overflow-hidden rounded-[2rem] border border-white/15 bg-[#040c1a] shadow-[0_24px_80px_rgba(0,0,0,0.75)]'
        }
      >
        {mode === 'blur' ? (
          <>
            {/* Foreground 100dvh layout: Title above, contain video centered, subtitles/controls below */}
            <div className="relative z-10 flex h-full w-full flex-col justify-between">
              <div
                className={`shrink-0 bg-gradient-to-b from-[#040c1a]/88 via-[#071327]/55 to-transparent px-4 pb-4 ${topTitlePadding}`}
              >
                {titleBlock}
              </div>

              <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
                {mainVideoElement}
                {videoOverlays}
              </div>

              <div className="shrink-0 bg-gradient-to-t from-[#040c1a]/92 via-[#071327]/72 to-transparent px-4 pt-5 pb-[calc(var(--safe-bottom)+0.75rem)]">
                {subtitlesAndControls}
              </div>
            </div>

            {/* Heavily blurred & darkened cover video backdrop (placed after in DOM with z-0 so querySelector('video') targets main video) */}
            {!videoError && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
              >
                <video
                  ref={backdropVideoRef}
                  src={assets.rafayelVideo}
                  poster={assets.rafayelPoster}
                  muted
                  playsInline
                  preload="auto"
                  className="h-full w-full scale-115 object-cover blur-2xl"
                />
                <div className="absolute inset-0 bg-[#040c1a]/62" />
              </div>
            )}
          </>
        ) : (
          <>
            {/* Video layer for "pan" (object-fit: cover + translateX) and "landscape" (object-fit: contain) */}
            <div className="relative flex h-full w-full flex-1 items-center justify-center overflow-hidden">
              {mainVideoElement}

              {/* Crisp portrait poster cover in "pan" mode before playback starts */}
              {mode === 'pan' && !isPlaying && currentTime === 0 && !videoError && (
                <img
                  src={assets.rafayelPoster}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 h-full w-full object-cover object-top select-none"
                />
              )}

              {videoOverlays}

              {/* "landscape" mode portrait hint with animated sideways phone icon */}
              {mode === 'landscape' && isPortraitScreen && !videoError && (
                <div className="pointer-events-none absolute top-[calc(var(--safe-top)+var(--header-reserve)+4.5rem)] right-4 left-4 z-30 flex justify-center">
                  <div className="flex items-center gap-2.5 rounded-full border border-[#7cb8f7]/45 bg-[#071327]/80 px-4 py-2 text-xs font-semibold text-[#fdf6f0] shadow-lg backdrop-blur-md">
                    <motion.span
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : { rotate: [0, -90, -90, 0] }
                      }
                      transition={{
                        duration: 2.4,
                        repeat: Infinity,
                        repeatDelay: 0.8,
                        ease: 'easeInOut',
                      }}
                      className="inline-flex text-[#f6d379]"
                    >
                      <Smartphone className="h-4 w-4" />
                    </motion.span>
                    <span>{scene2.landscapeHint}</span>
                  </div>
                </div>
              )}

              {/* Top Title over soft gradient */}
              <div
                className={`pointer-events-none absolute inset-x-0 top-0 z-30 bg-gradient-to-b from-[#040c1a]/88 via-[#071327]/48 to-transparent px-4 pb-8 ${topTitlePadding}`}
              >
                {titleBlock}
              </div>

              {/* Bottom Subtitles + Mute / Replay / Continue over soft gradient */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[#040c1a]/92 via-[#071327]/72 to-transparent px-4 pt-10 pb-[calc(var(--safe-bottom)+0.8rem)]">
                {subtitlesAndControls}
              </div>
            </div>
          </>
        )}
      </div>
    </motion.section>
  );
}

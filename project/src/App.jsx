import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { Volume2, VolumeX, FastForward } from 'lucide-react';
import { CONFIG } from './config';
import { soundEngine } from './utils/soundEngine';
import StageSizeProvider from './components/StageSizeProvider';
import StarfieldBackground from './components/StarfieldBackground';
import Scene1Bears from './components/Scene1Bears';

// Lazy-load heavier scenes so Scene 1 opens instantaneously on mobile
const Scene2Rafayel = lazy(() => import('./components/Scene2Rafayel'));
const Scene3MagicWords = lazy(() => import('./components/Scene3MagicWords'));
const Scene4Letter = lazy(() => import('./components/Scene4Letter'));
const Scene5Finale = lazy(() => import('./components/Scene5Finale'));

const SceneLoader = (
  <div className="scene-stage items-center justify-center">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#f8b4c8]/30 border-t-[#f6d379]" />
  </div>
);

export default function App() {
  const initialParams = useMemo(() => {
    if (typeof window === 'undefined') return { dev: '', scene: 1 };
    const sp = new URLSearchParams(window.location.search);
    const parsedScene = Number(sp.get('scene'));
    return {
      dev: sp.get('dev') || '',
      scene: parsedScene >= 1 && parsedScene <= 5 ? parsedScene : 1,
    };
  }, []);

  const [scene, setScene] = useState(initialParams.scene);
  const [replayNonce, setReplayNonce] = useState(0);
  const [audioState, setAudioState] = useState({
    unlocked: soundEngine.unlocked,
    muted: soundEngine.muted,
  });

  // Enable ?dev=1 quick scene-skip toolbar & ?dev=nobeat to skip Scene 1's 35s sequence
  const isDevMode = initialParams.dev === '1' || initialParams.dev === 'nobeat';
  const skipBeat = initialParams.dev === 'nobeat';

  useEffect(() => {
    return soundEngine.subscribe(setAudioState);
  }, []);

  // Preload bear cutouts, bonk animation frames, princess-day finale & Rafayel assets quietly
  useEffect(() => {
    const imageUrls = [
      CONFIG.assets.lisanthBear,
      CONFIG.assets.subiBear,
      CONFIG.assets.bonkWebp,
      CONFIG.assets.bonkStill,
      CONFIG.assets.princessDay,
      CONFIG.assets.rafayelPoster,
    ];
    imageUrls.forEach((src) => {
      if (!src) return;
      const img = new Image();
      img.src = src;
    });

    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'video';
    link.href = CONFIG.assets.rafayelVideo;
    document.head.appendChild(link);

    return () => {
      if (link.parentNode) link.parentNode.removeChild(link);
    };
  }, []);

  const handleToggleSound = () => {
    soundEngine.toggleMute();
  };

  const handleReplayFromStart = () => {
    soundEngine.setDuckedForVideo(false);
    soundEngine.setMusicVolume(CONFIG.audio.musicVolume);
    setReplayNonce((n) => n + 1);
    setScene(1);
  };

  const bgVariant = scene >= 2 ? 'ocean-sakura' : 'night';

  return (
    <MotionConfig reducedMotion="user">
      <StageSizeProvider>
        <StarfieldBackground variant={bgVariant} />

        {/* Top Bar: Subtle Header Tag & Global Sound Toggle */}
        <header className="safe-top pointer-events-none fixed z-40 flex items-center justify-between gap-2">
          <div className="pointer-events-auto max-w-[72vw] truncate rounded-full border border-white/10 bg-[#071327]/55 px-[clamp(0.65rem,2vw,0.9rem)] py-[clamp(0.28rem,0.8dvh,0.4rem)] text-[clamp(10px,2.5vw,12px)] font-medium text-[#f8b4c8]/90 backdrop-blur-md">
            <span className="font-jp">{CONFIG.recipient.headerTag}</span>
          </div>

          <button
            type="button"
            onClick={handleToggleSound}
            title={
              audioState.muted
                ? CONFIG.audio.musicTooltipOff
                : CONFIG.audio.musicTooltipOn
            }
            aria-label={
              audioState.muted ? CONFIG.audio.unmuteLabel : CONFIG.audio.muteLabel
            }
            className="pointer-events-auto flex min-h-[clamp(34px,5.2dvh,42px)] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-[#0d2240]/75 px-[clamp(0.6rem,2vw,0.9rem)] py-1.5 text-[clamp(11px,2.2vw,12px)] font-semibold text-[#fdf6f0] shadow-lg backdrop-blur-md transition hover:border-[#f8b4c8]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379]"
          >
            {audioState.muted ? (
              <>
                <VolumeX className="h-4 w-4 text-[#f8b4c8]" />
                <span className="hidden sm:inline">{CONFIG.audio.muteLabel}</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-[#f6d379]" />
                <span className="hidden sm:inline">{CONFIG.audio.unmuteLabel}</span>
              </>
            )}
          </button>
        </header>

        {/* Dev Quick-Jump Bar (?dev=1) */}
        {isDevMode && (
          <nav
            aria-label="Developer scene switcher"
            className="safe-bottom fixed left-1/2 z-50 flex max-w-[96vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-2xl border border-[#f6d379]/40 bg-[#071327]/92 px-2.5 py-1.5 shadow-xl backdrop-blur-md"
          >
            <span className="mr-1 flex items-center gap-1 text-[10px] font-bold tracking-wider text-[#f6d379] uppercase">
              <FastForward className="h-3 w-3" />
              {CONFIG.ui.devBadgeLabel}
            </span>
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  soundEngine.unlockAndStartMusic();
                  soundEngine.setDuckedForVideo(false);
                  setScene(num);
                }}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  scene === num
                    ? 'bg-[#f8b4c8] text-[#071327]'
                    : 'bg-white/10 text-[#fdf6f0] hover:bg-white/20'
                }`}
              >
                {num}. {CONFIG.ui.sceneNames[num]}
              </button>
            ))}
          </nav>
        )}

        {/* Main 5-Scene Flow */}
        <main className="relative z-10 flex min-h-0 w-full flex-1 flex-col overflow-hidden">
          <AnimatePresence mode="wait">
            {scene === 1 && (
              <Scene1Bears
                key={`s1-${replayNonce}`}
                skipBeat={skipBeat}
                onComplete={() => setScene(2)}
              />
            )}

            {scene === 2 && (
              <Suspense key="s2-wrap" fallback={SceneLoader}>
                <Scene2Rafayel
                  key={`s2-${replayNonce}`}
                  globalMuted={audioState.muted}
                  onComplete={() => setScene(3)}
                />
              </Suspense>
            )}

            {scene === 3 && (
              <Suspense key="s3-wrap" fallback={SceneLoader}>
                <Scene3MagicWords
                  key={`s3-${replayNonce}`}
                  onComplete={() => setScene(4)}
                />
              </Suspense>
            )}

            {scene === 4 && (
              <Suspense key="s4-wrap" fallback={SceneLoader}>
                <Scene4Letter
                  key={`s4-${replayNonce}`}
                  onComplete={() => setScene(5)}
                />
              </Suspense>
            )}

            {scene === 5 && (
              <Suspense key="s5-wrap" fallback={SceneLoader}>
                <Scene5Finale
                  key={`s5-${replayNonce}`}
                  onReplay={handleReplayFromStart}
                />
              </Suspense>
            )}
          </AnimatePresence>
        </main>
      </StageSizeProvider>
    </MotionConfig>
  );
}

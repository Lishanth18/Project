import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { Volume2, VolumeX, FastForward } from 'lucide-react';
import { CONFIG } from './config';
import { soundEngine } from './utils/soundEngine';
import StarfieldBackground from './components/StarfieldBackground';
import Scene1Bears from './components/Scene1Bears';

// Lazy-load heavier scenes so Scene 1 opens instantaneously on mobile
const Scene2Rafayel = lazy(() => import('./components/Scene2Rafayel'));
const Scene3CatchStars = lazy(() => import('./components/Scene3CatchStars'));
const Scene4Letter = lazy(() => import('./components/Scene4Letter'));
const Scene5Finale = lazy(() => import('./components/Scene5Finale'));

const SceneLoader = (
  <div className="flex min-h-[100dvh] items-center justify-center">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#f8b4c8]/30 border-t-[#f6d379]" />
  </div>
);

export default function App() {
  const [scene, setScene] = useState(1);
  const [replayNonce, setReplayNonce] = useState(0);
  const [audioState, setAudioState] = useState({
    unlocked: soundEngine.unlocked,
    muted: soundEngine.muted,
  });

  // Enable ?dev=1 quick scene-skip toolbar & ?dev=nobeat to skip Scene 1's 35s sequence
  const devParam = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('dev') || '';
  }, []);
  const isDevMode = devParam === '1' || devParam === 'nobeat';
  const skipBeat = devParam === 'nobeat';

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
      <div className="relative min-h-[100dvh] w-full overflow-hidden text-[#fdf6f0]">
        <StarfieldBackground variant={bgVariant} />

        {/* Top Bar: Subtle Header Tag & Global Sound Toggle */}
        <header className="safe-top fixed right-4 left-4 z-40 flex items-center justify-between pointer-events-none">
          <div className="pointer-events-auto rounded-full border border-white/10 bg-[#071327]/55 px-3.5 py-1.5 text-[11px] font-medium text-[#f8b4c8]/90 backdrop-blur-md">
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
            className="pointer-events-auto flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-[#0d2240]/75 px-3.5 py-2 text-xs font-semibold text-[#fdf6f0] shadow-lg backdrop-blur-md transition hover:border-[#f8b4c8]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379]"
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
        <main className="relative z-10 w-full">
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
                <Scene3CatchStars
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
      </div>
    </MotionConfig>
  );
}

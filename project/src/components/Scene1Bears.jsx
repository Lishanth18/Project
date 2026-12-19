import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from 'framer-motion';
import confetti from 'canvas-confetti';
import { Sparkles } from 'lucide-react';
import { BONK_DURATION_MS, BONK_LOOP_MS, CONFIG } from '../config';
import { soundEngine } from '../utils/soundEngine';
import { getFittedScale, useStageSize } from '../hooks/useStageSize';

function rectsOverlap(a, b, pad = 16) {
  return !(
    a.right + pad < b.left ||
    a.left - pad > b.right ||
    a.bottom + pad < b.top ||
    a.top - pad > b.bottom
  );
}

/**
 * Typewriter speech helper for the scolding sequence captions.
 */
function TypedLine({ text, speedMs = 26, reducedMotion = false }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (reducedMotion) return undefined;
    let idx = 0;
    const id = setInterval(() => {
      idx += 1;
      setCount(idx);
      if (idx >= text.length) clearInterval(id);
    }, speedMs);
    return () => clearInterval(id);
  }, [reducedMotion, speedMs, text]);

  const shown = reducedMotion ? text : text.slice(0, count);

  return (
    <span>
      {shown}
      {!reducedMotion && shown.length < text.length && (
        <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-[#d94f7a] align-middle" />
      )}
    </span>
  );
}

function AngryPandaCrop({ sizeClass = 'h-9 w-9', withSteam = true, reducedMotion = false }) {
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center ${sizeClass}`}>
      <span className="relative block h-full w-full overflow-hidden rounded-full border-2 border-[#e06c93]/65 bg-[#fff5f8] shadow-md">
        <img
          src={CONFIG.assets.bonkStill}
          alt="Angry Subi"
          draggable={false}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '232%',
            height: '232%',
            maxWidth: 'none',
            transform: 'translate(-32%, -6%)',
          }}
          className="object-contain select-none"
        />
      </span>
      {withSteam && (
        <motion.span
          aria-hidden="true"
          animate={
            reducedMotion
              ? { opacity: 0.85 }
              : { y: [0, -8, 0], x: [0, 3, 0], opacity: [0.55, 1, 0.55], scale: [0.9, 1.18, 0.9] }
          }
          transition={{ duration: 1.0, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-2 -right-2 text-xs leading-none"
        >
          💨
        </motion.span>
      )}
    </span>
  );
}

/**
 * Scene 1: Opening Bear Stage + Full-Screen "No" Scolding Sequence
 * - Loops bonk.webp (960ms) up to BONK_DURATION_MS (default 9000ms, capped <= 30000ms) with shake,
 *   "BONK!" pop, soft thud, bump counter, and changing captions.
 * - End: swaps to bonk-still.png with circling stars and large "Try again 😤" button.
 * - Skipped on reduced motion (shows only bonk-still.png + "Try again" button).
 */
export default function Scene1Bears({ onComplete, skipBeat = false }) {
  const prefersReducedMotion = useReducedMotion();
  const stage = useStageSize();
  const { scene1, bears, assets, recipient } = CONFIG;
  const { scoldScene } = scene1;
  const loopMs = scene1.bonkLoopMs || BONK_LOOP_MS;
  const maxBonkDurationMs = Math.min(30000, Math.max(2000, scene1.bonkDurationMs || BONK_DURATION_MS || 9000));

  // 'idle' | 'scolding' | 'celebrating'
  const [mode, setMode] = useState('idle');
  // 'bonking' | 'still'
  const [scoldPhase, setScoldPhase] = useState('bonking');
  const [hasPlayedSequence, setHasPlayedSequence] = useState(Boolean(skipBeat));

  // Scolding sequence live state
  const [bumpCount, setBumpCount] = useState(0);
  const [bonkPopId, setBonkPopId] = useState(0);
  const [scoldShake, setScoldShake] = useState(false);
  const [captionIndex, setCaptionIndex] = useState(0);

  // Runaway "No" button state
  const [runawayPos, setRunawayPos] = useState(null);
  const [dodgeCount, setDodgeCount] = useState(0);
  const [trailGhost, setTrailGhost] = useState(null);
  const [bearsGiggling, setBearsGiggling] = useState(false);
  const [dodgeBannerLine, setDodgeBannerLine] = useState('');
  const [easterEggMsg, setEasterEggMsg] = useState('');
  const [pokeIndex, setPokeIndex] = useState(0);

  const yesBtnRef = useRef(null);
  const noBtnRef = useRef(null);
  const bubbleRef = useRef(null);
  const bearsStageRef = useRef(null);
  const lastDodgeTimeRef = useRef(0);
  const timersRef = useRef([]);
  const intervalsRef = useRef([]);
  const giggleTimerRef = useRef(null);
  const easterTimerRef = useRef(null);

  const noX = useMotionValue(0);
  const noY = useMotionValue(0);
  const noScale = useMotionValue(1);

  const clearSequenceTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    intervalsRef.current.forEach((id) => clearInterval(id));
    intervalsRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearSequenceTimers();
      if (giggleTimerRef.current) clearTimeout(giggleTimerRef.current);
      if (easterTimerRef.current) clearTimeout(easterTimerRef.current);
    };
  }, [clearSequenceTimers]);

  // Ambient floating hearts for both opening stage & scolding scene
  const floatingHearts = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        left: `${6 + ((i * 7.1) % 88)}%`,
        delay: (i * 0.45) % 4,
        duration: 5.5 + (i % 4) * 1.1,
        size: 13 + (i % 3) * 4,
        char: i % 3 === 0 ? '♡' : i % 3 === 1 ? '💗' : '✨',
      })),
    []
  );

  // Honey-jar props placed around the scolding scene floor
  const honeyJars = useMemo(
    () => [
      { id: 'jar-l', side: 'left', rotate: -10, label: '🍯', caption: 'Sweet Honey' },
      { id: 'jar-r', side: 'right', rotate: 8, label: '🍯', caption: 'Peace Jar' },
    ],
    []
  );

  const handleBearTap = (bearName) => {
    if (mode !== 'idle') return;
    soundEngine.unlockAndStartMusic();
    soundEngine.playPop();

    const lines = bears.pokeLinesOrder;
    const msg = lines[pokeIndex % lines.length];
    setPokeIndex((prev) => prev + 1);
    setEasterEggMsg(msg.includes(':') ? msg : `${bearName}: ${msg}`);

    if (easterTimerRef.current) clearTimeout(easterTimerRef.current);
    easterTimerRef.current = setTimeout(() => setEasterEggMsg(''), 3200);
  };

  // ==================== RUNAWAY "NO" BUTTON ====================
  const findSafePosition = useCallback((pointerX, pointerY, currentRect) => {
    const vw = stage.width || window.innerWidth;
    const vh = stage.height || window.innerHeight;
    const btnW = currentRect ? currentRect.width : 108;
    const btnH = currentRect ? currentRect.height : 48;

    const minX = 14;
    const maxX = Math.max(minX + 10, vw - btnW - 14);
    const minY = Math.max(64, vh * 0.09);
    const maxY = Math.max(minY + 10, vh - btnH - 22);

    const forbidden = [
      yesBtnRef.current?.getBoundingClientRect(),
      bubbleRef.current?.getBoundingClientRect(),
      bearsStageRef.current?.getBoundingClientRect(),
    ].filter(Boolean);

    let bestCandidate = null;
    let bestScore = -Infinity;

    for (let i = 0; i < 60; i += 1) {
      const cx = minX + Math.random() * (maxX - minX);
      const cy = minY + Math.random() * (maxY - minY);
      const candidateRect = {
        left: cx,
        top: cy,
        right: cx + btnW,
        bottom: cy + btnH,
      };

      if (forbidden.some((r) => rectsOverlap(candidateRect, r, 16))) continue;

      const centerX = cx + btnW / 2;
      const centerY = cy + btnH / 2;
      const distFromPointer =
        pointerX != null && pointerY != null
          ? Math.hypot(centerX - pointerX, centerY - pointerY)
          : 200;
      const distFromOld = currentRect
        ? Math.hypot(cx - currentRect.left, cy - currentRect.top)
        : 150;

      if (distFromOld < 65) continue;

      const score = distFromPointer + Math.min(distFromOld, 180) * 0.35;
      if (distFromPointer >= 125) {
        return { x: Math.round(cx), y: Math.round(cy) };
      }
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = { x: Math.round(cx), y: Math.round(cy) };
      }
    }

    if (bestCandidate) return bestCandidate;

    const fallbackX = pointerX != null && pointerX < vw / 2 ? maxX : minX;
    const fallbackY = pointerY != null && pointerY < vh / 2 ? maxY : minY;
    return { x: Math.round(fallbackX), y: Math.round(fallbackY) };
  }, [stage.height, stage.width]);

  const triggerDodge = useCallback(
    (pointerX, pointerY) => {
      if (!hasPlayedSequence || mode !== 'idle') return;
      const now = Date.now();
      if (now - lastDodgeTimeRef.current < 130) return;
      lastDodgeTimeRef.current = now;

      const btnRect = noBtnRef.current?.getBoundingClientRect();
      if (btnRect) {
        if (!runawayPos) {
          noX.set(btnRect.left);
          noY.set(btnRect.top);
        }
        setTrailGhost({
          id: now,
          x: btnRect.left + btnRect.width / 2,
          y: btnRect.top + btnRect.height / 2,
        });
      }

      const nextPos = findSafePosition(pointerX, pointerY, btnRect);
      setRunawayPos(nextPos);
      const springCfg = { type: 'spring', stiffness: 420, damping: 22, mass: 0.7 };
      animate(noX, nextPos.x, springCfg);
      animate(noY, nextPos.y, springCfg);
      noScale.set(1.1);
      animate(noScale, 1, { type: 'spring', stiffness: 360, damping: 16 });

      setDodgeCount((prev) => {
        const next = prev + 1;
        const lines = scene1.dodgeLinesOrder;
        setDodgeBannerLine(lines[(next - 1) % lines.length]);
        return next;
      });

      soundEngine.playPop();
      setBearsGiggling(true);
      if (giggleTimerRef.current) clearTimeout(giggleTimerRef.current);
      giggleTimerRef.current = setTimeout(() => setBearsGiggling(false), 1400);
    },
    [findSafePosition, hasPlayedSequence, mode, noScale, noX, noY, runawayPos, scene1.dodgeLinesOrder]
  );

  // Proximity detection (~80px) for mouse AND touch once runaway mode is active
  useEffect(() => {
    if (!hasPlayedSequence || mode !== 'idle') return undefined;

    const checkProximity = (clientX, clientY) => {
      const btn = noBtnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const nearestX = Math.max(rect.left, Math.min(clientX, rect.right));
      const nearestY = Math.max(rect.top, Math.min(clientY, rect.bottom));
      if (Math.hypot(clientX - nearestX, clientY - nearestY) < 82) {
        triggerDodge(clientX, clientY);
      }
    };

    const onPointerMove = (e) => checkProximity(e.clientX, e.clientY);
    const onTouch = (e) => {
      if (e.touches?.[0]) checkProximity(e.touches[0].clientX, e.touches[0].clientY);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('touchmove', onTouch);
    };
  }, [hasPlayedSequence, mode, triggerDodge]);

  useEffect(() => {
    if (!runawayPos) return undefined;
    const onResize = () => {
      const btnRect = noBtnRef.current?.getBoundingClientRect();
      const clamped = findSafePosition(null, null, btnRect);
      setRunawayPos(clamped);
      noX.set(clamped.x);
      noY.set(clamped.y);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [findSafePosition, noX, noY, runawayPos]);

  // ==================== FULL-SCREEN "NO" SCOLDING SEQUENCE ====================
  const startScoldingSequence = () => {
    clearSequenceTimers();
    setEasterEggMsg('');
    setMode('scolding');
    setScoldShake(false);
    setCaptionIndex(0);

    if (prefersReducedMotion) {
      // Skipped on reduced motion: show only bonk-still.png and Try again button
      setBumpCount(1);
      setBonkPopId(0);
      setScoldPhase('still');
      return;
    }

    setScoldPhase('bonking');
    setBumpCount(0);
    setBonkPopId(0);

    const scheduleTimer = (ms, fn) => {
      const id = setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    const triggerBonkImpact = () => {
      setBumpCount((c) => c + 1);
      setBonkPopId((id) => id + 1);
      setScoldShake(true);
      soundEngine.playThud();
      soundEngine.playBonk(0.65);
      scheduleTimer(240, () => setScoldShake(false));
    };

    // Start looping bonk.webp immediately every BONK_LOOP_MS (960ms)
    triggerBonkImpact();
    const bonkIntervalId = setInterval(triggerBonkImpact, loopMs);
    intervalsRef.current.push(bonkIntervalId);

    // Cycle captions evenly across the bonk duration
    const captions = scoldScene.captionsOrder || [];
    if (captions.length > 1) {
      const stepMs = Math.floor(maxBonkDurationMs / captions.length);
      for (let i = 1; i < captions.length; i += 1) {
        scheduleTimer(i * stepMs, () => {
          setCaptionIndex(i);
        });
      }
    }

    // At maxBonkDurationMs (default 9000ms, never > 30000ms): stop bonking, show still + stars + Try again button
    scheduleTimer(maxBonkDurationMs, () => {
      clearInterval(bonkIntervalId);
      clearSequenceTimers();
      setScoldShake(false);
      setScoldPhase('still');
      soundEngine.playSparkle();
    });
  };

  const handleTryAgainFromBonk = () => {
    clearSequenceTimers();
    soundEngine.playPop();
    setScoldShake(false);
    setMode('idle');
    setHasPlayedSequence(true);
  };

  const handleNoClick = (e) => {
    if (mode !== 'idle') return;
    if (hasPlayedSequence) {
      e.preventDefault();
      triggerDodge(e.clientX, e.clientY);
      return;
    }
    soundEngine.unlockAndStartMusic();
    startScoldingSequence();
  };

  const handleYesClick = () => {
    if (mode !== 'idle') return;
    clearSequenceTimers();
    soundEngine.unlockAndStartMusic();
    soundEngine.playSparkle();
    setEasterEggMsg('');
    setDodgeBannerLine('');
    setMode('celebrating');

    if (!prefersReducedMotion) {
      confetti({
        particleCount: 110,
        spread: 86,
        origin: { y: 0.62 },
        colors: ['#f8b4c8', '#f6d379', '#ff9ec4', '#fdf6f0'],
      });
    }

    const id = setTimeout(() => {
      onComplete?.();
    }, 1500);
    timersRef.current.push(id);
  };

  // ==================== OPENING STAGE DIALOGUE ====================
  let speakerName = bears.lisanth.name;
  let bubbleMain = scene1.question;
  let bubbleSub = scene1.japaneseSub;

  if (mode === 'celebrating') {
    speakerName = `${bears.lisanth.name} & ${bears.subi.name}`;
    bubbleMain = scene1.yesReaction.celebrationLine;
    bubbleSub = recipient.headerTag;
  } else if (dodgeBannerLine) {
    speakerName = bearsGiggling
      ? `${bears.lisanth.name} & ${bears.subi.name} 🤭`
      : `${bears.lisanth.name} & ${bears.subi.name}`;
    bubbleMain = scene1.question;
    bubbleSub = dodgeBannerLine;
  } else if (hasPlayedSequence) {
    speakerName = bears.subi.name;
    bubbleMain = scoldScene.finalPromptLine;
    bubbleSub = scene1.japaneseSub;
  }

  // Yes button grows slightly with each dodge after scolding
  const yesGrowthScale = hasPlayedSequence
    ? Math.min(1.48, 1.06 + dodgeCount * 0.055)
    : 1;

  const buttonsDisabled = mode !== 'idle';

  // Scolding scene active caption
  let scoldCaptionText =
    scoldScene.captionsOrder[captionIndex] || scoldScene.captionsOrder[0];

  if (scoldPhase === 'still') {
    scoldCaptionText = prefersReducedMotion
      ? scoldScene.reducedMotionCaption
      : scoldScene.stillCaption;
  }

  // Scale character sizes & layout from the single ResizeObserver-measured stage size
  const isShortLandscape = stage.isLandscape && stage.isShort;
  const scoldScale = getFittedScale(stage, 440, 560, 0.5);
  const lisanthHeightPx = Math.round(
    Math.min(176, Math.max(76, stage.availHeight * (isShortLandscape ? 0.42 : 0.24)))
  );
  const subiHeightPx = Math.round(
    Math.min(192, Math.max(84, stage.availHeight * (isShortLandscape ? 0.46 : 0.27)))
  );

  const actionButtonsNode = (
    <div
      className={`relative z-20 flex items-center justify-center ${
        isShortLandscape
          ? 'mt-1 gap-3'
          : 'mt-[clamp(0.35rem,1.2dvh,0.75rem)] gap-[clamp(0.75rem,3vw,1.25rem)]'
      }`}
    >
      <motion.button
        ref={yesBtnRef}
        type="button"
        disabled={buttonsDisabled}
        onClick={handleYesClick}
        animate={
          hasPlayedSequence && mode === 'idle' && !prefersReducedMotion
            ? {
                scale: [yesGrowthScale, yesGrowthScale * 1.06, yesGrowthScale],
                boxShadow: [
                  '0 8px 28px rgba(248,180,200,0.55)',
                  '0 12px 46px rgba(246,211,121,0.95)',
                  '0 8px 28px rgba(248,180,200,0.55)',
                ],
              }
            : { scale: yesGrowthScale }
        }
        transition={{
          duration: 1.7,
          repeat: hasPlayedSequence && !prefersReducedMotion ? Infinity : 0,
          ease: 'easeInOut',
        }}
        whileHover={
          prefersReducedMotion ? undefined : { scale: yesGrowthScale * 1.06 }
        }
        whileTap={
          prefersReducedMotion ? undefined : { scale: yesGrowthScale * 0.94 }
        }
        className="relative z-20 min-h-[clamp(42px,6.2dvh,52px)] min-w-[clamp(116px,30vw,148px)] cursor-pointer rounded-full bg-gradient-to-r from-[#f8b4c8] via-[#f497b6] to-[#f6d379] px-[clamp(1rem,4vw,1.75rem)] py-[clamp(0.45rem,1.2dvh,0.75rem)] text-[clamp(0.875rem,3vw,1rem)] font-extrabold text-[#071327] shadow-[0_8px_28px_rgba(248,180,200,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379] disabled:cursor-not-allowed disabled:opacity-45"
      >
        {scene1.yesButton}
      </motion.button>

      {runawayPos && (
        <div
          aria-hidden="true"
          className={isShortLandscape ? 'h-[42px] w-[96px]' : 'h-[46px] w-[104px] sm:hidden'}
        />
      )}

      <motion.button
        ref={noBtnRef}
        type="button"
        disabled={buttonsDisabled}
        aria-disabled={hasPlayedSequence}
        tabIndex={hasPlayedSequence ? -1 : 0}
        onClick={handleNoClick}
        onPointerEnter={(e) => {
          if (hasPlayedSequence) triggerDodge(e.clientX, e.clientY);
        }}
        onPointerDown={(e) => {
          if (hasPlayedSequence) {
            e.preventDefault();
            e.stopPropagation();
            triggerDodge(e.clientX, e.clientY);
          }
        }}
        onTouchStart={(e) => {
          if (hasPlayedSequence) {
            e.preventDefault();
            e.stopPropagation();
            const t = e.touches?.[0];
            triggerDodge(t?.clientX, t?.clientY);
          }
        }}
        style={
          runawayPos
            ? {
                position: 'fixed',
                left: 0,
                top: 0,
                zIndex: 35,
                touchAction: 'none',
                x: noX,
                y: noY,
                scale: noScale,
              }
            : {
                position: 'relative',
                zIndex: 20,
              }
        }
        className="min-h-[clamp(42px,6.2dvh,50px)] min-w-[clamp(92px,24vw,112px)] cursor-pointer rounded-full border border-white/30 bg-[#1b1f44]/85 px-[clamp(0.95rem,3.5vw,1.5rem)] py-[clamp(0.45rem,1.2dvh,0.75rem)] text-[clamp(0.875rem,3vw,1rem)] font-semibold text-[#fdf6f0] shadow-lg backdrop-blur-md transition-colors hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f8b4c8] disabled:cursor-not-allowed disabled:opacity-45"
      >
        {runawayPos && (
          <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#f8b4c8]/95 px-2 py-0.5 text-[10px] font-bold text-[#071327] shadow">
            {scene1.dodgeBadgeText} ✨
          </span>
        )}
        {scene1.noButton}
      </motion.button>
    </div>
  );

  return (
    <>
      {/* ===================== SCENE 1: OPENING STAGE ===================== */}
      <motion.section
        key="scene-1"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.55 }}
        className="scene-stage relative z-10 items-center justify-center"
      >
        {/* Ambient Soft Pink Halo & Floating Hearts */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 54%, rgba(255, 200, 221, 0.24) 0%, rgba(248, 180, 200, 0.09) 45%, transparent 74%)',
          }}
        />
        {!prefersReducedMotion && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {floatingHearts.map((h) => (
              <motion.span
                key={`s1-heart-${h.id}`}
                initial={{ y: '105dvh', opacity: 0 }}
                animate={{
                  y: '-10dvh',
                  opacity: [0, 0.7, 0.7, 0],
                  x: [0, h.id % 2 === 0 ? 14 : -14, 0],
                }}
                transition={{
                  duration: h.duration,
                  delay: h.delay,
                  repeat: Infinity,
                  ease: 'linear',
                }}
                style={{ left: h.left, fontSize: h.size }}
                className="absolute text-[#ffb3cc]"
              >
                {h.char}
              </motion.span>
            ))}
          </div>
        )}

        <div
          className={`relative z-10 flex w-full items-center justify-center ${
            isShortLandscape
              ? 'max-w-3xl flex-row gap-[clamp(0.75rem,3vw,1.75rem)]'
              : 'max-w-md flex-col'
          }`}
        >
          {/* Left / Top Column: Eyebrow + Speech Bubble (+ Buttons on short landscape) */}
          <div
            className={`flex flex-col items-center ${
              isShortLandscape ? 'w-[52%] min-w-0' : 'w-full'
            }`}
          >
            {/* Top Eyebrow */}
            <motion.p
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="relative z-10 mb-[clamp(0.35rem,1.2dvh,0.75rem)] rounded-full border border-[#ffd6e4]/35 bg-[#ffd6e4]/10 px-[clamp(0.65rem,2.5vw,1rem)] py-[clamp(0.2rem,0.6dvh,0.3rem)] text-[clamp(10px,2.4vw,12px)] font-semibold tracking-wider text-[#f6d379] uppercase backdrop-blur-md"
            >
              {scene1.eyebrow}
            </motion.p>

            {/* Speech Bubble */}
            <motion.div
              ref={bubbleRef}
              layout
              className="relative z-10 mb-[clamp(0.5rem,1.8dvh,1.15rem)] w-full rounded-3xl border border-[#ffd6e4]/45 bg-[#241c3c]/85 px-[clamp(0.85rem,3.5vw,1.5rem)] py-[clamp(0.6rem,1.6dvh,1.1rem)] text-center shadow-[0_14px_40px_rgba(0,0,0,0.4)] backdrop-blur-xl"
            >
              <span className="mb-0.5 inline-block text-[clamp(10px,2.2vw,11px)] font-bold tracking-widest text-[#f8b4c8] uppercase">
                {speakerName}
              </span>

              <AnimatePresence mode="wait">
                <motion.div
                  key={`${mode}-${dodgeCount}-${hasPlayedSequence}`}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                >
                  <h1 className="font-display text-[clamp(0.95rem,3.5vw,1.45rem)] font-bold leading-snug text-[#fdf6f0]">
                    {bubbleMain}
                  </h1>
                  {bubbleSub && (
                    <p
                      className={`mt-1 text-[clamp(0.72rem,2.5vw,0.9rem)] ${
                        dodgeBannerLine
                          ? 'font-semibold text-[#f6d379]'
                          : 'font-jp text-[#f8b4c8]/90'
                      }`}
                    >
                      {bubbleSub}
                    </p>
                  )}
                </motion.div>
              </AnimatePresence>

              {!isShortLandscape && (
                <div
                  aria-hidden="true"
                  className="absolute -bottom-2.5 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-r border-b border-[#ffd6e4]/45 bg-[#241c3c]"
                />
              )}
            </motion.div>

            {/* On short landscape screens, place buttons under speech bubble */}
            {isShortLandscape && actionButtonsNode}
          </div>

          {/* Right / Middle Column: Soft Pink Stage with Lisanth & Subi Cutouts */}
          <div className={`flex flex-col items-center ${isShortLandscape ? 'w-[48%] min-w-0' : 'w-full'}`}>
            <div
              ref={bearsStageRef}
              className="relative z-10 my-0.5 flex w-full flex-col items-center rounded-[clamp(1.4rem,4vw,2.2rem)] border border-[#ffd6e4]/55 bg-gradient-to-b from-[#fff1f6]/95 via-[#ffdce9]/95 to-[#f8bfd4]/95 px-[clamp(0.75rem,3vw,1.25rem)] pt-[clamp(0.65rem,2dvh,1.5rem)] pb-[clamp(0.55rem,1.6dvh,1.25rem)] shadow-[0_22px_55px_rgba(248,180,200,0.32)]"
            >
              {/* Tiny twinkling sparkles around the bears */}
              {!prefersReducedMotion && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[clamp(1.4rem,4vw,2.2rem)]">
                  {[
                    { left: '10%', top: '14%', delay: 0 },
                    { left: '88%', top: '16%', delay: 0.7 },
                    { left: '50%', top: '8%', delay: 1.2 },
                    { left: '16%', top: '76%', delay: 1.7 },
                    { left: '84%', top: '72%', delay: 0.4 },
                  ].map((sp, i) => (
                    <motion.span
                      key={i}
                      animate={{ opacity: [0.2, 1, 0.2], scale: [0.7, 1.2, 0.7] }}
                      transition={{ duration: 2.2, delay: sp.delay, repeat: Infinity }}
                      style={{ left: sp.left, top: sp.top }}
                      className="absolute text-xs text-[#e06c93]"
                    >
                      ✦
                    </motion.span>
                  ))}
                </div>
              )}

              {/* Soft Pink Floor Platform */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-6 bottom-6 left-6 h-8 rounded-[100%] bg-[#e89bb7]/40 blur-md"
              />

              <div className="relative flex items-end justify-center gap-[clamp(0.5rem,3vw,1.75rem)]">
                {/* Lisanth (Brown Bear - Left) */}
                <motion.button
                  type="button"
                  onClick={() => handleBearTap(bears.lisanth.name)}
                  aria-label={`Tap ${bears.lisanth.name}`}
                  animate={
                    mode === 'celebrating'
                      ? { y: -14, scale: 1.06, rotate: -4 }
                      : prefersReducedMotion
                        ? undefined
                        : {
                            y: [0, -6, 0],
                            scale: [1, 1.022, 1],
                          }
                  }
                  transition={
                    mode === 'celebrating'
                      ? { duration: 0.45 }
                      : { duration: 3.1, repeat: Infinity, ease: 'easeInOut' }
                  }
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                  className="group relative flex cursor-pointer flex-col items-center focus:outline-none"
                >
                  <img
                    src={assets.lisanthBear}
                    alt={`${bears.lisanth.name} the brown bear`}
                    draggable={false}
                    style={{ height: `${lisanthHeightPx}px` }}
                    className="w-auto max-w-[38vw] object-contain drop-shadow-[0_10px_14px_rgba(125,65,85,0.22)] select-none"
                  />
                  {/* Soft floor shadow */}
                  <div
                    aria-hidden="true"
                    className="-mt-1.5 h-2.5 w-20 rounded-[100%] bg-[#a85c77]/30 blur-[2px]"
                  />
                  {/* Cute Name Tag */}
                  <span
                    style={{
                      backgroundColor: bears.lisanth.tagBg,
                      borderColor: bears.lisanth.tagBorder,
                      color: bears.lisanth.tagText,
                    }}
                    className="mt-1 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[clamp(10px,2.2vw,12px)] font-bold shadow-sm transition group-hover:scale-105"
                  >
                    <span>🐻</span>
                    <span>{bears.lisanth.name}</span>
                  </span>
                </motion.button>

                {/* Subi (White Panda - Right, extra excited bounce!) */}
                <motion.button
                  type="button"
                  onClick={() => handleBearTap(bears.subi.name)}
                  aria-label={`Tap ${bears.subi.name}`}
                  animate={
                    mode === 'celebrating'
                      ? { y: -18, scale: 1.08, rotate: 5 }
                      : prefersReducedMotion
                        ? undefined
                        : {
                            y: [0, -10, 0],
                            scale: [1, 1.035, 1],
                            rotate: [0, 1.8, -1.2, 0],
                          }
                  }
                  transition={
                    mode === 'celebrating'
                      ? { duration: 0.45 }
                      : { duration: 2.3, repeat: Infinity, ease: 'easeInOut' }
                  }
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                  className="group relative flex cursor-pointer flex-col items-center focus:outline-none"
                >
                  <img
                    src={assets.subiBear}
                    alt={`${bears.subi.name} the white panda`}
                    draggable={false}
                    style={{ height: `${subiHeightPx}px` }}
                    className="w-auto max-w-[38vw] object-contain drop-shadow-[0_10px_14px_rgba(125,65,85,0.22)] select-none"
                  />
                  {/* Soft floor shadow */}
                  <div
                    aria-hidden="true"
                    className="-mt-1.5 h-2.5 w-20 rounded-[100%] bg-[#a85c77]/30 blur-[2px]"
                  />
                  {/* Cute Name Tag */}
                  <span
                    style={{
                      backgroundColor: bears.subi.tagBg,
                      borderColor: bears.subi.tagBorder,
                      color: bears.subi.tagText,
                    }}
                    className="mt-1 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[clamp(10px,2.2vw,12px)] font-bold shadow-sm transition group-hover:scale-105"
                  >
                    <span>🐼</span>
                    <span>{bears.subi.name}</span>
                  </span>
                </motion.button>
              </div>
            </div>

            {/* Easter egg toast when tapping bears */}
            <div className="relative z-10 mt-[clamp(0.25rem,0.9dvh,0.5rem)] flex min-h-[1.6rem] items-center justify-center px-2 text-center">
              <AnimatePresence mode="wait">
                {easterEggMsg ? (
                  <motion.p
                    key={easterEggMsg}
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="rounded-full border border-[#f6d379]/45 bg-[#f6d379]/15 px-3 py-0.5 text-[clamp(10px,2.3vw,12px)] font-medium text-[#f6d379]"
                  >
                    {easterEggMsg}
                  </motion.p>
                ) : (
                  <p className="text-[clamp(10px,2.2vw,11px)] text-[#f8b4c8]/80">{scene1.tapBearHint}</p>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Action Buttons Row (standard portrait/tablet/desktop) */}
        {!isShortLandscape && actionButtonsNode}

        {/* Sparkle "hehe~" trail when No dodges */}
        <AnimatePresence>
          {trailGhost && (
            <motion.span
              key={trailGhost.id}
              initial={{ opacity: 0.9, scale: 0.8, x: trailGhost.x - 18, y: trailGhost.y - 12 }}
              animate={{ opacity: 0, scale: 1.35, y: trailGhost.y - 38 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              onAnimationComplete={() => setTrailGhost(null)}
              aria-hidden="true"
              className="pointer-events-none fixed top-0 left-0 z-30 text-xs font-bold text-[#f6d379]"
            >
              ✨ {scene1.dodgeBadgeText}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.section>

      {/* ===================== FULL-SCREEN "NO" SCOLDING SCENE ===================== */}
      <AnimatePresence>
        {mode === 'scolding' && (
          <motion.div
            key="scold-overlay"
            initial={{ opacity: 0 }}
            animate={
              scoldShake && !prefersReducedMotion
                ? { opacity: 1, x: [-6, 6, -4, 4, 0], y: [3, -3, 2, 0] }
                : { opacity: 1, x: 0, y: 0 }
            }
            exit={{ opacity: 0 }}
            transition={{ duration: scoldShake ? 0.22 : 0.45 }}
            className="stage-root fixed inset-0 z-50 items-center justify-center px-4 py-4 select-none"
            style={{
              background:
                'linear-gradient(165deg, #fff8f0 0%, #ffe3ec 46%, #ffc7da 100%)',
            }}
          >
            {/* Floating Hearts inside the Pink/Cream Scolding Scene */}
            {!prefersReducedMotion && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                {floatingHearts.map((h) => (
                  <motion.span
                    key={`scold-h-${h.id}`}
                    initial={{ y: '105dvh', opacity: 0 }}
                    animate={{
                      y: '-10dvh',
                      opacity: [0, 0.75, 0.75, 0],
                      x: [0, h.id % 2 === 0 ? 18 : -18, 0],
                    }}
                    transition={{
                      duration: h.duration,
                      delay: h.delay,
                      repeat: Infinity,
                      ease: 'linear',
                    }}
                    style={{ left: h.left, fontSize: h.size }}
                    className="absolute text-[#e06c93]"
                  >
                    {h.char}
                  </motion.span>
                ))}
              </div>
            )}

            <div
              style={{
                transform: scoldScale < 0.99 ? `scale(${scoldScale})` : undefined,
                transformOrigin: 'center center',
              }}
              className="relative z-10 flex w-full max-w-md flex-col items-center justify-center"
            >
              {/* Top Bonk Counter Badge */}
              <motion.div
                key={bumpCount}
                initial={{ scale: 0.92 }}
                animate={{ scale: [1.08, 1] }}
                transition={{ duration: 0.18 }}
                className="relative z-10 mb-3 inline-flex items-center gap-2 rounded-full border-2 border-[#e06c93]/45 bg-white/85 px-4 py-1 text-sm font-extrabold text-[#6b2342] shadow-md backdrop-blur-md"
              >
                <span>💢</span>
                <span>
                  {scoldScene.badgeTemplate.replace('{count}', String(bumpCount))}
                </span>
              </motion.div>

              {/* Cute Angry / Softening Speech Bubble */}
              <div className="relative z-10 mb-4 w-full rounded-3xl border-2 border-[#f497b6]/60 bg-white/92 px-5 py-3.5 text-center shadow-[0_14px_38px_rgba(224,108,147,0.22)] backdrop-blur-md">
                <p className="mb-1 text-[11px] font-extrabold tracking-widest text-[#d94f7a] uppercase">
                  {bears.subi.name}
                </p>
                <p className="font-display min-h-[3rem] text-[clamp(0.95rem,3.4vw,1.25rem)] font-bold leading-snug text-[#462132]">
                  <TypedLine
                    key={`${scoldPhase}-${captionIndex}`}
                    text={scoldCaptionText}
                    reducedMotion={Boolean(prefersReducedMotion)}
                  />
                </p>
                <div
                  aria-hidden="true"
                  className="absolute -bottom-2.5 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-[#f497b6]/60 bg-white"
                />
              </div>

              {/* Central Stage: Transparent Bonk Animation + Floor Shadow + Honey-Jar Props */}
              <div className="relative z-10 flex w-full flex-col items-center justify-center">
                {/* "BONK!" Comic Pop synced to every BONK_LOOP_MS */}
                <AnimatePresence>
                  {scoldPhase === 'bonking' && bonkPopId > 0 && (
                    <motion.div
                      key={`bonk-pop-${bonkPopId}`}
                      initial={{ scale: 0.4, opacity: 0, rotate: -14, y: 12 }}
                      animate={{
                        scale: [0.6, 1.22, 1],
                        opacity: [0, 1, 1, 0],
                        rotate: [-10, 6, -3],
                        y: [8, -10, -18],
                      }}
                      transition={{ duration: Math.min(0.82, loopMs / 1000) }}
                      className="absolute -top-5 right-6 z-30 rounded-2xl border-2 border-[#543018] bg-[#f6d379] px-3 py-1 font-display text-sm font-extrabold tracking-wider text-[#543018] shadow-[0_6px_0_#543018]"
                    >
                      💥 {scoldScene.bonkPopWord}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Circling Stars over Lisanth during bonk-still.png */}
                {scoldPhase === 'still' && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none relative -mb-3 h-9 w-44"
                  >
                    {[0, 1, 2, 3].map((idx) => (
                      <motion.span
                        key={idx}
                        animate={
                          prefersReducedMotion
                            ? { opacity: 0.9 }
                            : {
                                x: [
                                  Math.cos((idx * Math.PI) / 2) * 58,
                                  Math.cos((idx * Math.PI) / 2 + Math.PI) * 58,
                                  Math.cos((idx * Math.PI) / 2 + Math.PI * 2) * 58,
                                ],
                                y: [
                                  Math.sin((idx * Math.PI) / 2) * 10,
                                  Math.sin((idx * Math.PI) / 2 + Math.PI) * 10,
                                  Math.sin((idx * Math.PI) / 2 + Math.PI * 2) * 10,
                                ],
                              }
                        }
                        transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
                        className="absolute top-2 left-1/2 text-lg text-[#e09f24] drop-shadow"
                      >
                        ★
                      </motion.span>
                    ))}
                  </div>
                )}

                {/* Bear Animation / Angry Intro / Still Frame */}
                <div className="relative flex w-full items-end justify-center">
                  {/* Left Honey-Jar Prop */}
                  <div
                    aria-hidden="true"
                    style={{ transform: `rotate(${honeyJars[0].rotate}deg)` }}
                    className="mb-3 hidden flex-col items-center rounded-2xl border border-[#e7b778]/70 bg-[#fff7e6]/90 px-2.5 py-1.5 shadow-sm sm:flex"
                  >
                    <span className="text-2xl">{honeyJars[0].label}</span>
                    <span className="text-[9px] font-bold text-[#8a5520]">
                      {honeyJars[0].caption}
                    </span>
                  </div>

                  {/* Bonk WebP Loop / Still Frame */}
                  <div className="relative z-10 flex flex-col items-center">
                    {scoldPhase === 'bonking' ? (
                      <picture>
                        <source srcSet={assets.bonkWebp} type="image/webp" />
                        <img
                          src={assets.bonkApng}
                          alt="Subi bonking Lisanth"
                          draggable={false}
                          className="h-auto w-[clamp(180px,54vw,290px)] object-contain"
                        />
                      </picture>
                    ) : (
                      <img
                        src={assets.bonkStill}
                        alt="Lisanth dizzy after bonks"
                        draggable={false}
                        className="h-auto w-[clamp(180px,54vw,290px)] object-contain"
                      />
                    )}

                    {/* Soft floor shadow so transparent animation looks grounded in scene */}
                    <div
                      aria-hidden="true"
                      className="-mt-4 h-5 w-48 rounded-[100%] bg-[#c77593]/35 blur-md"
                    />
                  </div>

                  {/* Right Honey-Jar Prop */}
                  <div
                    aria-hidden="true"
                    style={{ transform: `rotate(${honeyJars[1].rotate}deg)` }}
                    className="mb-3 hidden flex-col items-center rounded-2xl border border-[#e7b778]/70 bg-[#fff7e6]/90 px-2.5 py-1.5 shadow-sm sm:flex"
                  >
                    <span className="text-2xl">{honeyJars[1].label}</span>
                    <span className="text-[9px] font-bold text-[#8a5520]">
                      {honeyJars[1].caption}
                    </span>
                  </div>
                </div>

                {/* Mobile Honey-Jar Props Row */}
                <div
                  aria-hidden="true"
                  className="mt-2 flex items-center justify-center gap-3 sm:hidden"
                >
                  {honeyJars.map((jar) => (
                    <div
                      key={jar.id}
                      className="flex items-center gap-1 rounded-full border border-[#e7b778]/70 bg-[#fff7e6]/90 px-3 py-1 text-xs font-bold text-[#8a5520] shadow-sm"
                    >
                      <span>{jar.label}</span>
                      <span>{jar.caption}</span>
                    </div>
                  ))}
                </div>
              </div>

              {scoldPhase === 'still' ? (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.9, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  whileHover={prefersReducedMotion ? undefined : { scale: 1.05 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
                  onClick={handleTryAgainFromBonk}
                  className="relative z-20 mt-4 inline-flex min-h-[54px] cursor-pointer items-center gap-3 rounded-full border-2 border-[#e06c93] bg-gradient-to-r from-[#ffedf3] via-[#ffd3e2] to-[#ffe6a8] px-6 py-2.5 font-display text-base font-extrabold text-[#5a1f39] shadow-[0_12px_32px_rgba(224,108,147,0.38)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e06c93]"
                >
                  <AngryPandaCrop
                    sizeClass="h-9 w-9"
                    withSteam
                    reducedMotion={Boolean(prefersReducedMotion)}
                  />
                  <span>{scoldScene.tryAgainButton}</span>
                </motion.button>
              ) : (
                <p className="relative z-10 mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/60 px-4 py-1 text-xs font-semibold text-[#7d3b56]">
                  <Sparkles className="h-3.5 w-3.5 text-[#e06c93]" />
                  Hold on... Subi is having a moment!
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Sparkles, Star } from 'lucide-react';
import { CONFIG } from '../config';
import { soundEngine } from '../utils/soundEngine';

const ITEM_KINDS = ['star', 'heart', 'sakura'];

/**
 * Scene 3: "Catch the Stars for Subi"
 * - 60fps falling stars, hearts, sakura petals, a rare golden star, and harmless funny traps.
 * - Controlled via finger drag (touch), pointer movement, or Arrow / A / D keys.
 * - Impossible to lose; reaching targetCatches (10) triggers win celebration and auto-advances to Scene 4.
 */
export default function Scene3CatchStars({ onComplete }) {
  const prefersReducedMotion = useReducedMotion();
  const { scene3, assets } = CONFIG;
  const target = scene3.targetCatches || 10;

  const arenaRef = useRef(null);
  const basketXRef = useRef(50); // percentage 8..92
  const itemsRef = useRef([]);
  const keysRef = useRef({ left: false, right: false });
  const scoreRef = useRef(0);
  const goldenSpawnedRef = useRef(false);
  const wonRef = useRef(false);
  const nextIdRef = useRef(1);
  const msgIndexRef = useRef(0);

  const [basketX, setBasketX] = useState(50);
  const [items, setItems] = useState([]);
  const [score, setScore] = useState(0);
  const [won, setWon] = useState(false);
  const [toast, setToast] = useState(null); // { id, type: 'normal'|'golden'|'trap', badge?, text }
  const [basketReaction, setBasketReaction] = useState('idle'); // 'idle' | 'catch' | 'bonk'

  // Keyboard support (ArrowLeft/Right, A/D)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main 60fps game loop
  useEffect(() => {
    let animId;
    let lastTime = performance.now();
    let spawnAccumulator = 0;

    const spawnItem = () => {
      const id = nextIdRef.current++;
      const x = 10 + Math.random() * 80;

      // Spawn rare golden star around halfway if not spawned yet
      const shouldSpawnGolden =
        !goldenSpawnedRef.current && scoreRef.current >= Math.floor(target * 0.45);

      let kind;
      let trapData = null;

      if (shouldSpawnGolden) {
        kind = 'golden';
        goldenSpawnedRef.current = true;
      } else if (Math.random() < 0.22) {
        kind = 'trap';
        trapData = scene3.traps[Math.floor(Math.random() * scene3.traps.length)];
      } else {
        kind = ITEM_KINDS[Math.floor(Math.random() * ITEM_KINDS.length)];
      }

      itemsRef.current.push({
        id,
        kind,
        trapData,
        x,
        y: -8,
        speed: kind === 'golden' ? 28 : 22 + Math.random() * 14, // % height per second
        swayPhase: Math.random() * Math.PI * 2,
      });
    };

    // Start with 2 items right away so the sky feels alive
    spawnItem();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!wonRef.current) {
        // Keyboard movement
        if (keysRef.current.left) {
          basketXRef.current = Math.max(9, basketXRef.current - 72 * dt);
        }
        if (keysRef.current.right) {
          basketXRef.current = Math.min(91, basketXRef.current + 72 * dt);
        }

        // Spawn every ~0.82s
        spawnAccumulator += dt;
        if (spawnAccumulator >= 0.82 && itemsRef.current.length < 8) {
          spawnAccumulator = 0;
          spawnItem();
        }

        // Move items & check collisions near basket (y: 78%..90%, x within +-12%)
        const surviving = [];
        for (const item of itemsRef.current) {
          const nextY = item.y + item.speed * dt;
          const swayX =
            item.kind === 'sakura'
              ? Math.sin(now / 420 + item.swayPhase) * 0.12
              : 0;
          const nextX = Math.max(6, Math.min(94, item.x + swayX));

          const hitY = nextY >= 77 && nextY <= 90;
          const hitX = Math.abs(nextX - basketXRef.current) <= 12.5;

          if (hitY && hitX) {
            if (item.kind === 'trap') {
              // Harmless funny bonk, zero penalty!
              soundEngine.playBonk(0.6);
              setBasketReaction('bonk');
              setTimeout(() => setBasketReaction('idle'), 350);
              setToast({
                id: item.id,
                type: 'trap',
                badge: `${item.trapData.emoji} ${item.trapData.label}`,
                text: item.trapData.reaction,
              });
            } else {
              // Caught star/heart/sakura or rare golden star!
              const newScore = scoreRef.current + 1;
              scoreRef.current = newScore;
              setScore(newScore);
              setBasketReaction('catch');
              setTimeout(() => setBasketReaction('idle'), 280);

              if (item.kind === 'golden') {
                soundEngine.playSparkle();
                setToast({
                  id: item.id,
                  type: 'golden',
                  badge: scene3.goldenStar.badge,
                  text: scene3.goldenStar.message,
                });
              } else {
                soundEngine.playPop();
                const msg =
                  scene3.catchMessages[msgIndexRef.current % scene3.catchMessages.length];
                msgIndexRef.current += 1;
                setToast({
                  id: item.id,
                  type: 'normal',
                  text: msg,
                });
              }

              if (newScore >= target && !wonRef.current) {
                wonRef.current = true;
                setWon(true);
                soundEngine.playSparkle();
                if (!prefersReducedMotion) {
                  confetti({
                    particleCount: 100,
                    spread: 85,
                    origin: { y: 0.55 },
                    colors: ['#f6d379', '#f8b4c8', '#7cb8f7', '#fdf6f0'],
                  });
                }
              }
            }
            continue; // Remove caught item
          }

          if (nextY < 104) {
            surviving.push({ ...item, x: nextX, y: nextY });
          }
        }
        itemsRef.current = surviving;
        setItems(surviving);
        setBasketX(basketXRef.current);
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [prefersReducedMotion, scene3.catchMessages, scene3.goldenStar, scene3.traps, target]);

  // Auto-advance into Scene 4 after win animation
  useEffect(() => {
    if (!won) return undefined;
    const t = setTimeout(() => {
      onComplete?.();
    }, 2900);
    return () => clearTimeout(t);
  }, [onComplete, won]);

  const updateBasketFromPointer = (clientX) => {
    if (wonRef.current || !arenaRef.current) return;
    const rect = arenaRef.current.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    basketXRef.current = Math.max(9, Math.min(91, pct));
    setBasketX(basketXRef.current);
  };

  const progressPct = Math.min(100, (score / target) * 100);

  return (
    <motion.section
      key="scene-3"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -14 }}
      transition={{ duration: 0.55 }}
      className="relative z-10 flex min-h-[100dvh] w-full flex-col items-center justify-between px-4 pt-16 pb-6 sm:px-6"
    >
      {/* Top HUD */}
      <div className="w-full max-w-lg text-center">
        <h2 className="font-display text-xl font-bold text-[#fdf6f0] sm:text-2xl">
          {scene3.title}
        </h2>
        <p className="mt-0.5 text-xs text-[#cbd5e1]/85">{scene3.subtitle}</p>

        {/* Progress Bar */}
        <div className="mt-3 flex items-center gap-3">
          <div className="h-3 flex-1 overflow-hidden rounded-full border border-white/15 bg-[#0d2240]/80 p-0.5">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#f8b4c8] via-[#f6d379] to-[#7cb8f7]"
              animate={{ width: `${progressPct}%` }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            />
          </div>
          <span className="min-w-[54px] rounded-full border border-[#f6d379]/35 bg-[#0d2240]/85 px-2.5 py-0.5 text-xs font-bold text-[#f6d379]">
            {score} / {target}
          </span>
        </div>

        {/* Caught Message Toast */}
        <div className="mt-3 flex min-h-[64px] items-center justify-center">
          <AnimatePresence mode="wait">
            {toast ? (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 8, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className={`w-full rounded-2xl border px-4 py-2.5 text-center shadow-lg backdrop-blur-md ${
                  toast.type === 'golden'
                    ? 'border-[#f6d379] bg-gradient-to-r from-[#f6d379]/25 via-[#f8b4c8]/20 to-[#f6d379]/25 text-[#fdf6f0]'
                    : toast.type === 'trap'
                      ? 'border-[#7cb8f7]/45 bg-[#0d2240]/90 text-[#a5d8ff]'
                      : 'border-[#f8b4c8]/35 bg-[#0d2240]/85 text-[#fdf6f0]'
                }`}
              >
                {toast.badge && (
                  <p className="mb-0.5 text-[11px] font-extrabold tracking-wider text-[#f6d379] uppercase">
                    {toast.badge}
                  </p>
                )}
                <p className="text-xs font-medium leading-snug sm:text-sm">{toast.text}</p>
              </motion.div>
            ) : (
              <p className="text-xs text-[#f8b4c8]/75">
                ✨ Catch {target} glowing wishes to unlock your letter!
              </p>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Interactive Catch Arena */}
      <div
        ref={arenaRef}
        onPointerDown={(e) => updateBasketFromPointer(e.clientX)}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons > 0) {
            updateBasketFromPointer(e.clientX);
          }
        }}
        onTouchStart={(e) => {
          if (e.touches?.[0]) updateBasketFromPointer(e.touches[0].clientX);
        }}
        onTouchMove={(e) => {
          if (e.touches?.[0]) updateBasketFromPointer(e.touches[0].clientX);
        }}
        style={{ touchAction: 'none' }}
        className="relative my-2 h-[56dvh] min-h-[310px] w-full max-w-lg cursor-ew-resize overflow-hidden rounded-3xl border border-white/15 bg-[#071327]/55 shadow-[inset_0_0_40px_rgba(124,184,247,0.12)] backdrop-blur-sm select-none"
      >
        {/* Falling Items */}
        {items.map((item) => (
          <div
            key={item.id}
            style={{
              left: `${item.x}%`,
              top: `${item.y}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none absolute"
          >
            {item.kind === 'golden' && (
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f6d379]/25 shadow-[0_0_22px_rgba(246,211,121,0.95)]">
                <Star className="h-7 w-7 fill-[#f6d379] text-[#fff8dc]" />
              </div>
            )}
            {item.kind === 'star' && (
              <span className="text-2xl text-[#f6d379] drop-shadow-[0_0_10px_rgba(246,211,121,0.85)]">
                ★
              </span>
            )}
            {item.kind === 'heart' && (
              <span className="text-2xl text-[#f8b4c8] drop-shadow-[0_0_10px_rgba(248,180,200,0.85)]">
                ♡
              </span>
            )}
            {item.kind === 'sakura' && (
              <span className="text-2xl drop-shadow-[0_0_8px_rgba(248,180,200,0.8)]">
                🌸
              </span>
            )}
            {item.kind === 'trap' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-[#0d2240]/90 px-2.5 py-1 text-[11px] font-bold text-[#cbd5e1] shadow">
                <span>{item.trapData.emoji}</span>
                <span>{item.trapData.label}</span>
              </span>
            )}
          </div>
        ))}

        {/* Player Catcher: Mini Chibi Bear + Glowing Star Basket */}
        <motion.div
          style={{
            left: `${basketX}%`,
            bottom: '10%',
            transform: 'translateX(-50%)',
          }}
          animate={
            basketReaction === 'catch'
              ? { scale: [1, 1.15, 1] }
              : basketReaction === 'bonk'
                ? { rotate: [-10, 10, -6, 0] }
                : { scale: 1, rotate: 0 }
          }
          transition={{ duration: 0.25 }}
          className="pointer-events-none absolute flex flex-col items-center"
        >
          {/* Tiny peeking Lisanth bear cutout behind the glowing star basket */}
          <div className="relative flex flex-col items-center drop-shadow-[0_6px_14px_rgba(0,0,0,0.5)]">
            <img
              src={assets.lisanthBear}
              alt="Lisanth catching stars"
              draggable={false}
              className="-mb-3 h-11 w-11 object-contain select-none"
            />
            <div className="relative flex h-7 w-20 items-center justify-center rounded-b-2xl rounded-t-md border-2 border-[#7c5222] bg-gradient-to-b from-[#f8b4c8] via-[#f6d379] to-[#e0a843] shadow-md">
              <div className="absolute -top-1 left-[-4px] right-[-4px] h-2.5 rounded-full border-2 border-[#7c5222] bg-[#f8b4c8]" />
              <span className="mt-1 text-xs font-bold text-[#7c5222]">★</span>
            </div>
          </div>
        </motion.div>

        {/* Win Overlay */}
        <AnimatePresence>
          {won && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#071327]/80 px-6 text-center backdrop-blur-md"
            >
              <motion.div
                initial={{ scale: 0.7 }}
                animate={{ scale: [0.85, 1.1, 1] }}
                transition={{ duration: 0.5 }}
                className="rounded-3xl border border-[#f6d379]/50 bg-[#0d2240]/95 p-6 shadow-2xl"
              >
                <Sparkles className="mx-auto mb-2 h-8 w-8 text-[#f6d379]" />
                <h3 className="font-display text-2xl font-extrabold text-[#f6d379]">
                  {scene3.winTitle}
                </h3>
                <p className="mt-1.5 text-sm text-[#fdf6f0]">{scene3.winMessage}</p>
                <button
                  type="button"
                  onClick={() => onComplete?.()}
                  className="mt-4 cursor-pointer rounded-full bg-gradient-to-r from-[#f8b4c8] to-[#f6d379] px-6 py-2.5 text-sm font-bold text-[#071327] shadow-lg"
                >
                  {scene3.continueButton}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Subtle bottom control hint */}
      <p className="text-[11px] text-[#cbd5e1]/60">
        Slide finger / mouse or press ← → keys
      </p>
    </motion.section>
  );
}

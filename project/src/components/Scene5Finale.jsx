import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Flame,
  Gift,
  Mic,
  RotateCcw,
  Sparkles,
  Volume2,
  Wind,
  X,
} from 'lucide-react';
import { CONFIG } from '../config';
import { soundEngine } from '../utils/soundEngine';
import FinaleExtras from './FinaleExtras';

/**
 * Softly types out the birthday wish message after the candle is blown out.
 */
function TypedWish({ text, reducedMotion, onDone }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (reducedMotion) return undefined;
    let idx = 0;
    const id = setInterval(() => {
      idx += 1;
      setCount(idx);
      if (idx >= text.length) {
        clearInterval(id);
        onDone?.();
      }
    }, 24);
    return () => clearInterval(id);
  }, [onDone, reducedMotion, text]);

  const shown = reducedMotion ? text : text.slice(0, count);
  return <span>{shown}</span>;
}

/**
 * Scene 5: Interactive "Happy Princess Day" Portrait Finale
 * - Mobile: full-screen portrait stage; Desktop: phone-sized frame over blurred backdrop.
 * - Percentage-positioned hotspots over candle/cake, 5 balloons, 3 gifts, both bears, and cake slices.
 * - Live microphone blow-out (Web Audio AnalyserNode, flame leans with loudness, 8s/no-mic tap fallback,
 *   whoosh SFX, smoke puff, fireworks, banner crossfade, typed wish, final message, Lisanth bow, cake relight).
 * - Includes Bonus Surprises dock (Scratch Card, Open When letters, Wish Lantern, 誕生日 Quiz).
 */
export default function Scene5Finale({ onReplay }) {
  const prefersReducedMotion = useReducedMotion();
  const { scene5, assets, bears } = CONFIG;
  const { candle, hotspots } = scene5;

  // 'lit' | 'out'
  const [candleState, setCandleState] = useState('lit');
  const [relightBubble, setRelightBubble] = useState(false);
  const [smokeNonce, setSmokeNonce] = useState(0);
  const [wishTypedDone, setWishTypedDone] = useState(false);

  // Mic blow-out state
  const [micActive, setMicActive] = useState(false);
  const [micLoudness, setMicLoudness] = useState(0);
  const [showTapFallback, setShowTapFallback] = useState(false);

  // Interactive hotspots state
  const [poppedBalloons, setPoppedBalloons] = useState({});
  const [toastMsg, setToastMsg] = useState('');
  const [activeModal, setActiveModal] = useState(null); // { kind: 'photo'|'gift', data }
  const [lisanthTaps, setLisanthTaps] = useState(0);
  const [subiTaps, setSubiTaps] = useState(0);
  const [lisanthBowing, setLisanthBowing] = useState(false);
  const [voiceMissing, setVoiceMissing] = useState(false);
  const [photoMissing, setPhotoMissing] = useState(false);

  const micStreamRef = useRef(null);
  const micRafRef = useRef(null);
  const micCtxRef = useRef(null);
  const fallbackTimerRef = useRef(null);
  const candleStateRef = useRef(candleState);
  const blowAboveSinceRef = useRef(null);

  useEffect(() => {
    candleStateRef.current = candleState;
  }, [candleState]);

  const stopMicListener = useCallback(() => {
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (micRafRef.current) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    setMicActive(false);
    setMicLoudness(0);
    blowAboveSinceRef.current = null;
  }, []);

  useEffect(() => {
    return () => stopMicListener();
  }, [stopMicListener]);

  const launchCelebrationFireworks = useCallback(() => {
    if (prefersReducedMotion) return;
    const burst = (x, y, delay) => {
      setTimeout(() => {
        soundEngine.playFirework();
        confetti({
          particleCount: 65,
          spread: 360,
          startVelocity: 28,
          ticks: 75,
          gravity: 0.65,
          origin: { x, y },
          colors: ['#f6d379', '#f8b4c8', '#7cb8f7', '#fdf6f0'],
        });
      }, delay);
    };
    burst(0.5, 0.35, 60);
    burst(0.25, 0.28, 450);
    burst(0.75, 0.26, 900);
    burst(0.5, 0.2, 1450);
  }, [prefersReducedMotion]);

  const blowOutCandle = useCallback(() => {
    if (candleStateRef.current !== 'lit') return;
    stopMicListener();
    candleStateRef.current = 'out';
    setCandleState('out');
    setRelightBubble(false);
    setSmokeNonce((n) => n + 1);
    setWishTypedDone(Boolean(prefersReducedMotion));
    setLisanthBowing(true);
    setTimeout(() => setLisanthBowing(false), 1800);

    soundEngine.playWhoosh();
    setTimeout(() => soundEngine.playSparkle(), 180);
    launchCelebrationFireworks();
  }, [launchCelebrationFireworks, prefersReducedMotion, stopMicListener]);

  const relightCandle = useCallback(() => {
    soundEngine.playPop();
    candleStateRef.current = 'lit';
    setCandleState('lit');
    setShowTapFallback(false);
    setRelightBubble(true);
    setToastMsg(`${bears.lisanth.name}: "${candle.relightBubble}"`);
    setTimeout(() => setRelightBubble(false), 2200);
  }, [bears.lisanth.name, candle.relightBubble]);

  const handleStartMicBlow = async () => {
    if (candleStateRef.current !== 'lit') return;
    soundEngine.unlockAndStartMusic();
    soundEngine.playPop();

    // 8-second fallback timer if no blow detected
    if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = setTimeout(() => {
      if (candleStateRef.current === 'lit') {
        setShowTapFallback(true);
      }
    }, candle.fallbackDelayMs || 8000);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setShowTapFallback(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (candleStateRef.current !== 'lit') {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      micStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        setShowTapFallback(true);
        return;
      }
      const ctx = new AudioCtx();
      micCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);
      const threshold = candle.blowThreshold || 76;
      const sustainMs = candle.blowSustainMs || 300;

      const sampleMic = () => {
        if (candleStateRef.current !== 'lit') return;
        analyser.getByteFrequencyData(data);

        let sum = 0;
        for (let i = 0; i < 16; i += 1) {
          sum += data[i];
        }
        const avg = sum / 16;
        setMicLoudness(avg);

        const now = performance.now();
        if (avg >= threshold) {
          if (blowAboveSinceRef.current === null) {
            blowAboveSinceRef.current = now;
          } else if (now - blowAboveSinceRef.current >= sustainMs) {
            blowOutCandle();
            return;
          }
        } else {
          blowAboveSinceRef.current = null;
        }
        micRafRef.current = requestAnimationFrame(sampleMic);
      };

      micRafRef.current = requestAnimationFrame(sampleMic);
    } catch {
      // Permission denied or mic unavailable -> show tap fallback immediately
      setMicActive(false);
      setShowTapFallback(true);
    }
  };

  // Hotspot handlers
  const handleBalloonTap = (b) => {
    soundEngine.unlockAndStartMusic();
    soundEngine.playPop();
    setPoppedBalloons((prev) => ({ ...prev, [b.id]: true }));
    setToastMsg(b.message);

    if (!prefersReducedMotion) {
      confetti({
        particleCount: 28,
        spread: 60,
        origin: {
          x: Math.max(0.15, Math.min(0.85, (b.x + b.w / 2) / 100)),
          y: Math.max(0.15, Math.min(0.65, (b.y + b.h / 2) / 100)),
        },
        colors: [b.color, '#fdf6f0', '#f6d379'],
      });
    }

    if (b.revealsPhoto) {
      setPhotoMissing(false);
      setActiveModal({ kind: 'photo', data: b });
    }
  };

  const handleGiftTap = (gift) => {
    soundEngine.unlockAndStartMusic();
    soundEngine.playSparkle();
    setVoiceMissing(false);
    setActiveModal({ kind: 'gift', data: gift });
  };

  const handleBearTap = (who) => {
    soundEngine.unlockAndStartMusic();
    soundEngine.playPop();
    if (who === 'lisanth') {
      const next = lisanthTaps + 1;
      setLisanthTaps(next);
      const cfg = hotspots.bears.lisanth;
      if (next >= (cfg.easterEggTapCount || 10)) {
        soundEngine.playSparkle();
        setToastMsg(cfg.easterEgg10Taps);
      } else {
        setToastMsg(cfg.tapLinesOrder[(next - 1) % cfg.tapLinesOrder.length]);
      }
    } else {
      const next = subiTaps + 1;
      setSubiTaps(next);
      const cfg = hotspots.bears.subi;
      setToastMsg(cfg.tapLinesOrder[(next - 1) % cfg.tapLinesOrder.length]);
    }
  };

  const handleCakeSliceTap = (slice) => {
    soundEngine.unlockAndStartMusic();
    if (candleState === 'out') {
      relightCandle();
      return;
    }
    soundEngine.playPop();
    setToastMsg(slice.message);
  };

  // Compute live flame lean & flicker from mic loudness
  const threshold = candle.blowThreshold || 76;
  const blowRatio = Math.min(1.4, micLoudness / threshold);
  const flameLeanDeg = micActive ? Math.round(blowRatio * 28) : 0;
  const flameScaleY = micActive ? Math.max(0.65, 1 - blowRatio * 0.22) : 1;

  return (
    <motion.section
      key="scene-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7 }}
      className="relative z-10 flex min-h-[100dvh] w-full flex-col items-center px-3 pt-16 pb-16 sm:px-6"
    >
      {/* Desktop Blurred Enlarged Backdrop */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <img
          src={assets.princessDay}
          alt=""
          className="h-full w-full scale-115 object-cover opacity-40 blur-2xl"
        />
        <div className="absolute inset-0 bg-[#071327]/55" />
      </div>

      {/* Main Portrait Stage (Full-screen feel on mobile, phone-sized frame on desktop) */}
      <div className="relative mx-auto w-full max-w-[400px] overflow-hidden rounded-[2rem] border-2 border-[#f6d379]/55 bg-[#fce7ee] shadow-[0_24px_70px_rgba(0,0,0,0.65)] aspect-[9/16]">
        <img
          src={assets.princessDay}
          alt="Lisanth and Subi celebrating with a birthday cake"
          draggable={false}
          className="h-full w-full object-cover select-none"
        />

        {/* 1) Banner Crossfade ("Happy Princess Day" -> sparkly "Happy Birthday, Subi!") */}
        <AnimatePresence>
          {candleState === 'out' && (
            <motion.div
              key="birthday-ribbon"
              initial={{ opacity: 0, scale: 0.9, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              style={{
                left: `${hotspots.banner.x}%`,
                top: `${hotspots.banner.y}%`,
                width: `${hotspots.banner.w}%`,
                height: `${hotspots.banner.h}%`,
              }}
              className="pointer-events-none absolute z-20 flex flex-col items-center justify-center rounded-3xl border-2 border-[#f6d379] bg-gradient-to-r from-[#fff6fa]/96 via-[#ffe3ef]/96 to-[#fff6fa]/96 px-3 text-center shadow-[0_10px_32px_rgba(246,211,121,0.65)]"
            >
              <span className="text-[10px] font-extrabold tracking-widest text-[#d4a342] uppercase">
                ✦ 17.01.2027 ✦
              </span>
              <h2 className="font-display text-lg font-extrabold text-[#b8466d] sm:text-xl">
                {scene5.bannerText}
              </h2>
              <p className="font-jp text-[10px] font-bold text-[#7c3b55]">
                {scene5.japaneseBannerSub}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 2) Balloon Hotspots (5) */}
        {hotspots.balloons.map((b) => {
          const isPopped = Boolean(poppedBalloons[b.id]);
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => handleBalloonTap(b)}
              aria-label={`Pop ${b.label}`}
              style={{
                left: `${b.x}%`,
                top: `${b.y}%`,
                width: `${b.w}%`,
                height: `${b.h}%`,
              }}
              className="group absolute z-10 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379]"
            >
              {isPopped ? (
                <span className="flex h-full w-full items-center justify-center rounded-full bg-white/55 text-base font-extrabold text-[#b8466d] backdrop-blur-[1px]">
                  {b.revealsPhoto ? '📸' : '💥'}
                </span>
              ) : (
                <span className="pointer-events-none absolute inset-1 rounded-full border border-white/0 transition group-hover:border-white/55 group-hover:bg-white/10" />
              )}
            </button>
          );
        })}

        {/* 3) Gift Box Hotspots (Memory, Voice Note, Japanese Word) */}
        {hotspots.gifts.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => handleGiftTap(g)}
            aria-label={g.label}
            style={{
              left: `${g.x}%`,
              top: `${g.y}%`,
              width: `${g.w}%`,
              height: `${g.h}%`,
            }}
            className="group absolute z-10 flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-[#f6d379]/55 bg-[#f6d379]/10 transition hover:bg-[#f6d379]/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379]"
          >
            <span className="rounded-full bg-[#071327]/75 px-1.5 py-0.5 text-[9px] font-bold text-[#f6d379] shadow backdrop-blur-sm">
              <Gift className="inline h-2.5 w-2.5" />
            </span>
          </button>
        ))}

        {/* 4) Bear Hotspots (Lisanth & Subi) */}
        <button
          type="button"
          onClick={() => handleBearTap('lisanth')}
          aria-label={`Tap ${bears.lisanth.name}`}
          style={{
            left: `${hotspots.bears.lisanth.x}%`,
            top: `${hotspots.bears.lisanth.y}%`,
            width: `${hotspots.bears.lisanth.w}%`,
            height: `${hotspots.bears.lisanth.h}%`,
          }}
          className="absolute z-10 cursor-pointer rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379]"
        >
          {/* Lisanth bow badge when candle blows out */}
          <AnimatePresence>
            {lisanthBowing && (
              <motion.span
                initial={{ opacity: 0, y: 8, scale: 0.85 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute bottom-1 left-3 rounded-full border border-[#543018]/30 bg-[#fff8ef]/95 px-2.5 py-1 text-[10px] font-bold text-[#543018] shadow-md"
              >
                🙇‍♂️ “{scene5.bearBowLine}”
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        <button
          type="button"
          onClick={() => handleBearTap('subi')}
          aria-label={`Tap ${bears.subi.name}`}
          style={{
            left: `${hotspots.bears.subi.x}%`,
            top: `${hotspots.bears.subi.y}%`,
            width: `${hotspots.bears.subi.w}%`,
            height: `${hotspots.bears.subi.h}%`,
          }}
          className="absolute z-10 cursor-pointer rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f8b4c8]"
        />

        {/* 5) Cake Slices Hotspots */}
        {hotspots.cakeSlices.map((slice) => (
          <button
            key={slice.id}
            type="button"
            onClick={() => handleCakeSliceTap(slice)}
            aria-label={slice.label}
            style={{
              left: `${slice.x}%`,
              top: `${slice.y}%`,
              width: `${slice.w}%`,
              height: `${slice.h}%`,
            }}
            className="absolute z-10 cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f8b4c8]"
          />
        ))}

        {/* 6) Animated Candle Flame Overlay & Tappable Candle Hotspot */}
        <button
          type="button"
          onClick={() => {
            soundEngine.unlockAndStartMusic();
            if (candleState === 'lit') blowOutCandle();
            else relightCandle();
          }}
          aria-label={
            candleState === 'lit'
              ? 'Tap candle flame to blow it out'
              : 'Tap cake to relight candle'
          }
          style={{
            left: `${hotspots.candle.x}%`,
            top: `${hotspots.candle.y}%`,
            width: `${hotspots.candle.w}%`,
            height: `${hotspots.candle.h}%`,
          }}
          className="absolute z-20 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379]"
        />

        {/* Flame Overlay positioned at exact wick percentage */}
        <div
          aria-hidden="true"
          style={{
            left: `${hotspots.candle.flameX}%`,
            top: `${hotspots.candle.flameY}%`,
          }}
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full"
        >
          {candleState === 'lit' ? (
            <div className="relative flex flex-col items-center">
              {/* Soft Glow */}
              <motion.div
                animate={
                  prefersReducedMotion
                    ? { opacity: 0.6 }
                    : { scale: [0.92, 1.15, 0.96], opacity: [0.55, 0.85, 0.6] }
                }
                transition={{ duration: 1.1, repeat: Infinity }}
                className="absolute -top-4 h-12 w-12 rounded-full bg-[#ffcf56]/60 blur-md"
              />

              {/* Flickering SVG Flame leaning proportionally to mic loudness */}
              <motion.div
                style={{
                  transformOrigin: '50% 100%',
                  transform: `rotate(${flameLeanDeg}deg) scaleY(${flameScaleY})`,
                }}
                animate={
                  prefersReducedMotion
                    ? undefined
                    : {
                        rotate: [-2 + flameLeanDeg, 3 + flameLeanDeg, -1.5 + flameLeanDeg],
                        scaleY: [1, 1.12, 0.94, 1.06, 1],
                      }
                }
                transition={{ duration: micActive ? 0.25 : 0.7, repeat: Infinity }}
              >
                <svg viewBox="0 0 28 40" className="h-9 w-6 drop-shadow-[0_0_8px_rgba(255,180,60,0.9)]">
                  <path
                    d="M14 2 C22 14 24 28 14 36 C4 28 6 14 14 2 Z"
                    fill="#ff9e2c"
                  />
                  <path
                    d="M14 11 C19 19 20 29 14 35 C8 29 9 19 14 11 Z"
                    fill="#ffe066"
                  />
                  <path
                    d="M14 21 C16.5 25 16.5 31 14 34 C11.5 31 11.5 25 14 21 Z"
                    fill="#fffbe6"
                  />
                </svg>
              </motion.div>

              {/* Tiny "hehe" relight bubble */}
              <AnimatePresence>
                {relightBubble && (
                  <motion.span
                    initial={{ opacity: 0, y: 6, scale: 0.8 }}
                    animate={{ opacity: 1, y: -14, scale: 1 }}
                    exit={{ opacity: 0, y: -24 }}
                    className="absolute -top-8 whitespace-nowrap rounded-full border border-[#f8b4c8] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#b8466d] shadow-md"
                  >
                    {candle.relightBubble}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          ) : (
            /* Smoke Puff & Sparkle Burst when blown out */
            <motion.div
              key={`smoke-${smokeNonce}`}
              initial={{ opacity: 0.95, y: 0, scale: 0.6 }}
              animate={{ opacity: 0, y: -38, scale: 1.5 }}
              transition={{ duration: 1.35, ease: 'easeOut' }}
              className="flex flex-col items-center text-lg"
            >
              <span>💨</span>
              <span className="-mt-2 text-xs text-[#f6d379]">✨</span>
            </motion.div>
          )}
        </div>

        {/* Live Floating Toast Inside Stage */}
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              key={toastMsg}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6 }}
              className="pointer-events-none absolute right-3 bottom-3 left-3 z-30 rounded-2xl border border-[#f6d379]/70 bg-[#071327]/90 px-4 py-2.5 text-center text-xs font-semibold text-[#fdf6f0] shadow-xl backdrop-blur-md"
            >
              {toastMsg}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Candle Blow-Out Controls & Post-Blow Wish Reveal */}
      <div className="mt-4 w-full max-w-md text-center">
        {candleState === 'lit' ? (
          <div className="rounded-3xl border border-[#f8b4c8]/30 bg-[#0d2240]/85 px-5 py-4 shadow-xl backdrop-blur-xl">
            <p className="font-display text-sm font-bold text-[#f6d379] sm:text-base">
              {candle.promptText}
            </p>

            {/* Listening indicator + Loudness Bar */}
            {micActive && (
              <div className="mt-2.5 space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f8b4c8]">
                  <Mic className="h-3.5 w-3.5 animate-pulse text-[#f8b4c8]" />
                  {candle.listeningLabel}
                </p>
                <div className="mx-auto h-2 w-44 overflow-hidden rounded-full bg-white/15">
                  <div
                    style={{ width: `${Math.min(100, (micLoudness / threshold) * 100)}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-[#f8b4c8] to-[#f6d379] transition-all duration-75"
                  />
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
              {!micActive && (
                <motion.button
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { scale: 1.04 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
                  onClick={handleStartMicBlow}
                  className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#f8b4c8] via-[#f497b6] to-[#f6d379] px-6 py-2.5 text-sm font-extrabold text-[#071327] shadow-[0_8px_28px_rgba(248,180,200,0.45)]"
                >
                  <Wind className="h-4 w-4" />
                  {candle.blowButtonText}
                </motion.button>
              )}

              {(showTapFallback || micActive) && (
                <button
                  type="button"
                  onClick={blowOutCandle}
                  className="inline-flex min-h-[46px] cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-5 py-2 text-xs font-bold text-[#fdf6f0] transition hover:bg-white/20"
                >
                  <Flame className="h-3.5 w-3.5 text-[#f6d379]" />
                  {candle.tapFallbackButtonText}
                </button>
              )}
            </div>

            <p className="mt-2.5 text-[11px] text-[#cbd5e1]/70">{scene5.tapHint}</p>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-[#f6d379]/45 bg-[#0d2240]/90 px-6 py-5 shadow-2xl backdrop-blur-xl"
          >
            <p className="mb-1 text-xs font-bold tracking-wider text-[#f8b4c8] uppercase">
              🙇‍♂️ {bears.lisanth.name}: “{scene5.bearBowLine}”
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#f6d379]">
              <TypedWish
                text={candle.wishMessage}
                reducedMotion={Boolean(prefersReducedMotion)}
                onDone={() => setWishTypedDone(true)}
              />
            </p>

            <AnimatePresence>
              {wishTypedDone && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55 }}
                  className="mt-4 border-t border-white/15 pt-4"
                >
                  <Sparkles className="mx-auto mb-1.5 h-5 w-5 text-[#f6d379]" />
                  <p className="font-display text-base font-bold leading-relaxed text-[#fdf6f0] sm:text-lg">
                    {candle.finalLineFromMe}
                  </p>
                  <p className="mt-2 text-[11px] text-[#f8b4c8]/75">
                    Tap the cake anytime to relight the candle and wish again 🕯️
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* Extra Interactive Features Dock (Scratch Card, Open When, Wish Lantern, 誕生日 Quiz) */}
      <FinaleExtras />

      {/* Replay Button */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playPop();
          onReplay?.();
        }}
        className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2 text-xs font-semibold text-[#cbd5e1] transition hover:bg-white/20 hover:text-white"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        {scene5.replayAllButton}
      </button>

      {/* Photo / Gift Modal Overlay */}
      <AnimatePresence>
        {activeModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#071327]/75 px-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm rounded-3xl border-2 border-[#f6d379]/60 bg-[#0d2240] p-6 text-center text-[#fdf6f0] shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close popup"
                className="absolute top-3.5 right-3.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-[#fdf6f0] hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>

              {activeModal.kind === 'photo' && (
                <div>
                  <span className="inline-block rounded-full bg-[#f6d379]/20 px-3 py-0.5 text-[11px] font-bold text-[#f6d379]">
                    🎈 Golden Balloon Surprise
                  </span>
                  <h4 className="mt-2 font-display text-lg font-bold">
                    {activeModal.data.photoTitle}
                  </h4>
                  {!photoMissing ? (
                    <img
                      src={assets.goldenBalloonPhoto}
                      alt={activeModal.data.photoTitle}
                      onError={() => setPhotoMissing(true)}
                      className="mt-3 max-h-64 w-full rounded-2xl border border-white/20 object-cover shadow-lg"
                    />
                  ) : (
                    <div className="mt-3 flex h-44 flex-col items-center justify-center rounded-2xl border border-dashed border-[#f6d379]/50 bg-white/5 p-4 text-xs text-[#cbd5e1]">
                      <span className="mb-1 text-2xl">📸</span>
                      <p>
                        Drop your favourite photo at{' '}
                        <code className="text-[#f6d379]">/public/assets/photos/memory-1.jpg</code>!
                      </p>
                    </div>
                  )}
                  <p className="mt-3 text-xs leading-relaxed text-[#f8b4c8]">
                    {activeModal.data.photoCaption}
                  </p>
                </div>
              )}

              {activeModal.kind === 'gift' && (
                <div>
                  <span className="inline-block rounded-full bg-[#f8b4c8]/20 px-3 py-0.5 text-[11px] font-bold text-[#f8b4c8]">
                    {activeModal.data.badge}
                  </span>
                  <h4 className="mt-2 font-display text-lg font-bold">
                    {activeModal.data.title}
                  </h4>

                  {activeModal.data.kind === 'memory' && (
                    <p className="mt-3 text-sm leading-relaxed text-[#fdf6f0]/90">
                      {activeModal.data.body}
                    </p>
                  )}

                  {activeModal.data.kind === 'voice' && (
                    <div className="mt-3 space-y-2.5">
                      <p className="text-xs text-[#cbd5e1]">{activeModal.data.body}</p>
                      {!voiceMissing ? (
                        <audio
                          controls
                          src={assets.voiceNote}
                          onError={() => setVoiceMissing(true)}
                          className="w-full"
                        />
                      ) : (
                        <div className="rounded-2xl border border-[#f8b4c8]/30 bg-white/5 p-3 text-xs text-[#f8b4c8]">
                          <Volume2 className="mx-auto mb-1 h-5 w-5" />
                          <p>{activeModal.data.missingNote}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {activeModal.data.kind === 'japanese' && (
                    <div className="mt-3 rounded-2xl border border-[#f6d379]/40 bg-white/5 p-4">
                      <p className="font-serif-jp text-2xl font-bold text-[#f6d379]">
                        {activeModal.data.word}
                      </p>
                      <p className="mt-1 text-xs italic text-[#f8b4c8]">
                        {activeModal.data.romaji}
                      </p>
                      <p className="mt-2 text-sm text-[#fdf6f0]">
                        {activeModal.data.meaning}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

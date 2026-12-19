import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Heart, Sparkles } from 'lucide-react';
import { CONFIG } from '../config';
import { soundEngine } from '../utils/soundEngine';

/**
 * Scene 4: The Personal Letter (Emotional Moment)
 * - Sealed sakura-wax envelope -> tap to open.
 * - Gentle music dip + soft typewriter reveal paragraph by paragraph.
 * - Faint heartbeat sound + subtle pulse on key memory lines (heartbeat: true).
 * - Japanese closing line with English translation below, plus "One last thing..." button.
 */
export default function Scene4Letter({ onComplete }) {
  const prefersReducedMotion = useReducedMotion();
  const { scene4, audio, assets } = CONFIG;

  const [isOpen, setIsOpen] = useState(false);
  const [paraIndex, setParaIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [finishedTyping, setFinishedTyping] = useState(false);
  const [heartbeatPulse, setHeartbeatPulse] = useState(false);

  const triggeredHeartbeatsRef = useRef(new Set());
  const scrollBodyRef = useRef(null);

  // Gently dip music volume during the emotional letter scene
  useEffect(() => {
    soundEngine.setMusicVolume(audio.letterDipVolume);
    return () => {
      soundEngine.setMusicVolume(audio.musicVolume);
    };
  }, [audio.letterDipVolume, audio.musicVolume]);

  // Typewriter progression once envelope is opened
  useEffect(() => {
    if (!isOpen || finishedTyping || prefersReducedMotion) return undefined;

    const currentPara = scene4.paragraphs[paraIndex];
    if (!currentPara) return undefined;

    // Trigger faint heartbeat sound + pulse on key emotional lines
    if (
      currentPara.heartbeat &&
      charIndex === 1 &&
      !triggeredHeartbeatsRef.current.has(paraIndex)
    ) {
      triggeredHeartbeatsRef.current.add(paraIndex);
      soundEngine.playHeartbeat();
      setHeartbeatPulse(true);
      setTimeout(() => setHeartbeatPulse(false), 900);
    }

    if (charIndex < currentPara.text.length) {
      const ch = currentPara.text[charIndex];
      const delay = ch === '.' || ch === ',' || ch === '—' ? 58 : 26;
      const t = setTimeout(() => setCharIndex((c) => c + 1), delay);
      return () => clearTimeout(t);
    }

    // Pause gently between paragraphs
    const nextTimer = setTimeout(() => {
      if (paraIndex + 1 < scene4.paragraphs.length) {
        setParaIndex((p) => p + 1);
        setCharIndex(0);
      } else {
        setFinishedTyping(true);
      }
    }, 460);

    return () => clearTimeout(nextTimer);
  }, [charIndex, finishedTyping, isOpen, paraIndex, prefersReducedMotion, scene4.paragraphs]);

  // Smoothly keep new typed lines in view inside the letter card only
  useEffect(() => {
    if (isOpen && scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({
        top: scrollBodyRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [isOpen, paraIndex, finishedTyping]);

  const handleOpenEnvelope = () => {
    if (isOpen) return;
    soundEngine.unlockAndStartMusic();
    soundEngine.playSparkle();
    if (prefersReducedMotion) {
      setParaIndex(scene4.paragraphs.length - 1);
      setCharIndex(scene4.paragraphs[scene4.paragraphs.length - 1]?.text.length || 0);
      setFinishedTyping(true);
    }
    setIsOpen(true);
  };

  const handleRevealAll = () => {
    setParaIndex(scene4.paragraphs.length - 1);
    setCharIndex(scene4.paragraphs[scene4.paragraphs.length - 1]?.text.length || 0);
    setFinishedTyping(true);
  };

  return (
    <motion.section
      key="scene-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -14 }}
      transition={{ duration: 0.7 }}
      className="scene-stage relative z-10 items-center justify-center"
    >
      <AnimatePresence mode="wait">
        {!isOpen ? (
          /* ===================== SEALED ENVELOPE ===================== */
          <motion.div
            key="envelope"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.06, y: -16 }}
            transition={{ duration: 0.55 }}
            className="flex flex-col items-center text-center"
          >
            <p className="mb-[clamp(0.75rem,2.5dvh,1.25rem)] text-[clamp(10px,2.5vw,12px)] font-semibold tracking-widest text-[#f8b4c8] uppercase">
              {scene4.envelopePrompt}
            </p>

            <motion.button
              type="button"
              onClick={handleOpenEnvelope}
              whileHover={prefersReducedMotion ? undefined : { scale: 1.04, y: -4 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
              aria-label="Open your birthday letter"
              className="group relative cursor-pointer rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379]"
            >
              {/* Soft outer glow */}
              <div
                aria-hidden="true"
                className="absolute -inset-4 rounded-[2rem] bg-[#f8b4c8]/25 blur-2xl transition group-hover:bg-[#f6d379]/30"
              />

              {/* Envelope SVG */}
              <svg
                viewBox="0 0 320 220"
                className="relative h-auto w-[clamp(210px,min(72vw,52dvh),352px)] drop-shadow-[0_20px_40px_rgba(0,0,0,0.55)]"
              >
                <defs>
                  <linearGradient id="envBody" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fff7f2" />
                    <stop offset="100%" stopColor="#f6d8e1" />
                  </linearGradient>
                  <linearGradient id="envFlap" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffeef4" />
                    <stop offset="100%" stopColor="#f5c6d6" />
                  </linearGradient>
                </defs>

                {/* Base envelope rectangle */}
                <rect
                  x="10"
                  y="18"
                  width="300"
                  height="186"
                  rx="18"
                  fill="url(#envBody)"
                  stroke="#e5a6bb"
                  strokeWidth="2.5"
                />

                {/* Bottom folds */}
                <path
                  d="M14 200 L160 112 L306 200"
                  fill="#fae3eb"
                  stroke="#e5a6bb"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />

                {/* Top flap */}
                <path
                  d="M14 24 L160 124 L306 24 Z"
                  fill="url(#envFlap)"
                  stroke="#e5a6bb"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />

                {/* Address ink lines */}
                <text
                  x="160"
                  y="168"
                  textAnchor="middle"
                  fill="#6e4354"
                  fontSize="13"
                  fontWeight="700"
                >
                  {scene4.envelopeTo}
                </text>
                <text
                  x="160"
                  y="186"
                  textAnchor="middle"
                  fill="#9b6a7c"
                  fontSize="10.5"
                >
                  {scene4.envelopeFrom}
                </text>

                {/* Sakura Wax Seal */}
                <g transform="translate(160, 118)">
                  <circle
                    r="23"
                    fill="#d95d84"
                    stroke="#f6d379"
                    strokeWidth="2.5"
                  />
                  <circle r="17" fill="#e67397" />
                  <text
                    x="0"
                    y="6"
                    textAnchor="middle"
                    fontSize="17"
                    fill="#fff7f2"
                  >
                    ♡
                  </text>
                </g>
              </svg>
            </motion.button>
          </motion.div>
        ) : (
          /* ===================== OPENED LETTER PAPER ===================== */
          <motion.article
            key="letter-paper"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: heartbeatPulse && !prefersReducedMotion ? [1, 1.015, 1] : 1,
            }}
            transition={{ duration: 0.65 }}
            className={`relative flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-[clamp(1.25rem,4vw,2rem)] border bg-[#fdf6f0] text-[#2f2329] shadow-[0_24px_65px_rgba(0,0,0,0.65)] ${
              heartbeatPulse
                ? 'border-[#f8b4c8] ring-4 ring-[#f8b4c8]/30'
                : 'border-[#f6d379]/50'
            }`}
          >
            {/* Fixed Letter Header */}
            <div className="shrink-0 px-[clamp(1rem,4vw,2.25rem)] pt-[clamp(0.9rem,2.6dvh,1.75rem)]">
              <div className="flex items-center justify-between border-b border-[#e8cfd7] pb-[clamp(0.5rem,1.5dvh,0.85rem)]">
                <div>
                  <p className="text-[clamp(10px,2.2vw,11px)] font-bold tracking-widest text-[#c95c81] uppercase">
                    17 January 2027
                  </p>
                  <h2 className="font-display text-[clamp(1.05rem,3.8vw,1.5rem)] font-bold leading-tight text-[#23192d]">
                    {scene4.title}
                  </h2>
                </div>
                <Heart className="h-5 w-5 shrink-0 fill-[#e67397] text-[#e67397]" />
              </div>
            </div>

            {/* Scrollable Letter Body (the ONLY place that scrolls, inside its own card with edge fades) */}
            <div
              ref={scrollBodyRef}
              className="letter-scroll-fade min-h-0 flex-1 px-[clamp(1rem,4vw,2.25rem)] py-[clamp(0.9rem,2.4dvh,1.5rem)]"
            >
              {/* Typewriter Paragraphs */}
              <div className="space-y-[clamp(0.65rem,1.8dvh,1rem)] text-[clamp(0.875rem,2.8vw,1rem)] leading-relaxed text-[#382a32]">
                {scene4.paragraphs.map((para, idx) => {
                  if (idx > paraIndex) return null;
                  const visibleText =
                    idx < paraIndex
                      ? para.text
                      : para.text.slice(0, charIndex);

                  return (
                    <p
                      key={idx}
                      className={`transition-colors duration-500 ${
                        para.heartbeat ? 'font-medium text-[#23192d]' : ''
                      }`}
                    >
                      {visibleText}
                      {idx === paraIndex && !finishedTyping && (
                        <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-[#c95c81] align-middle" />
                      )}
                    </p>
                  );
                })}
              </div>

              {/* Optional Personal Photos from config.assets.photos */}
              {finishedTyping && Array.isArray(assets.photos) && assets.photos.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-5 grid grid-cols-2 gap-3"
                >
                  {assets.photos.map((src, i) => (
                    <div
                      key={src}
                      className="overflow-hidden rounded-xl border border-[#e8cfd7] bg-white p-1.5 shadow-sm"
                    >
                      <img
                        src={src}
                        alt={`Memory ${i + 1}`}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.parentElement.style.display = 'none';
                        }}
                        className="h-28 w-full rounded-lg object-cover"
                      />
                    </div>
                  ))}
                </motion.div>
              )}

              {/* Japanese Closing + English Meaning + Signature */}
              <AnimatePresence>
                {finishedTyping && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55 }}
                    className="mt-6 border-t border-[#e8cfd7] pt-4 text-center"
                  >
                    <p className="font-serif-jp text-[clamp(0.95rem,3vw,1.15rem)] font-semibold text-[#b8466d]">
                      {scene4.japaneseClosing.jp}
                    </p>
                    {scene4.japaneseClosing.romaji && (
                      <p className="mt-1 text-xs italic text-[#7a5b67]">
                        {scene4.japaneseClosing.romaji}
                      </p>
                    )}
                    <p className="mt-1 text-[clamp(0.8rem,2.6vw,0.9rem)] font-medium text-[#382a32]">
                      {scene4.japaneseClosing.english}
                    </p>

                    <p className="mt-4 text-right font-display text-[clamp(0.8rem,2.6vw,0.9rem)] font-bold text-[#6e4354]">
                      {scene4.signature}
                    </p>

                    <motion.button
                      type="button"
                      whileHover={prefersReducedMotion ? undefined : { scale: 1.04 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                      onClick={() => {
                        soundEngine.playSparkle();
                        onComplete?.();
                      }}
                      className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#e67397] via-[#f08cae] to-[#f6d379] px-6 py-2.5 text-[clamp(0.85rem,2.8vw,0.95rem)] font-bold text-[#071327] shadow-[0_8px_24px_rgba(230,115,151,0.38)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b8466d]"
                    >
                      <Sparkles className="h-4 w-4" />
                      {scene4.nextButton}
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>

              {!finishedTyping && (
                <div className="mt-4 text-right">
                  <button
                    type="button"
                    onClick={handleRevealAll}
                    className="cursor-pointer text-xs font-medium text-[#9b6a7c] underline underline-offset-4 hover:text-[#6e4354]"
                  >
                    Read all at once
                  </button>
                </div>
              )}
            </div>
          </motion.article>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

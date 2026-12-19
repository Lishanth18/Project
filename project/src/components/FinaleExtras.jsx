import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { BookOpen, Mail, RotateCcw, Send, Sparkles, Ticket, X } from 'lucide-react';
import { CONFIG } from '../config';
import { soundEngine } from '../utils/soundEngine';

/**
 * Interactive Scratch Card using HTML5 <canvas>.
 */
function ScratchCardPanel({ data, reducedMotion }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const [revealed, setRevealed] = useState(false);
  const [pct, setPct] = useState(0);

  const initFoil = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#f6d379');
    grad.addColorStop(0.5, '#f8b4c8');
    grad.addColorStop(1, '#e7b95a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle sparkle dots on foil
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 36; i += 1) {
      const x = ((i * 53) % (w - 20)) + 10;
      const y = ((i * 37) % (h - 20)) + 10;
      ctx.beginPath();
      ctx.arc(x, y, (i % 3) + 1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#4a2335';
    ctx.font = 'bold 18px Quicksand, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(data.foilLabel, w / 2, h / 2);
    setRevealed(false);
    setPct(0);
  }, [data.foilLabel]);

  useEffect(() => {
    initFoil();
  }, [initFoil]);

  const measureScratched = () => {
    const canvas = canvasRef.current;
    if (!canvas || revealed) return;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    const total = canvas.width * canvas.height;
    // Sample every 8th pixel for instant 60fps check
    for (let i = 3; i < pixels.length; i += 32) {
      if (pixels[i] < 40) cleared += 1;
    }
    const ratio = cleared / (total / 8);
    setPct(Math.min(100, Math.round(ratio * 100)));
    if (ratio >= 0.52) {
      setRevealed(true);
      soundEngine.playSparkle();
      if (!reducedMotion) {
        confetti({
          particleCount: 55,
          spread: 70,
          origin: { y: 0.7 },
          colors: ['#f6d379', '#f8b4c8', '#fdf6f0'],
        });
      }
    }
  };

  const scratchAt = (clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas || revealed) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    const ctx = canvas.getContext('2d');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
  };

  return (
    <div className="space-y-2 text-center">
      <h4 className="font-display text-[clamp(0.95rem,3vw,1.125rem)] font-bold text-[#fdf6f0]">{data.title}</h4>
      <p className="text-[clamp(11px,2.3vw,12px)] text-[#cbd5e1]/85">{data.subtitle}</p>

      <div className="relative mx-auto h-[clamp(112px,18dvh,152px)] w-full max-w-sm overflow-hidden rounded-2xl border-2 border-[#f6d379]/60 bg-gradient-to-br from-[#fff5f8] to-[#ffe6ef] p-3 shadow-xl">
        {/* Secret message underneath foil */}
        <div className="flex h-full w-full flex-col items-center justify-center text-center">
          <span className="mb-1 rounded-full bg-[#e06c93]/15 px-3 py-0.5 text-[11px] font-bold text-[#b8466d]">
            {data.badge}
          </span>
          <p className="font-display text-sm font-bold leading-relaxed text-[#38212c] sm:text-base">
            {data.secretMessage}
          </p>
        </div>

        {/* Scratchable Canvas Foil */}
        <canvas
          ref={canvasRef}
          width={360}
          height={160}
          onPointerDown={(e) => {
            soundEngine.unlockAndStartMusic();
            drawingRef.current = true;
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current) return;
            scratchAt(e.clientX, e.clientY);
            measureScratched();
          }}
          onPointerUp={() => {
            drawingRef.current = false;
            measureScratched();
          }}
          onPointerLeave={() => {
            drawingRef.current = false;
          }}
          onTouchStart={(e) => {
            drawingRef.current = true;
            if (e.touches?.[0]) scratchAt(e.touches[0].clientX, e.touches[0].clientY);
          }}
          onTouchMove={(e) => {
            if (!drawingRef.current || !e.touches?.[0]) return;
            scratchAt(e.touches[0].clientX, e.touches[0].clientY);
            measureScratched();
          }}
          onTouchEnd={() => {
            drawingRef.current = false;
            measureScratched();
          }}
          style={{ touchAction: 'none' }}
          className={`absolute inset-0 h-full w-full cursor-crosshair transition-opacity duration-500 ${
            revealed ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        />
      </div>

      <div className="flex items-center justify-center gap-3 text-xs text-[#f8b4c8]/80">
        <span>{revealed ? '100% revealed! ♡' : `Scratched: ${pct}%`}</span>
        {revealed && (
          <button
            type="button"
            onClick={initFoil}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] text-[#fdf6f0] hover:bg-white/20"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * "Open When..." Sealed Envelopes Panel.
 */
function OpenWhenPanel({ data }) {
  const [activeLetter, setActiveLetter] = useState(null);

  return (
    <div className="space-y-2 text-center">
      <h4 className="font-display text-[clamp(0.95rem,3vw,1.125rem)] font-bold text-[#fdf6f0]">{data.title}</h4>
      <p className="text-[clamp(11px,2.3vw,12px)] text-[#cbd5e1]/85">{data.subtitle}</p>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {data.letters.map((letter) => (
          <button
            key={letter.id}
            type="button"
            onClick={() => {
              soundEngine.playPop();
              setActiveLetter(letter);
            }}
            className="group flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-2xl border border-[#f8b4c8]/35 bg-[#fdf6f0]/95 px-3 py-2 text-left text-[#3a2230] shadow-md transition hover:scale-[1.02] hover:border-[#f6d379]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#ffe3ec] text-base">
              {letter.emoji}
            </span>
            <span className="text-[clamp(11px,2.3vw,13px)] font-bold leading-snug">
              {letter.label}
            </span>
          </button>
        ))}
      </div>

      <AnimatePresence>
        {activeLetter && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6 }}
            className="relative mt-2 rounded-2xl border-2 border-[#f6d379]/60 bg-[#fff9f5] p-3.5 text-left text-[#36222c] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setActiveLetter(null)}
              aria-label="Close letter"
              className="absolute top-3 right-3 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#f8b4c8]/30 text-[#5c2b40] hover:bg-[#f8b4c8]/50"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-xs font-bold text-[#c95c81] uppercase">
              {activeLetter.emoji} {activeLetter.label}
            </p>
            <h5 className="mt-1 font-display text-base font-bold text-[#23192d]">
              {activeLetter.title}
            </h5>
            <p className="mt-2 text-sm leading-relaxed text-[#46313b]">
              {activeLetter.body}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * "Send Me Your Wish" Floating Sky Lantern + EmailJS / Formspree delivery.
 */
function WishLanternPanel({ data, recipientName, reducedMotion }) {
  const [wishText, setWishText] = useState('');
  const [sending, setSending] = useState(false);
  const [launchedLantern, setLaunchedLantern] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  const handleSendWish = async (e) => {
    e.preventDefault();
    const trimmed = wishText.trim();
    if (!trimmed || sending) return;

    soundEngine.unlockAndStartMusic();
    setSending(true);
    setStatusMsg('');

    let deliveredRemotely = false;
    try {
      if (data.provider === 'emailjs' && data.emailjs?.serviceId && data.emailjs?.templateId && data.emailjs?.publicKey) {
        const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service_id: data.emailjs.serviceId,
            template_id: data.emailjs.templateId,
            user_id: data.emailjs.publicKey,
            template_params: {
              from_name: recipientName,
              message: trimmed,
            },
          }),
        });
        deliveredRemotely = res.ok;
      } else if (data.formspreeEndpoint) {
        const res = await fetch(data.formspreeEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            name: recipientName,
            wish: trimmed,
          }),
        });
        deliveredRemotely = res.ok;
      }
    } catch {
      deliveredRemotely = false;
    }

    soundEngine.playSparkle();
    setLaunchedLantern({ id: Date.now(), text: trimmed });
    setWishText('');
    setSending(false);
    setStatusMsg(deliveredRemotely ? data.sentSuccessMessage : data.sentLocalNote);
  };

  return (
    <div className="relative space-y-2 overflow-hidden text-center">
      <h4 className="font-display text-[clamp(0.95rem,3vw,1.125rem)] font-bold text-[#fdf6f0]">{data.title}</h4>
      <p className="text-[clamp(11px,2.3vw,12px)] text-[#cbd5e1]/85">{data.subtitle}</p>
      <p className="mx-auto max-w-md rounded-xl border border-[#f6d379]/30 bg-[#f6d379]/10 px-3 py-1 text-[11px] font-medium text-[#f6d379]">
        {data.deliveryNote}
      </p>

      {/* Floating Lantern Animation */}
      <AnimatePresence>
        {launchedLantern && (
          <motion.div
            key={launchedLantern.id}
            initial={{ opacity: 0, y: 80, scale: 0.85 }}
            animate={
              reducedMotion
                ? { opacity: [0, 1, 0], y: 0 }
                : { opacity: [0, 1, 1, 0], y: [70, -18, -140, -230], x: [0, 12, -10, 6] }
            }
            transition={{ duration: 4.6, ease: 'easeOut' }}
            onAnimationComplete={() => setLaunchedLantern(null)}
            className="pointer-events-none mx-auto flex max-w-[230px] flex-col items-center"
          >
            <div className="relative rounded-2xl border border-[#f6d379] bg-gradient-to-b from-[#ffdf8e] via-[#f7a156] to-[#e06c55] px-4 py-3 text-[#381c0c] shadow-[0_0_32px_rgba(246,211,121,0.85)]">
              <span className="block text-base">🏮</span>
              <p className="mt-0.5 line-clamp-3 text-xs font-bold leading-snug">
                “{launchedLantern.text}”
              </p>
            </div>
            <div className="h-3 w-1 rounded-full bg-[#f6d379]/80 blur-[1px]" />
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSendWish} className="mx-auto max-w-md space-y-2">
        <textarea
          rows={2}
          value={wishText}
          onChange={(e) => setWishText(e.target.value)}
          placeholder={data.placeholder}
          className="w-full rounded-2xl border border-white/20 bg-[#071327]/70 px-3.5 py-2 text-sm text-[#fdf6f0] placeholder-[#cbd5e1]/45 focus:border-[#f6d379] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!wishText.trim() || sending}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#f8b4c8] to-[#f6d379] px-5 py-2 text-xs font-bold text-[#071327] shadow-lg transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
        >
          <Send className="h-4 w-4" />
          {sending ? data.sendingLabel : data.sendButton}
        </button>
      </form>

      {statusMsg && (
        <p className="text-xs font-medium text-[#f8b4c8]">{statusMsg}</p>
      )}
    </div>
  );
}

/**
 * Stroke-order paths for 誕生日 (tan-jō-bi = Birthday)
 * Each kanji is placed inside a 100x100 cell within viewBox="0 0 330 110".
 */
const KANJI_CHARS = [
  {
    char: '誕',
    strokes: [
      'M 22 18 L 28 24',
      'M 14 34 L 34 34',
      'M 17 46 L 31 46',
      'M 17 57 L 31 57',
      'M 17 69 L 17 85 L 31 85 L 31 69 Z',
      'M 56 18 C 52 20 46 22 42 23',
      'M 52 24 L 52 72',
      'M 42 42 L 62 42',
      'M 42 58 L 62 58',
      'M 36 28 L 41 28 L 37 52 L 42 52 C 42 68 38 80 32 88',
      'M 35 76 C 46 84 62 88 86 88',
    ],
  },
  {
    char: '生',
    strokes: [
      'M 134 20 C 130 34 124 44 118 52',
      'M 130 36 L 178 36',
      'M 152 16 L 152 86',
      'M 126 60 L 174 60',
      'M 116 86 L 184 86',
    ],
  },
  {
    char: '日',
    strokes: [
      'M 234 22 L 234 86',
      'M 234 22 L 284 22 L 284 86',
      'M 234 54 L 284 54',
      'M 234 86 L 284 86',
    ],
  },
];

const KANJI_STROKES = (() => {
  const list = [];
  let order = 0;
  for (const k of KANJI_CHARS) {
    for (let si = 0; si < k.strokes.length; si += 1) {
      list.push({
        key: `${k.char}-${si}`,
        char: k.char,
        d: k.strokes[si],
        order,
      });
      order += 1;
    }
  }
  return list;
})();

function KanjiQuizPanel({ data, reducedMotion }) {
  const [animNonce, setAnimNonce] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);

  const q = data.questions[qIdx];
  const isFinished = qIdx >= data.questions.length;

  return (
    <div className="space-y-2.5 text-center">
      <div>
        <h4 className="font-display text-[clamp(0.95rem,3vw,1.125rem)] font-bold text-[#fdf6f0]">{data.title}</h4>
        <p className="mt-0.5 text-[clamp(11px,2.3vw,12px)] text-[#cbd5e1]/85">{data.subtitle}</p>
      </div>

      {/* Stroke-order Animation Box for 誕生日 */}
      <div className="mx-auto max-w-md rounded-2xl border border-[#f8b4c8]/35 bg-[#071327]/75 p-3">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="font-jp text-[11px] font-bold text-[#f6d379]">
            {data.kanjiReading}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              setAnimNonce((n) => n + 1);
            }}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#fdf6f0] hover:bg-white/20"
          >
            <RotateCcw className="h-3 w-3" /> Replay
          </button>
        </div>

        <svg
          key={animNonce}
          viewBox="0 0 310 104"
          className="mx-auto h-[clamp(58px,11dvh,84px)] w-full max-w-[280px]"
          aria-label="Stroke order animation for 誕生日"
        >
          {/* Guide boxes */}
          {[8, 108, 208].map((bx) => (
            <g key={bx}>
              <rect
                x={bx}
                y="6"
                width="92"
                height="92"
                rx="10"
                fill="rgba(255,255,255,0.04)"
                stroke="rgba(248,180,200,0.22)"
                strokeWidth="1"
              />
              <line
                x1={bx + 46}
                y1="6"
                x2={bx + 46}
                y2="98"
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="3 3"
              />
              <line
                x1={bx}
                y1="52"
                x2={bx + 92}
                y2="52"
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="3 3"
              />
            </g>
          ))}

          {/* Faint reference paths */}
          {KANJI_STROKES.map((s) => (
            <path
              key={`bg-${s.key}`}
              d={s.d}
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Animated stroke-by-stroke drawing */}
          {KANJI_STROKES.map((s) => (
            <motion.path
              key={`fg-${s.key}`}
              d={s.d}
              fill="none"
              stroke={s.char === '誕' ? '#f8b4c8' : s.char === '生' ? '#f6d379' : '#7cb8f7'}
              strokeWidth="4.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0, opacity: 0.2 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{
                duration: reducedMotion ? 0 : 0.34,
                delay: reducedMotion ? 0 : s.order * 0.26,
                ease: 'easeInOut',
              }}
            />
          ))}
        </svg>
      </div>

      {/* Mini Quiz */}
      {!isFinished ? (
        <div className="mx-auto max-w-md rounded-2xl border border-white/15 bg-[#0d2240]/75 p-3 text-left">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#f8b4c8]">
            <span>Question {qIdx + 1} / {data.questions.length}</span>
            <span>Score: {score}</span>
          </div>
          <p className="font-display text-[clamp(12px,2.8vw,14px)] font-bold text-[#fdf6f0]">
            {q.question}
          </p>
          <div className="mt-2 space-y-1.5">
            {q.options.map((opt, idx) => {
              const picked = selected === idx;
              const isCorrect = idx === q.correctIndex;
              let cls =
                'border-white/20 bg-white/5 text-[#fdf6f0] hover:bg-white/15';
              if (selected !== null) {
                if (isCorrect) cls = 'border-emerald-400 bg-emerald-400/20 text-emerald-100';
                else if (picked) cls = 'border-rose-400 bg-rose-400/20 text-rose-100';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selected !== null}
                  onClick={() => {
                    setSelected(idx);
                    if (idx === q.correctIndex) {
                      setScore((s) => s + 1);
                      soundEngine.playSparkle();
                    } else {
                      soundEngine.playPop();
                    }
                  }}
                  className={`w-full cursor-pointer rounded-xl border px-3 py-1.5 text-left text-[clamp(11px,2.5vw,13px)] font-semibold transition ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div className="mt-3 flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
              <p className="text-xs font-medium text-[#f6d379]">
                {selected === q.correctIndex ? q.reactionRight : q.reactionWrong}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setQIdx((i) => i + 1);
                }}
                className="shrink-0 cursor-pointer rounded-full bg-[#f8b4c8] px-4 py-1.5 text-xs font-bold text-[#071327]"
              >
                {qIdx + 1 < data.questions.length ? 'Next →' : 'See Result ✨'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mx-auto max-w-md rounded-2xl border border-[#f6d379]/45 bg-[#0d2240]/85 p-5">
          <Sparkles className="mx-auto mb-1.5 h-6 w-6 text-[#f6d379]" />
          <p className="font-display text-base font-bold text-[#fdf6f0]">
            Quiz Complete: {score} / {data.questions.length} ★
          </p>
          <p className="mt-1 text-xs text-[#f8b4c8]">
            You’re officially ready for your birthday in Tokyo, Subi-sensei! 🇯🇵🌸
          </p>
          <button
            type="button"
            onClick={() => {
              setQIdx(0);
              setScore(0);
              setSelected(null);
            }}
            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-semibold text-[#fdf6f0] hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Play Again
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Tabbed Bonus Surprises Dock for Scene 5.
 */
export default function FinaleExtras({ onClose, className = '' }) {
  const prefersReducedMotion = useReducedMotion();
  const { extras, recipient } = CONFIG;
  const [activeTab, setActiveTab] = useState('scratch');

  const tabs = [
    { id: 'scratch', label: extras.scratchCard.tabLabel, icon: Ticket },
    { id: 'open-when', label: extras.openWhen.tabLabel, icon: Mail },
    { id: 'lantern', label: extras.wishLantern.tabLabel, icon: Sparkles },
    { id: 'quiz', label: extras.japaneseQuiz.tabLabel, icon: BookOpen },
  ];

  return (
    <section
      className={`relative w-full max-w-xl rounded-[clamp(1.25rem,3.5vw,2rem)] border border-[#f8b4c8]/30 bg-[#0d2240]/88 p-[clamp(0.85rem,2.5vw,1.35rem)] shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-xl ${className}`}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close bonus surprises"
          className="absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-[#fdf6f0] hover:bg-white/20"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      <h3 className="pr-8 text-center font-display text-[clamp(0.85rem,2.8vw,1rem)] font-extrabold tracking-wide text-[#f6d379] uppercase">
        {extras.sectionTitle}
      </h3>

      {/* Thumb-friendly Tab Pills */}
      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playPop();
                setActiveTab(tab.id);
              }}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[clamp(11px,2.3vw,12px)] font-bold transition ${
                active
                  ? 'bg-gradient-to-r from-[#f8b4c8] to-[#f6d379] text-[#071327] shadow-md'
                  : 'border border-white/20 bg-white/8 text-[#fdf6f0] hover:bg-white/15'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3.5">
        {activeTab === 'scratch' && (
          <ScratchCardPanel
            data={extras.scratchCard}
            reducedMotion={Boolean(prefersReducedMotion)}
          />
        )}
        {activeTab === 'open-when' && <OpenWhenPanel data={extras.openWhen} />}
        {activeTab === 'lantern' && (
          <WishLanternPanel
            data={extras.wishLantern}
            recipientName={recipient.nickname}
            reducedMotion={Boolean(prefersReducedMotion)}
          />
        )}
        {activeTab === 'quiz' && (
          <KanjiQuizPanel
            data={extras.japaneseQuiz}
            reducedMotion={Boolean(prefersReducedMotion)}
          />
        )}
      </div>
    </section>
  );
}

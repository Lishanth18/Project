import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { AlertCircle, Mail, Mic, MicOff, Sparkles, Volume2 } from 'lucide-react';
import { CONFIG } from '../config';
import { soundEngine } from '../utils/soundEngine';
import { useStageSize } from '../hooks/useStageSize';

const KANJI_VARIANTS = [
  ['お誕生日おめでとうございます', 'おたんじょうびおめでとうございます'],
  ['お誕生日おめでとう', 'おたんじょうびおめでとう'],
  ['誕生日おめでとう', 'たんじょうびおめでとう'],
  ['お誕生日', 'おたんじょうび'],
  ['誕生日', 'たんじょうび'],
  ['お早うございます', 'おはようございます'],
  ['お早う', 'おはよう'],
  ['有難うございます', 'ありがとうございます'],
  ['有難う', 'ありがとう'],
  ['御座います', 'ございます'],
];

function katakanaToHiragana(str) {
  return str.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

function normalizeSpeechText(raw) {
  if (!raw) return '';
  let s = String(raw).trim().toLowerCase();
  for (const [kanji, reading] of KANJI_VARIANTS) {
    s = s.split(kanji).join(reading);
  }
  s = katakanaToHiragana(s);
  return s.replace(/[\s\u3000、。！？!?.,・「」『』〜~ー\-'"’]+/g, '');
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

function similarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

function matchesAnyAccepted(transcripts, acceptedList) {
  const normalizedTargets = acceptedList.map(normalizeSpeechText).filter(Boolean);
  for (const raw of transcripts) {
    const norm = normalizeSpeechText(raw);
    if (!norm) continue;
    for (const target of normalizedTargets) {
      if (norm === target) return true;
      if (target.length >= 3 && (norm.includes(target) || target.includes(norm) && norm.length >= target.length - 1)) {
        return true;
      }
      if (similarity(norm, target) >= 0.74) {
        return true;
      }
    }
  }
  return false;
}

function detectInAppBrowser() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Instagram|FBAN|FBAV|WhatsApp|Line\/|MicroMessenger|Snapchat|\bwv\b/i.test(ua);
}

function speakJapanese(text) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = 0.9;
    utter.pitch = 1.05;
    const voices = window.speechSynthesis.getVoices?.() || [];
    const jpVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ja'));
    if (jpVoice) utter.voice = jpVoice;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speechSynthesis errors on unsupported browsers
  }
}

/**
 * Scene 3: "Magic Words"
 * - Cosy night room with table, curtains over window, sleeping Lisanth (supplied bear cutout)
 *   with original sleeping cap, breathing animation, and floating Zzz.
 * - Three spoken Japanese spells (Web Speech API ja-JP with fuzzy matching across 5 alternatives)
 *   plus always-available "Tap to cast the spell" fallback (prominent after 2 misses, 12s silence,
 *   unsupported/denied mic, non-HTTPS, in-app browser, or ?dev=nomic).
 */
export default function Scene3MagicWords({ onComplete }) {
  const prefersReducedMotion = useReducedMotion();
  const stage = useStageSize();
  const { scene3, assets, bears } = CONFIG;
  const spells = scene3.spells;

  const isNoMicDev = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('dev') === 'nomic';
  }, []);

  const isInAppBrowser = useMemo(() => detectInAppBrowser(), []);
  const isSecure = useMemo(
    () => (typeof window === 'undefined' ? true : Boolean(window.isSecureContext)),
    []
  );
  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }, []);

  // Room progression state
  // spellIndex: 0 (おはよう), 1 (ありがとう), 2 (お誕生日おめでとう), 3 (completed all)
  const [spellIndex, setSpellIndex] = useState(0);
  const [roomWarm, setRoomWarm] = useState(false);
  const [curtainsOpen, setCurtainsOpen] = useState(false);
  const [wakingStretch, setWakingStretch] = useState(false);
  const [lisanthReactionLine, setLisanthReactionLine] = useState('');
  const [showFireworkCaption, setShowFireworkCaption] = useState(false);
  const [showEnvelope, setShowEnvelope] = useState(false);
  const [isCastingTransition, setIsCastingTransition] = useState(false);

  // Speech & fallback state (transient only — never stored)
  const [isListening, setIsListening] = useState(false);
  const [heardText, setHeardText] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [failedTries, setFailedTries] = useState(0);
  const [silenceElapsed, setSilenceElapsed] = useState(false);
  const [micDenied, setMicDenied] = useState(false);

  const recognitionRef = useRef(null);
  const timersRef = useRef([]);
  const silenceTimerRef = useRef(null);
  const castGuardRef = useRef(false);

  const currentSpell = spells[Math.min(spellIndex, spells.length - 1)];

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      stopRecognition();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
    };
  }, [clearTimers, stopRecognition]);

  // 12-second silence timer per active spell so fallback becomes prominent
  useEffect(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (spellIndex >= spells.length || isCastingTransition) return undefined;

    silenceTimerRef.current = setTimeout(() => {
      setSilenceElapsed(true);
    }, 12000);

    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    };
  }, [isCastingTransition, spellIndex, spells.length]);

  const launchCelebrationFireworks = useCallback(() => {
    const burst = (x, y, delay) => {
      const id = setTimeout(() => {
        soundEngine.playFirework();
        if (!prefersReducedMotion) {
          confetti({
            particleCount: 70,
            spread: 360,
            startVelocity: 30,
            ticks: 80,
            gravity: 0.65,
            origin: { x, y },
            colors: ['#f6d379', '#f8b4c8', '#7cb8f7', '#fdf6f0'],
          });
        }
      }, delay);
      timersRef.current.push(id);
    };
    burst(0.5, 0.34, 40);
    burst(0.24, 0.28, 420);
    burst(0.76, 0.28, 820);
    burst(0.38, 0.22, 1280);
    burst(0.64, 0.24, 1720);
  }, [prefersReducedMotion]);

  const castCurrentSpell = useCallback(
    (playVoice = false) => {
      if (castGuardRef.current || spellIndex >= spells.length) return;
      castGuardRef.current = true;
      stopRecognition();
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

      const spell = spells[spellIndex];
      soundEngine.unlockAndStartMusic();
      if (playVoice) {
        speakJapanese(spell.phrase);
      }

      setIsCastingTransition(true);
      setFeedbackMsg('');
      setHeardText('');
      setLisanthReactionLine(spell.lisanthLine);

      if (spellIndex === 0) {
        // Spell 1: Lisanth wakes, squash-and-stretch, room warms up
        soundEngine.playSparkle();
        setRoomWarm(true);
        setWakingStretch(true);
        const t1 = setTimeout(() => setWakingStretch(false), 950);
        const t2 = setTimeout(() => {
          setSpellIndex(1);
          setFailedTries(0);
          setSilenceElapsed(false);
          setIsCastingTransition(false);
          castGuardRef.current = false;
        }, 2500);
        timersRef.current.push(t1, t2);
      } else if (spellIndex === 1) {
        // Spell 2: Curtains slide open to night window with lanterns & sakura
        soundEngine.playWhoosh();
        setTimeout(() => soundEngine.playSparkle(), 260);
        setCurtainsOpen(true);
        const t = setTimeout(() => {
          setSpellIndex(2);
          setFailedTries(0);
          setSilenceElapsed(false);
          setIsCastingTransition(false);
          castGuardRef.current = false;
        }, 2800);
        timersRef.current.push(t);
      } else {
        // Spell 3: Fireworks + caption + glowing envelope to Scene 4
        setShowFireworkCaption(true);
        launchCelebrationFireworks();
        const t = setTimeout(() => {
          setSpellIndex(3);
          setShowEnvelope(true);
          setIsCastingTransition(false);
          soundEngine.playSparkle();
          castGuardRef.current = false;
        }, 1900);
        timersRef.current.push(t);
      }
    },
    [launchCelebrationFireworks, spellIndex, spells, stopRecognition]
  );

  const handleListenPronunciation = () => {
    soundEngine.unlockAndStartMusic();
    soundEngine.playPop();
    speakJapanese(currentSpell.phrase);
  };

  const handleMicTap = () => {
    if (isCastingTransition || spellIndex >= spells.length) return;
    soundEngine.unlockAndStartMusic();

    if (isListening) {
      stopRecognition();
      return;
    }

    if (isNoMicDev || !speechSupported || !isSecure) {
      if (!speechSupported) setFeedbackMsg(scene3.unsupportedMessage);
      return;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setFeedbackMsg(scene3.unsupportedMessage);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'ja-JP';
      recognition.interimResults = true;
      recognition.maxAlternatives = 5;
      recognition.continuous = false;

      recognitionRef.current = recognition;
      setIsListening(true);
      setHeardText('');
      setFeedbackMsg('');
      soundEngine.playPop();

      let matchedInSession = false;

      recognition.onresult = (event) => {
        if (matchedInSession || castGuardRef.current) return;
        const latestIdx = event.results.length - 1;
        const result = event.results[latestIdx];
        if (!result) return;

        const alternatives = [];
        for (let i = 0; i < result.length; i += 1) {
          if (result[i]?.transcript) alternatives.push(result[i].transcript);
        }

        if (alternatives[0]) {
          setHeardText(alternatives[0]);
        }

        if (matchesAnyAccepted(alternatives, currentSpell.accepted)) {
          matchedInSession = true;
          castCurrentSpell(false);
          return;
        }

        if (result.isFinal) {
          setFailedTries((n) => n + 1);
          setFeedbackMsg(scene3.missMessage);
        }
      };

      recognition.onerror = (event) => {
        const err = event?.error || '';
        setIsListening(false);
        recognitionRef.current = null;

        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setMicDenied(true);
          setFeedbackMsg(scene3.micDeniedMessage);
        } else if (err === 'no-speech') {
          setFailedTries((n) => n + 1);
          setFeedbackMsg(scene3.noSpeechMessage);
        } else if (err === 'network') {
          setFailedTries((n) => n + 1);
          setFeedbackMsg(scene3.networkErrorMessage);
        } else if (err === 'aborted') {
          // User stopped or component reset; stay quiet
        } else {
          setFailedTries((n) => n + 1);
          setFeedbackMsg(scene3.missMessage);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognition.start();
    } catch {
      setIsListening(false);
      setFeedbackMsg(scene3.unsupportedMessage);
    }
  };

  const micUnavailable = isNoMicDev || !speechSupported || !isSecure || micDenied;
  const fallbackProminent =
    micUnavailable || failedTries >= 2 || silenceElapsed || isInAppBrowser;

  const isCompact = stage.availHeight < 620;
  const bearHeight = Math.round(
    Math.min(148, Math.max(84, stage.availHeight * (isCompact ? 0.19 : 0.22)))
  );

  // Sakura petals in open window
  const windowPetals = useMemo(
    () => [
      { left: '16%', delay: 0, dur: 4.4 },
      { left: '42%', delay: 1.1, dur: 5.0 },
      { left: '72%', delay: 0.6, dur: 4.7 },
      { left: '84%', delay: 1.8, dur: 5.2 },
    ],
    []
  );

  return (
    <motion.section
      key="scene-3"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -14 }}
      transition={{ duration: 0.55 }}
      className="scene-stage relative z-10 items-center justify-between"
    >
      {/* Room Atmosphere Warm-Up Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 transition-all duration-1000"
        style={{
          background: roomWarm
            ? 'radial-gradient(circle at 50% 35%, rgba(255, 206, 128, 0.22) 0%, rgba(248, 180, 200, 0.12) 42%, rgba(10, 22, 46, 0.65) 100%)'
            : 'radial-gradient(circle at 50% 35%, rgba(36, 56, 102, 0.35) 0%, rgba(4, 10, 24, 0.86) 80%)',
        }}
      />

      {/* Top Header */}
      <div className="w-full max-w-md shrink-0 text-center">
        <p className="text-[clamp(10px,2.2vw,11px)] font-semibold tracking-widest text-[#f6d379] uppercase">
          {scene3.eyebrow}
        </p>
        <h2 className="font-display text-[clamp(1.05rem,3.8vw,1.5rem)] font-bold leading-tight text-[#fdf6f0]">
          {scene3.title}
        </h2>
        <p className="mt-0.5 text-[clamp(10px,2.3vw,12px)] text-[#cbd5e1]/85">
          {scene3.subtitle}
        </p>

        {/* Progress dots for the 3 spells */}
        <div className="mt-1.5 flex items-center justify-center gap-2">
          {spells.map((sp, idx) => {
            const done = idx < spellIndex || showEnvelope;
            const active = idx === spellIndex && !showEnvelope;
            return (
              <span
                key={sp.id}
                className={`h-2 rounded-full transition-all duration-300 ${
                  done
                    ? 'w-6 bg-[#f6d379]'
                    : active
                      ? 'w-6 bg-[#f8b4c8]'
                      : 'w-2 bg-white/25'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Middle Cosy Night Room Stage (Window + Curtains + Table + Lisanth) */}
      <div className="relative my-[clamp(0.25rem,0.9dvh,0.6rem)] flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-end overflow-hidden rounded-[clamp(1.25rem,4vw,2rem)] border border-white/15 bg-[#091428]/80 px-4 pt-3 pb-0 shadow-[0_20px_55px_rgba(0,0,0,0.6)]">
        {/* Warm Lamp Glow Once Awake */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${
            roomWarm ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(255, 214, 150, 0.24) 0%, rgba(248, 180, 200, 0.08) 55%, transparent 80%)',
          }}
        />

        {/* Window Behind Lisanth (with heavy sliding curtains) */}
        <div className="relative mb-auto flex h-[clamp(96px,20dvh,168px)] w-[clamp(172px,54vw,246px)] shrink-0 items-center justify-center overflow-hidden rounded-t-3xl rounded-b-lg border-4 border-[#5a3b2e] bg-[#061229] shadow-inner">
          {/* Night Sky Inside Window: Crescent Moon, Stars, Lanterns, Sakura */}
          <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-[#081736] via-[#132952] to-[#1e355e]">
            {/* Crescent Moon & Stars */}
            <div className="absolute top-2.5 right-4 h-6 w-6 rounded-full bg-[#fdf3c7] shadow-[0_0_16px_rgba(253,243,199,0.7)]">
              <div className="absolute -top-0.5 -right-1 h-5 w-5 rounded-full bg-[#0b1b3d]" />
            </div>
            <span className="absolute top-3 left-5 text-[10px] text-[#fdf6f0]/80">✦</span>
            <span className="absolute top-8 left-12 text-[8px] text-[#f6d379]/75">✦</span>
            <span className="absolute top-6 right-14 text-[9px] text-[#f8b4c8]/75">✦</span>

            {/* Glowing Paper Lanterns (visible when curtains open) */}
            <div
              className={`transition-opacity duration-700 ${
                curtainsOpen ? 'opacity-100' : 'opacity-20'
              }`}
            >
              {/* Left & Right Glowing Lanterns */}
              {[
                { left: '16%', top: '18%', color: '#ff9ebb' },
                { left: '34%', top: '12%', color: '#f6d379' },
                { left: '62%', top: '16%', color: '#ff9ebb' },
              ].map((l, idx) => (
                <motion.div
                  key={idx}
                  animate={
                    prefersReducedMotion || !curtainsOpen
                      ? undefined
                      : { y: [0, -3, 0], rotate: [-2, 2, -2] }
                  }
                  transition={{ duration: 3 + idx * 0.4, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ left: l.left, top: l.top }}
                  className="absolute flex flex-col items-center"
                >
                  <div className="h-3 w-0.5 bg-[#f6d379]/60" />
                  <div
                    style={{ backgroundColor: l.color }}
                    className="h-6 w-4 rounded-full border border-[#543018]/40 shadow-[0_0_16px_rgba(246,211,121,0.85)]"
                  />
                </motion.div>
              ))}

              {/* Sakura Branch Silhouette + Floating Petals */}
              <svg
                viewBox="0 0 220 70"
                className="pointer-events-none absolute right-0 bottom-0 left-0 h-14 w-full"
              >
                <path
                  d="M 0 58 Q 52 38 98 46 T 185 32"
                  fill="none"
                  stroke="#3b2329"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {[28, 52, 76, 108, 138, 162, 182].map((cx, i) => (
                  <circle
                    key={cx}
                    cx={cx}
                    cy={i % 2 === 0 ? 40 : 32}
                    r={i % 2 === 0 ? 6 : 5}
                    fill="#f8b4c8"
                    opacity="0.92"
                  />
                ))}
              </svg>

              {!prefersReducedMotion &&
                curtainsOpen &&
                windowPetals.map((p, i) => (
                  <motion.span
                    key={i}
                    initial={{ y: -8, opacity: 0 }}
                    animate={{ y: 150, opacity: [0, 1, 0], x: [0, 10, -8] }}
                    transition={{
                      duration: p.dur,
                      delay: p.delay,
                      repeat: Infinity,
                      ease: 'linear',
                    }}
                    style={{ left: p.left }}
                    className="absolute top-0 text-[10px] text-[#ffd6e4]"
                  >
                    🌸
                  </motion.span>
                ))}
            </div>
          </div>

          {/* Window Mullion Crossbar */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-[#5a3b2e]/75" />
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-[#5a3b2e]/75" />
          </div>

          {/* Heavy Curtains (slide open on Spell 2: ありがとう) */}
          <motion.div
            aria-hidden="true"
            animate={{ x: curtainsOpen ? '-86%' : '0%' }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 1.15, ease: 'easeInOut' }}
            className="absolute inset-y-0 left-0 z-10 w-[52%] border-r-2 border-[#3c192b] bg-gradient-to-r from-[#58223d] via-[#753152] to-[#5d2440] shadow-lg"
          >
            <div className="h-full w-full opacity-25 [background:repeating-linear-gradient(90deg,transparent,transparent_12px,rgba(0,0,0,0.4)_12px,rgba(0,0,0,0.4)_16px)]" />
          </motion.div>
          <motion.div
            aria-hidden="true"
            animate={{ x: curtainsOpen ? '86%' : '0%' }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 1.15, ease: 'easeInOut' }}
            className="absolute inset-y-0 right-0 z-10 w-[52%] border-l-2 border-[#3c192b] bg-gradient-to-l from-[#58223d] via-[#753152] to-[#5d2440] shadow-lg"
          >
            <div className="h-full w-full opacity-25 [background:repeating-linear-gradient(90deg,transparent,transparent_12px,rgba(0,0,0,0.4)_12px,rgba(0,0,0,0.4)_16px)]" />
          </motion.div>
        </div>

        {/* Lisanth's Reaction Speech Bubble or Fireworks Caption */}
        <div className="relative z-20 mb-1 min-h-[2.2rem] w-full text-center">
          <AnimatePresence mode="wait">
            {showFireworkCaption ? (
              <motion.div
                key="fw-caption"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mx-auto inline-block rounded-2xl border border-[#f6d379]/70 bg-[#0d2240]/90 px-3.5 py-1.5 shadow-lg backdrop-blur-md"
              >
                <p className="font-serif-jp text-[clamp(0.95rem,3.4vw,1.2rem)] font-bold text-[#f6d379]">
                  お<ruby>誕<rt className="text-[9px] text-[#f8b4c8]">たん</rt></ruby><ruby>生<rt className="text-[9px] text-[#f8b4c8]">じょう</rt></ruby><ruby>日<rt className="text-[9px] text-[#f8b4c8]">び</rt></ruby>おめでとう, Subi
                </p>
                <p className="text-[clamp(10px,2.3vw,11px)] font-semibold text-[#fdf6f0]">
                  {scene3.finalCelebration.captionMeaning} ✨
                </p>
              </motion.div>
            ) : lisanthReactionLine ? (
              <motion.div
                key={lisanthReactionLine}
                initial={{ opacity: 0, y: 6, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                className="mx-auto inline-block max-w-[95%] rounded-2xl border border-[#f8b4c8]/55 bg-[#fff8f0]/95 px-3.5 py-1.5 text-center text-[#3a202c] shadow-lg"
              >
                <span className="mr-1 text-[10px] font-extrabold tracking-wider text-[#b8466d] uppercase">
                  {bears.lisanth.name}:
                </span>
                <span className="text-[clamp(11px,2.7vw,13px)] font-bold">
                  “{lisanthReactionLine}”
                </span>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Sleeping / Awake Lisanth Cutout on the Wooden Table */}
        <div className="relative z-20 flex w-full flex-col items-center">
          {/* Floating Zzz while sleeping */}
          <AnimatePresence>
            {!roomWarm && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -12 }}
                aria-hidden="true"
                className="pointer-events-none relative -mb-2 h-6 w-24"
              >
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    animate={
                      prefersReducedMotion
                        ? { opacity: 0.7 }
                        : { y: [0, -14 - i * 4], x: [0, 8 + i * 3], opacity: [0, 0.95, 0] }
                    }
                    transition={{
                      duration: 2.4,
                      delay: i * 0.65,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                    className="absolute right-2 bottom-0 font-display text-xs font-extrabold text-[#a5d8ff]"
                  >
                    Z
                  </motion.span>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bear Cutout + Original Sleeping Cap */}
          <motion.div
            animate={
              wakingStretch && !prefersReducedMotion
                ? {
                    scaleY: [0.92, 1.18, 0.95, 1.04, 1],
                    scaleX: [1.08, 0.88, 1.05, 0.98, 1],
                    y: [0, -10, 0],
                  }
                : !roomWarm && !prefersReducedMotion
                  ? {
                      scaleY: [1, 1.035, 1],
                      scaleX: [1, 0.985, 1],
                      rotate: [-1.5, 0.5, -1.5],
                    }
                  : { scaleY: 1, scaleX: 1, rotate: 0, y: 0 }
            }
            transition={
              wakingStretch
                ? { duration: 0.85, ease: 'easeInOut' }
                : !roomWarm
                  ? { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0.45 }
            }
            style={{ transformOrigin: '50% 90%' }}
            className="relative flex flex-col items-center"
          >
            {/* Original Sleeping Cap SVG on Lisanth's head while asleep */}
            <AnimatePresence>
              {!roomWarm && (
                <motion.svg
                  key="sleep-cap"
                  viewBox="0 0 80 56"
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0, y: -24, rotate: 24 }}
                  transition={{ duration: 0.55 }}
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-5 left-1/2 z-20 h-11 w-16 -translate-x-1/2 drop-shadow-md"
                >
                  <path
                    d="M 14 42 Q 30 6 66 16 Q 48 26 52 44 Z"
                    fill="#7cb8f7"
                    stroke="#fdf6f0"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <rect
                    x="11"
                    y="38"
                    width="44"
                    height="10"
                    rx="5"
                    fill="#fdf6f0"
                    stroke="#c6dcf8"
                    strokeWidth="1.5"
                  />
                  <circle cx="66" cy="16" r="6" fill="#fdf6f0" />
                </motion.svg>
              )}
            </AnimatePresence>

            <img
              src={assets.lisanthBear}
              alt={`${bears.lisanth.name} the brown bear`}
              draggable={false}
              style={{ height: `${bearHeight}px` }}
              className={`w-auto object-contain select-none transition-all duration-700 ${
                roomWarm
                  ? 'brightness-105 drop-shadow-[0_10px_18px_rgba(246,211,121,0.3)]'
                  : 'brightness-75 drop-shadow-[0_8px_14px_rgba(0,0,0,0.65)]'
              }`}
            />

            {/* Glowing Envelope Handed Over After Spell 3 */}
            <AnimatePresence>
              {showEnvelope && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.6, y: 12 }}
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1, scale: 1, y: 0 }
                      : { opacity: 1, scale: [1, 1.08, 1], y: [0, -4, 0] }
                  }
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                  onClick={() => {
                    soundEngine.playSparkle();
                    onComplete?.();
                  }}
                  aria-label={scene3.finalCelebration.envelopeButton}
                  className="absolute -right-5 bottom-1 z-30 flex cursor-pointer items-center justify-center rounded-2xl border-2 border-[#f6d379] bg-gradient-to-br from-[#fff5f8] to-[#f8b4c8] p-2 text-[#8c2f53] shadow-[0_0_26px_rgba(246,211,121,0.9)]"
                >
                  <Mail className="h-6 w-6" />
                </motion.button>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Wooden Table Surface */}
          <div
            aria-hidden="true"
            className="-mx-4 -mt-2 h-6 w-[calc(100%+2rem)] rounded-t-2xl border-t-2 border-[#b57c52] bg-gradient-to-b from-[#7a4b30] to-[#4e2d1b] shadow-[0_-6px_18px_rgba(0,0,0,0.45)]"
          />
        </div>
      </div>

      {/* Bottom Controls Card: Current Spell + Mic + Fallback + Privacy */}
      <div className="w-full max-w-md shrink-0">
        {!showEnvelope ? (
          <div className="rounded-[clamp(1.1rem,3.5vw,1.6rem)] border border-[#f8b4c8]/30 bg-[#0d2240]/88 px-[clamp(0.75rem,3vw,1.25rem)] py-[clamp(0.55rem,1.4dvh,0.95rem)] text-center shadow-xl backdrop-blur-xl">
            {/* Step badge + Listen button */}
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#f8b4c8] uppercase">
                {scene3.spellStepTemplate
                  .replace('{current}', String(Math.min(spellIndex + 1, spells.length)))
                  .replace('{total}', String(spells.length))}
              </span>

              <button
                type="button"
                onClick={handleListenPronunciation}
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-[#7cb8f7]/40 bg-[#7cb8f7]/15 px-3 py-0.5 text-[11px] font-bold text-[#a5d8ff] transition hover:bg-[#7cb8f7]/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7cb8f7]"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {scene3.listenButton}
              </button>
            </div>

            {/* Large Japanese Phrase + Hiragana + Romaji + English */}
            <div className="mt-1">
              <p className="font-serif-jp text-[clamp(1.35rem,5.2vw,1.9rem)] font-bold leading-tight text-[#f6d379]">
                {currentSpell.phrase}
              </p>
              <p className="font-jp mt-0.5 text-[clamp(11px,2.4vw,12px)] text-[#f8b4c8]">
                {currentSpell.hiragana} • <span className="italic">{currentSpell.romaji}</span>
              </p>
              <p className="text-[clamp(11px,2.5vw,13px)] font-semibold text-[#fdf6f0]">
                “{currentSpell.english}”
              </p>
            </div>

            {/* In-App Browser / HTTPS / Dev Notice */}
            {isInAppBrowser && (
              <p className="mt-1.5 inline-flex items-center gap-1 rounded-xl border border-[#f6d379]/40 bg-[#f6d379]/15 px-2.5 py-1 text-[11px] font-semibold text-[#f6d379]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {scene3.inAppBrowserNotice}
              </p>
            )}
            {!isSecure && !isInAppBrowser && (
              <p className="mt-1.5 text-[11px] font-medium text-[#f6d379]">
                {scene3.httpsNotice}
              </p>
            )}
            {isNoMicDev && (
              <p className="mt-1.5 text-[11px] font-medium text-[#a5d8ff]">
                {scene3.nomicDevNotice}
              </p>
            )}

            {/* Big Mic Button + Pulsing Ring + Fallback Button */}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
              {!isNoMicDev && (
                <div className="relative flex items-center justify-center">
                  {isListening && !prefersReducedMotion && (
                    <motion.span
                      aria-hidden="true"
                      animate={{ scale: [1, 1.42, 1], opacity: [0.7, 0, 0.7] }}
                      transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-0 rounded-full bg-[#f8b4c8]/45"
                    />
                  )}
                  <motion.button
                    type="button"
                    disabled={isCastingTransition || !speechSupported || !isSecure}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                    onClick={handleMicTap}
                    aria-label={isListening ? scene3.listeningLabel : scene3.micPromptLabel}
                    className={`relative z-10 inline-flex min-h-[clamp(44px,6.2dvh,52px)] cursor-pointer items-center gap-2 rounded-full px-5 py-2 text-[clamp(12px,2.8vw,14px)] font-extrabold shadow-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d379] disabled:cursor-not-allowed disabled:opacity-45 ${
                      isListening
                        ? 'bg-[#e06c93] text-white shadow-[0_0_26px_rgba(224,108,147,0.7)]'
                        : 'bg-gradient-to-r from-[#f8b4c8] via-[#f497b6] to-[#f6d379] text-[#071327] shadow-[0_6px_22px_rgba(248,180,200,0.45)]'
                    }`}
                  >
                    {speechSupported && isSecure ? (
                      <Mic className="h-4 w-4" />
                    ) : (
                      <MicOff className="h-4 w-4" />
                    )}
                    <span>{isListening ? scene3.listeningLabel : scene3.micPromptLabel}</span>
                  </motion.button>
                </div>
              )}

              {/* Always-present "Tap to cast the spell" fallback (prominent after 2 misses / 12s / no mic) */}
              <motion.button
                type="button"
                disabled={isCastingTransition}
                animate={
                  fallbackProminent && !prefersReducedMotion
                    ? {
                        boxShadow: [
                          '0 6px 22px rgba(246,211,121,0.4)',
                          '0 8px 34px rgba(248,180,200,0.85)',
                          '0 6px 22px rgba(246,211,121,0.4)',
                        ],
                      }
                    : undefined
                }
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                onClick={() => castCurrentSpell(true)}
                className={
                  fallbackProminent
                    ? 'inline-flex min-h-[clamp(42px,5.8dvh,48px)] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#f6d379] to-[#f8b4c8] px-4 py-2 text-[clamp(12px,2.7vw,14px)] font-extrabold text-[#071327] shadow-[0_6px_24px_rgba(246,211,121,0.5)] focus:outline-none focus-visible:ring-2 focus-visible:ring-white'
                    : 'inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#fdf6f0]/90 transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f8b4c8]'
                }
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{scene3.tapFallbackButton}</span>
              </motion.button>
            </div>

            {/* Transient Heard Transcript & Gentle Feedback */}
            {(heardText || feedbackMsg) && (
              <div aria-live="polite" className="mt-1.5 space-y-0.5">
                {heardText && (
                  <p className="font-jp truncate text-[11px] text-[#a5d8ff]">
                    {scene3.heardLabel} “{heardText}”
                  </p>
                )}
                {feedbackMsg && (
                  <p className="text-[11px] font-semibold text-[#f8b4c8]">{feedbackMsg}</p>
                )}
              </div>
            )}

            {/* Required On-Screen Privacy Line */}
            <p className="mt-1.5 text-[clamp(9.5px,2.1vw,10.5px)] leading-snug text-[#cbd5e1]/65">
              {scene3.privacyNote}
            </p>
          </div>
        ) : (
          /* Final Glowing Envelope Card leading to Scene 4 */
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[clamp(1.1rem,3.5vw,1.6rem)] border border-[#f6d379]/55 bg-[#0d2240]/92 px-4 py-3.5 text-center shadow-2xl backdrop-blur-xl"
          >
            <p className="text-xs font-semibold text-[#f8b4c8]">
              {scene3.finalCelebration.envelopePrompt}
            </p>
            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { scale: 1.04 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
              onClick={() => {
                soundEngine.playSparkle();
                onComplete?.();
              }}
              className="mt-2.5 inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#f8b4c8] via-[#f497b6] to-[#f6d379] px-6 py-2.5 text-sm font-extrabold text-[#071327] shadow-[0_8px_28px_rgba(246,211,121,0.5)] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Mail className="h-4 w-4" />
              {scene3.finalCelebration.envelopeButton}
            </motion.button>
          </motion.div>
        )}
      </div>
    </motion.section>
  );
}

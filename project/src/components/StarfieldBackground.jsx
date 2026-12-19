import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Ambient background layer supporting 'night' (Scene 1: dreamy night sky blended with
 * soft sakura pink & floating hearts) and 'ocean-sakura' (Scene 2+: ocean bubbles & sakura petals).
 * Animates only transform & opacity for 60fps mobile performance, honoring prefers-reduced-motion.
 */
export default function StarfieldBackground({ variant = 'night' }) {
  const prefersReducedMotion = useReducedMotion();

  const stars = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => ({
        id: i,
        left: `${(i * 23.7) % 100}%`,
        top: `${(i * 17.3 + 5) % 92}%`,
        size: i % 5 === 0 ? 3.2 : i % 3 === 0 ? 2.2 : 1.4,
        duration: 2.6 + (i % 5) * 0.9,
        delay: (i % 7) * 0.4,
        isGold: i % 6 === 0,
      })),
    []
  );

  const floatingHearts = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i,
        left: `${(i * 8.6 + 5) % 95}%`,
        size: 14 + (i % 4) * 5,
        duration: 9 + (i % 4) * 2.5,
        delay: (i % 5) * 1.1,
        drift: (i % 2 === 0 ? 1 : -1) * (12 + (i % 3) * 8),
      })),
    []
  );

  const petals = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i,
        left: `${(i * 8.9 + 4) % 96}%`,
        size: 11 + (i % 4) * 3,
        duration: 10 + (i % 5) * 2.4,
        delay: (i % 6) * 1.3,
        drift: (i % 2 === 0 ? 1 : -1) * (24 + (i % 3) * 14),
      })),
    []
  );

  const bubbles = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        left: `${(i * 7.4 + 3) % 96}%`,
        size: 6 + (i % 4) * 5,
        duration: 8 + (i % 4) * 2.5,
        delay: (i % 5) * 1.1,
      })),
    []
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
      style={{ zIndex: 0 }}
    >
      {/* Base gradient: soft sakura-pink blended with dreamy ocean night sky */}
      <div
        className="absolute inset-0 transition-colors duration-1000"
        style={{
          background:
            variant === 'ocean-sakura'
              ? 'radial-gradient(circle at 50% 25%, rgba(248, 180, 200, 0.16), transparent 55%), radial-gradient(circle at 80% 75%, rgba(27, 73, 120, 0.45), transparent 60%), linear-gradient(180deg, #061326 0%, #0b2447 52%, #132c4e 100%)'
              : 'radial-gradient(circle at 50% 35%, rgba(248, 180, 200, 0.28), transparent 62%), radial-gradient(circle at 82% 18%, rgba(246, 211, 121, 0.12), transparent 48%), radial-gradient(circle at 18% 82%, rgba(255, 160, 194, 0.22), transparent 55%), linear-gradient(180deg, #0a1733 0%, #1c1f44 52%, #2b2144 100%)',
        }}
      />

      {/* Soft ambient nebula glow */}
      <div
        className="absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full blur-3xl opacity-35"
        style={{
          background:
            variant === 'ocean-sakura'
              ? 'radial-gradient(circle, #f8b4c8 0%, transparent 70%)'
              : 'radial-gradient(circle, #ff9ebe 0%, transparent 70%)',
        }}
      />

      {/* Twinkling starfield */}
      {stars.map((star) => (
        <motion.span
          key={star.id}
          className="absolute rounded-full"
          style={{
            left: star.left,
            top: star.top,
            width: star.size,
            height: star.size,
            backgroundColor: star.isGold ? '#f6d379' : '#fdf6f0',
            boxShadow: star.isGold
              ? '0 0 8px rgba(246, 211, 121, 0.8)'
              : '0 0 6px rgba(255, 255, 255, 0.7)',
          }}
          animate={
            prefersReducedMotion
              ? { opacity: 0.65 }
              : {
                  opacity: [0.25, 0.95, 0.3],
                  scale: [0.9, 1.25, 0.9],
                }
          }
          transition={{
            duration: star.duration,
            delay: star.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}

      {/* Soft floating hearts for Scene 1 */}
      {variant === 'night' &&
        floatingHearts.map((heart) => (
          <motion.svg
            key={`heart-${heart.id}`}
            viewBox="0 0 24 24"
            className="absolute -bottom-8 opacity-40"
            style={{ left: heart.left, width: heart.size, height: heart.size }}
            animate={
              prefersReducedMotion
                ? { y: '-25dvh', opacity: 0.25 }
                : {
                    y: ['0dvh', '-112dvh'],
                    x: [0, heart.drift, -heart.drift * 0.5, 0],
                    scale: [0.85, 1.05, 0.9],
                    opacity: [0, 0.45, 0.35, 0],
                  }
            }
            transition={{
              duration: heart.duration,
              delay: heart.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <path
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              fill={heart.id % 2 === 0 ? '#ffb3c9' : '#ffd6e4'}
            />
          </motion.svg>
        ))}

      {/* Drifting sakura petals for Scene 2+ */}
      {variant === 'ocean-sakura' &&
        petals.map((petal) => (
          <motion.svg
            key={`petal-${petal.id}`}
            viewBox="0 0 24 24"
            className="absolute -top-8 opacity-65"
            style={{ left: petal.left, width: petal.size, height: petal.size }}
            animate={
              prefersReducedMotion
                ? { y: '25dvh', opacity: 0.35 }
                : {
                    y: ['-5dvh', '108dvh'],
                    x: [0, petal.drift, -petal.drift * 0.5, petal.drift * 0.4],
                    rotate: [0, 180, 360],
                    opacity: [0, 0.8, 0.75, 0],
                  }
            }
            transition={{
              duration: petal.duration,
              delay: petal.delay,
              repeat: Infinity,
              ease: 'linear',
            }}
          >
            <path
              d="M12 2C15.5 5 19 9 18 14C17.2 18 14 21 12 22C10 21 6.8 18 6 14C5 9 8.5 5 12 2Z"
              fill="#f8b4c8"
              fillOpacity="0.82"
            />
            <path
              d="M12 2C13.2 5.5 13 12 12 22"
              stroke="#ffd6e4"
              strokeWidth="0.9"
              strokeOpacity="0.7"
              fill="none"
            />
          </motion.svg>
        ))}

      {/* Ocean bubbles for Scene 2+ */}
      {variant === 'ocean-sakura' &&
        bubbles.map((bubble) => (
          <motion.span
            key={`bubble-${bubble.id}`}
            className="absolute -bottom-8 rounded-full border border-[#a5d8ff]/35 bg-[#a5d8ff]/10"
            style={{
              left: bubble.left,
              width: bubble.size,
              height: bubble.size,
            }}
            animate={
              prefersReducedMotion
                ? { y: '-35dvh', opacity: 0.25 }
                : {
                    y: ['0dvh', '-110dvh'],
                    x: [0, bubble.id % 2 === 0 ? 12 : -12, 0],
                    opacity: [0, 0.5, 0.4, 0],
                  }
            }
            transition={{
              duration: bubble.duration,
              delay: bubble.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
    </div>
  );
}

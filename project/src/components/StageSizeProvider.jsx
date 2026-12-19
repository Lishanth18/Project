import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StageSizeContext } from '../hooks/useStageSize';

/**
 * Provides a single ResizeObserver-measured stage size for the entire app
 * so every scene can scale cleanly across portrait phones, landscape phones,
 * tablets, and desktops without page overflow.
 */
export default function StageSizeProvider({ children }) {
  const stageRef = useRef(null);
  const [rect, setRect] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 390,
    height: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;

    const measure = () => {
      const box = el.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        setRect((prev) =>
          Math.abs(prev.width - box.width) < 0.5 && Math.abs(prev.height - box.height) < 0.5
            ? prev
            : { width: box.width, height: box.height }
        );
      }
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setRect((prev) =>
            Math.abs(prev.width - width) < 0.5 && Math.abs(prev.height - height) < 0.5
              ? prev
              : { width, height }
          );
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const value = useMemo(() => {
    const { width, height } = rect;
    const isLandscape = width > height;
    const isShort = height < 560;
    const isCompact = width < 380 || height < 640;
    const isWide = width >= 880 && height >= 540;

    // Matches .scene-stage padding reserves so scenes know exact inner usable area
    const headerReserve = Math.min(68.8, Math.max(53.6, height * 0.072));
    const bottomReserve = Math.min(20, Math.max(8, height * 0.02));
    const sideReserve = Math.min(24, Math.max(10.4, width * 0.025)) * 2;

    return {
      width,
      height,
      availWidth: Math.max(240, width - sideReserve),
      availHeight: Math.max(220, height - headerReserve - bottomReserve),
      isLandscape,
      isShort,
      isCompact,
      isWide,
    };
  }, [rect]);

  return (
    <StageSizeContext.Provider value={value}>
      <div
        ref={stageRef}
        className="stage-root relative text-[#fdf6f0]"
      >
        {children}
      </div>
    </StageSizeContext.Provider>
  );
}

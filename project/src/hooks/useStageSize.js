import { createContext, useContext } from 'react';

export const StageSizeContext = createContext({
  width: 390,
  height: 844,
  availWidth: 366,
  availHeight: 760,
  isLandscape: false,
  isShort: false,
  isCompact: false,
  isWide: false,
});

export function useStageSize() {
  return useContext(StageSizeContext);
}

/**
 * Computes a uniform CSS scale factor <= 1 so a block of design size
 * (designW x designH) always fits within the measured stage available bounds.
 */
export function getFittedScale(stage, designW, designH, minScale = 0.52) {
  const sx = stage.availWidth / designW;
  const sy = stage.availHeight / designH;
  return Math.max(minScale, Math.min(1, sx, sy));
}

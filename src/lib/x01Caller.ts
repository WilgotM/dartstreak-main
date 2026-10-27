const BASE = "/callers/russ-bray/";

export const RUSS_BRAY_GAME_ON = `${BASE}gameon.mp3`;

// 176, 178 and 179 are not reachable with three darts, so the pack omits them.
export const russBrayScore = (score: number): string => {
  const clamped = Math.min(180, Math.max(0, Math.round(score)));
  return `${BASE}${clamped}.mp3`;
};

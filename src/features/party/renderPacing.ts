// Use rAF time for scheduling only. Game clocks keep advancing across skipped frames.
export function createTVPacing() {
  let interval = 0;
  let deadline = 0;
  let last = 0;
  let pressure = 0;
  let halfRate = false;
  let scale = 1;

  return {
    ratio(width: number, height: number) {
      return (
        Math.min(
          window.devicePixelRatio || 1,
          Math.sqrt((1280 * 720) / (width * height)),
        ) * scale
      );
    },
    due(now: number, idle: boolean, changed: boolean) {
      const step = 1000 / (idle || halfRate ? 30 : 60);
      const reset = changed || interval !== step || now - last > 200;
      if (!reset && now + 1 < deadline) return false;

      // Carry fractional refresh intervals across callbacks on 90/120/144 Hz displays.
      // Drop missed slots instead of trying to catch up with back-to-back frames.
      deadline =
        (reset ? now : deadline + Math.floor((now + 1 - deadline) / step) * step) + step;
      interval = step;
      if (reset) pressure = 0;
      else pressure = Math.max(0, pressure + now - last - step * 1.12);
      last = now;
      return true;
    },
    // Prefer full resolution at a locked 30 before reducing the drawing buffer.
    // Keep the chosen tier for the session to avoid resize oscillation.
    adapt(idle: boolean) {
      if (pressure < 220) return false;
      pressure = 0;
      if (!idle && !halfRate) {
        halfRate = true;
        return false;
      }
      if (scale <= 2 / 3) return false;
      scale = scale === 1 ? 5 / 6 : 2 / 3;
      return true;
    },
  };
}

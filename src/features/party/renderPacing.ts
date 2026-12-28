// Use rAF time for scheduling only. Game clocks keep advancing across skipped frames.
export function createTVPacing() {
  let interval = 0;
  let deadline = 0;
  let last = 0;
  let pressure = 0;
  let halfRate = false;
  let scale = 1;
  let previousCallback = -1;
  let fiftyHzSamples = 0;

  return {
    // Shader compilation and the opening flyover can be considerably more
    // expensive than play. Retry full cadence at a new shot, never mid-flight.
    beginShot() {
      halfRate = false;
      pressure = 0;
      interval = 0;
    },
    ratio(width: number, height: number) {
      return (
        Math.min(
          window.devicePixelRatio || 1,
          Math.sqrt((1280 * 720) / (width * height)),
        ) * scale
      );
    },
    due(now: number, idle: boolean, changed: boolean) {
      // Sample all callbacks, including skipped previews. At 50 Hz a
      // 30 fps preview would alternate 20 and 40 ms frames.
      const delta = now - previousCallback;
      previousCallback = now;
      if (delta > 18.5 && delta < 21.5)
        fiftyHzSamples = Math.min(12, fiftyHzSamples + 1);
      else if (delta > 0 && delta < 18.5)
        fiftyHzSamples = Math.max(0, fiftyHzSamples - 1);
      const step = idle || halfRate ? (fiftyHzSamples >= 8 ? 40 : 1000 / 30) : 1000 / 60;
      const reset = changed || interval !== step || now - last > 200;
      if (!reset && now + 1 < deadline) return false;

      // Carry fractional refresh intervals across callbacks on 90/120/144 Hz displays.
      // Drop missed slots instead of trying to catch up with back-to-back frames.
      deadline =
        (reset ? now : deadline + Math.floor((now + 1 - deadline) / step) * step) + step;
      interval = step;
      // A 50 Hz HDMI output delivers a frame every 20 ms. Treat that
      // cadence as healthy instead of permanently switching it to 30 fps.
      if (reset) pressure = 0;
      else pressure = Math.max(0, pressure + now - last - Math.max(22, step * 1.12));
      last = now;
      return true;
    },
    // Prefer full resolution at half refresh before reducing the drawing buffer.
    // Keep the chosen buffer size for the session to avoid resize oscillation.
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

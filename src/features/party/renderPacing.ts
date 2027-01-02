// Use rAF time for scheduling only. Game clocks keep advancing across skipped frames.
export function createTVPacing(minimumHeight: 720 | 900 = 720) {
  let interval = 0;
  let deadline = 0;
  let last = 0;
  let pressure = 0;
  let halfRate = false;
  let healthyFrames = 0;
  // Full HD, 900p, 720p. Resize the 3D canvas only, never the DOM overlay.
  const scales = minimumHeight === 900 ? [1, 5 / 6] : [1, 5 / 6, 2 / 3];
  let level = 0;
  let resize = false;
  let previousCallback = -1;
  let fiftyHzSamples = 0;

  return {
    // Shader compilation and the opening flyover can be considerably more
    // expensive than play. Retry full cadence at a new shot, never mid-flight.
    beginShot(newScene = false) {
      // Retry one tier after roughly two seconds of healthy active play.
      // Increase resolution only at a shot boundary, never mid-flight.
      if (level > 0 && (newScene || healthyFrames >= 100)) {
        level = newScene ? 0 : level - 1;
        resize = true;
      }
      if (newScene || resize) healthyFrames = 0;
      halfRate = false;
      pressure = 0;
      interval = 0;
    },
    ratio(width: number, height: number) {
      return (
        Math.min(
          (window.devicePixelRatio || 1) * (window.visualViewport?.scale || 1),
          Math.sqrt((1920 * 1080) / (width * height)),
        ) * scales[level]
      );
    },
    due(now: number, idle: boolean, changed: boolean) {
      // Sample all callbacks, including skipped previews. At 50 Hz a
      // 30 fps preview would alternate 20 and 40 ms frames.
      const delta = now - previousCallback;
      previousCallback = now;
      if ((delta > 18.5 && delta < 21.5) || (delta > 38.5 && delta < 41.5))
        fiftyHzSamples = Math.min(12, fiftyHzSamples + 1);
      else if (delta > 0 && delta < 18.5)
        fiftyHzSamples = Math.max(0, fiftyHzSamples - 1);
      const fiftyHz = fiftyHzSamples >= 8;
      const slow = idle || halfRate;
      const step = (fiftyHz ? 20 : 1000 / 60) * (slow ? 2 : 1);
      const reset = changed || interval !== step || now - last > 200;
      // At native 50 Hz even a slightly early callback is a display slot.
      if (!reset && (!fiftyHz || slow) && now + 1 < deadline) return false;

      // Carry fractional refresh intervals across callbacks on 90/120/144 Hz displays.
      // Drop missed slots instead of trying to catch up with back-to-back frames.
      deadline =
        (reset || (fiftyHz && !slow)
          ? now
          : deadline + Math.floor((now + 1 - deadline) / step) * step) + step;
      interval = step;
      // A 50 Hz HDMI output delivers a frame every 20 ms. Treat that
      // cadence as healthy instead of permanently switching it to 30 fps.
      const elapsed = now - last;
      if (reset || idle || halfRate) {
        pressure = 0;
      } else {
        // Cap the weight of an isolated GC/shader stall. Repeated missed
        // refreshes should drop one tier, then measure the new cost afresh.
        pressure = Math.max(0, pressure + Math.min(20, elapsed - 23));
      }
      last = now;
      return true;
    },
    adapt(idle: boolean, active = !idle) {
      if (resize) {
        resize = false;
        return true;
      }
      if (idle || halfRate) return false;
      if (level > 0 && active) {
        healthyFrames = pressure < 12 ? Math.min(100, healthyFrames + 1) : 0;
      }
      if (pressure < 150) return false;
      healthyFrames = 0;
      pressure = 0;
      if (level < scales.length - 1) {
        level++;
        return true;
      }
      halfRate = true;
      return false;
    },
  };
}

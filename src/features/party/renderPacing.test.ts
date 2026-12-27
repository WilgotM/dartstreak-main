// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createTVPacing } from "./renderPacing";

describe("TV renderer pacing", () => {
  it.each([60, 90, 120, 144])("paces play and previews on a %i Hz display", (hz) => {
    for (const idle of [true, false]) {
      const pacing = createTVPacing();
      let frames = 0;
      for (let i = 0; i < hz * 5; i++) {
        if (!pacing.due((1000 * i) / hz, idle, false)) continue;
        frames++;
        expect(pacing.adapt(idle)).toBe(false);
      }
      expect(frames).toBe(idle ? 150 : 300);
    }
  });

  it("holds 720p at 30 fps, then scales only on further sustained misses", () => {
    const pacing = createTVPacing();
    let now = 0;
    for (let i = 0; i < 100; i++) {
      now += 1000 / 30;
      expect(pacing.due(now, false, false)).toBe(true);
      expect(pacing.adapt(false)).toBe(false);
    }
    expect(pacing.due(now + 17, false, false)).toBe(false);
    expect(pacing.ratio(3840, 2160)).toBeCloseTo(1 / 3);
    for (let i = 0; i < 100; i++) {
      now += 50;
      if (pacing.due(now, false, false)) pacing.adapt(false);
    }
    expect(pacing.ratio(1280, 720)).toBeCloseTo(2 / 3);
  });

  it("renders input immediately and ignores tab suspension", () => {
    const pacing = createTVPacing();
    expect(pacing.due(0, true, true)).toBe(true);
    expect(pacing.due(10, true, true)).toBe(true);
    expect(pacing.due(10000, true, false)).toBe(true);
    expect(pacing.adapt(true)).toBe(false);
    expect(pacing.due(10005, false, false)).toBe(true);
  });
});

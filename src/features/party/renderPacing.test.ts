// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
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

  it("keeps every refresh on 50 Hz HDMI output", () => {
    const pacing = createTVPacing();
    for (let frame = 0; frame < 600; frame++) {
      expect(pacing.due(frame * 20, false, false)).toBe(true);
      expect(pacing.adapt(false)).toBe(false);
    }
  });

  it("keeps early 50 Hz callbacks and skips alternate slots only under sustained overload", () => {
    const pacing = createTVPacing();
    for (let i = 0; i < 80; i++) {
      expect(pacing.due(i * 20 + (i % 2 ? 1.2 : 0), false, false)).toBe(true);
      expect(pacing.adapt(false)).toBe(false);
    }
    for (let i = 0; i < 60; i++) {
      if (pacing.due(1600 + i * 40, false, false)) pacing.adapt(false);
    }
    expect(pacing.due(3980, false, false)).toBe(false);
    pacing.beginShot();
    expect(pacing.due(3980, false, true)).toBe(true);
    expect(pacing.ratio(1920, 1080)).toBeCloseTo(2 / 3);
  });

  it("uses even preview intervals at 50 Hz, then starts the shot immediately", () => {
    const pacing = createTVPacing();
    const rendered: number[] = [];
    for (let i = 0; i < 80; i++) {
      if (pacing.due(i * 20, true, false) && i > 20) rendered.push(i);
    }
    expect(rendered).toHaveLength(29);
    expect(rendered.slice(1).every((n, i) => n - rendered[i] === 2)).toBe(true);
    expect(pacing.due(1590, false, true)).toBe(true);
  });

  it("targets native pixels and caps a 4K surface at 1080p", () => {
    const pacing = createTVPacing();
    expect(pacing.ratio(3840, 2160)).toBeCloseTo(0.5);
    expect(pacing.ratio(1920, 1080)).toBe(1);
  });

  it("maps WebView density and page scale to the actual display", () => {
    vi.stubGlobal("devicePixelRatio", 2);
    vi.stubGlobal("visualViewport", { scale: 0.75 });
    try {
      expect(createTVPacing().ratio(1280, 720)).toBe(1.5);
      expect(createTVPacing().ratio(640, 360)).toBe(1.5);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("reduces resolution before cadence and retries native size on a new course", () => {
    const pacing = createTVPacing();
    const ratios = [];
    for (let i = 0; i < 80; i++) {
      if (pacing.due(i * 40, false, false) && pacing.adapt(false))
        ratios.push(pacing.ratio(1920, 1080));
    }
    expect(ratios).toEqual([5 / 6, 2 / 3]);
    pacing.beginShot(true);
    expect(pacing.adapt(false)).toBe(true);
    expect(pacing.ratio(1920, 1080)).toBe(1);
  });

  it("keeps the curling buffer at or above 900p under sustained pressure", () => {
    vi.stubGlobal("devicePixelRatio", 2);
    vi.stubGlobal("visualViewport", { scale: 0.75 });
    try {
      const pacing = createTVPacing(900);
      expect(pacing.ratio(1280, 720)).toBe(1.5);
      for (let i = 0; i < 120; i++) {
        if (pacing.due(i * 40, false, false)) pacing.adapt(false);
        expect(pacing.ratio(1280, 720)).toBeGreaterThanOrEqual(1.25);
      }
      expect(pacing.ratio(1280, 720)).toBe(1.25);
      pacing.beginShot(true);
      expect(pacing.ratio(1280, 720)).toBe(1.5);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("ignores an isolated stall and never penalizes play for a slow preview", () => {
    const pacing = createTVPacing();
    for (let i = 0; i < 100; i++) {
      if (pacing.due(i * 80, true, false)) expect(pacing.adapt(true)).toBe(false);
    }
    pacing.beginShot();
    for (let i = 0; i < 100; i++) {
      pacing.due(8000 + i * 20 + (i >= 20 ? 140 : 0), false, false);
      expect(pacing.adapt(false)).toBe(false);
    }
  });

  it("recovers full cadence on a new shot after a slow flyover", () => {
    const pacing = createTVPacing();
    for (let frame = 0; frame < 60; frame++) {
      if (pacing.due(frame * 1000 / 30, false, false)) pacing.adapt(false);
    }
    pacing.beginShot();
    for (let i = 0; i < 80; i++)
      expect(pacing.due(2000 + i * 20, false, false)).toBe(true);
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

describe("TV resolution recovery", () => {
  it("only retries 1080p between shots after sustained full-rate play", () => {
    const pacing = createTVPacing();
    let now = 0;
    function run(count: number, ms: number, preview = false) {
      for (let i = 0; i < count; i++) {
        now += ms;
        if (pacing.due(now, preview, false)) pacing.adapt(preview);
      }
    }
    run(20, 20); // Establish the 50 Hz display cadence before overload.
    run(12, 40);
    expect(pacing.ratio(1920, 1080)).toBeCloseTo(5 / 6);
    run(240, 20, true);
    for (let i = 0; i < 150; i++) {
      now += 20;
      if (pacing.due(now, false, false)) pacing.adapt(false, false);
    }
    pacing.beginShot();
    expect(pacing.adapt(false)).toBe(false);
    run(65, 20);
    pacing.beginShot();
    expect(pacing.ratio(1920, 1080)).toBeCloseTo(5 / 6);
    run(65, 20);
    expect(pacing.ratio(1920, 1080)).toBeCloseTo(5 / 6);
    pacing.beginShot();
    expect(pacing.adapt(false)).toBe(true);
    expect(pacing.ratio(1920, 1080)).toBe(1);
    expect(pacing.adapt(false)).toBe(false);
  });
});

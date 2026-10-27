import { describe, expect, it } from "vitest";
import { RUSS_BRAY_GAME_ON, russBrayScore } from "@/lib/x01Caller";

describe("Russ Bray caller clips", () => {
  it("maps visit totals to the matching score clip", () => {
    expect(russBrayScore(0)).toBe("/callers/russ-bray/0.mp3");
    expect(russBrayScore(180)).toBe("/callers/russ-bray/180.mp3");
  });
  it("clamps and rounds out-of-range scores", () => {
    expect(russBrayScore(-5)).toBe("/callers/russ-bray/0.mp3");
    expect(russBrayScore(400)).toBe("/callers/russ-bray/180.mp3");
    expect(russBrayScore(99.6)).toBe("/callers/russ-bray/100.mp3");
  });
  it("exposes the leg-start clip", () => {
    expect(RUSS_BRAY_GAME_ON).toBe("/callers/russ-bray/gameon.mp3");
  });
});

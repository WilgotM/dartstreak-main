// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { advanceX01Match, createX01Match, DEFAULT_X01_SETTINGS, makeX01Dart, throwX01Dart } from "@/lib/x01Match";
import useX01Caller from "@/hooks/useX01Caller";

const game = (settings = {}) => createX01Match({ ...DEFAULT_X01_SETTINGS, startScore: 60, ...settings }, "human");

describe("X01 caller announcements", () => {
  it("opens the leg, calls the visit total and opens the next leg", () => {
    const play = vi.fn();
    const first = game();
    const { rerender } = renderHook(({ match, enabled }) => useX01Caller(match, enabled, play),
      { initialProps: { match: first, enabled: true } });
    expect(play).toHaveBeenLastCalledWith("/callers/russ-bray/gameon.mp3");

    let match = first;
    for (let dart = 0; dart < 3; dart++) {
      match = throwX01Dart(match, makeX01Dart(19));
      rerender({ match, enabled: true });
    }
    expect(match.phase).toBe("visitEnd");
    expect(play).toHaveBeenLastCalledWith("/callers/russ-bray/57.mp3");

    rerender({ match: advanceX01Match(match), enabled: true });
    expect(play).toHaveBeenLastCalledWith("/callers/russ-bray/57.mp3");
  });

  it("calls the checkout total when a leg ends", () => {
    const play = vi.fn();
    const match = game({ startScore: 40 });
    const { rerender } = renderHook(({ match }) => useX01Caller(match, true, play), { initialProps: { match } });
    const legEnd = throwX01Dart(match, makeX01Dart(20, 2));
    expect(legEnd.phase).toBe("legEnd");
    rerender({ match: legEnd });
    expect(play).toHaveBeenLastCalledWith("/callers/russ-bray/40.mp3");
    rerender({ match: advanceX01Match(legEnd) });
    expect(play).toHaveBeenLastCalledWith("/callers/russ-bray/gameon.mp3");
  });

  it("stays silent while disabled", () => {
    const play = vi.fn();
    const { rerender } = renderHook(({ match, enabled }) => useX01Caller(match, enabled, play),
      { initialProps: { match: game(), enabled: false } });
    let match = game();
    for (let dart = 0; dart < 3; dart++) {
      match = throwX01Dart(match, makeX01Dart(19));
      rerender({ match, enabled: false });
    }
    expect(play).not.toHaveBeenCalled();
  });
});

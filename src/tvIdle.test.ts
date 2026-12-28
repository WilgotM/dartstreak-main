// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { startTVNavigation } from "./tvNavigation";

it("hides idle TV focus after ten seconds and preserves the remote target", () => {
  vi.useFakeTimers();
  const button = document.createElement("button");
  document.body.append(button);
  try {
    startTVNavigation();
    button.focus();
    vi.advanceTimersByTime(9999);
    expect(document.documentElement.classList.contains("tv-idle")).toBe(false);
    vi.advanceTimersByTime(1);
    expect(document.documentElement.classList.contains("tv-idle")).toBe(true);
    expect(document.activeElement).toBe(button);
    button.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(document.documentElement.classList.contains("tv-idle")).toBe(false);
  } finally {
    button.remove();
    vi.useRealTimers();
  }
});

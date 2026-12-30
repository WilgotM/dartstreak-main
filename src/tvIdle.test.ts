// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { startTVNavigation } from "./tvNavigation";

it("reveals match focus for three seconds and consumes only the wake-up OK", () => {
  vi.useFakeTimers();
  const match = document.createElement("div");
  match.dataset.tvPlaying = "true";
  const button = document.createElement("button");
  match.append(button);
  document.body.append(match);
  const visible = () => match.hasAttribute("data-tv-navigating");
  const press = (key = "Enter", repeat = false) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key, repeat, bubbles: true, cancelable: true }),
    );
  try {
    startTVNavigation();
    button.focus();
    expect(visible()).toBe(false);
    expect(press()).toBe(false);
    expect(visible()).toBe(true);
    expect(press("Enter", true)).toBe(false);
    expect(press()).toBe(true);
    vi.advanceTimersByTime(2999);
    expect(visible()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(visible()).toBe(false);
    expect(document.activeElement).toBe(button);
    press("ArrowRight");
    expect(visible()).toBe(true);
    vi.advanceTimersByTime(3000);
    const dialog = document.createElement("dialog");
    dialog.open = true;
    dialog.append(document.createElement("button"));
    match.append(dialog);
    dialog.querySelector("button")!.focus();
    expect(press()).toBe(true);
    dialog.remove();
    match.dataset.tvPlaying = "false";
    button.focus();
    expect(press()).toBe(true);
  } finally {
    match.remove();
    vi.useRealTimers();
  }
});

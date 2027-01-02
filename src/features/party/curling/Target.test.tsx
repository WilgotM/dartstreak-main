// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import i18n, { ready } from "@/i18n";
import { shotAt } from "../dartPosition";
import Target from "./Target";

afterEach(cleanup);

it("adjusts the aim, ignores held OK and restores the keyboard after each stone", async () => {
  await ready;
  await i18n.changeLanguage("en");
  const onThrow = vi.fn();
  const onAim = vi.fn();
  const dial = (enabled: boolean) => (
    <Target stones={[]} aim={shotAt(0, 0)} onAim={onAim} onThrow={enabled ? onThrow : undefined} />
  );
  const view = render(dial(true));
  const target = screen.getByRole("button");
  expect(document.activeElement).toBe(target);
  fireEvent.keyDown(target, { key: "ArrowRight" });
  expect(onAim).toHaveBeenLastCalledWith(shotAt(0.025, 0));
  fireEvent.keyDown(target, { key: "ArrowUp", shiftKey: true });
  expect(onAim).toHaveBeenLastCalledWith(shotAt(0, -0.12));
  fireEvent.keyDown(target, { key: "Enter" });
  fireEvent.keyDown(target, { key: "Enter", repeat: true });
  expect(onThrow).toHaveBeenCalledOnce();
  expect(onThrow).toHaveBeenCalledWith(shotAt(0, 0));
  view.rerender(dial(false));
  expect(screen.queryByRole("button")).toBeNull();
  view.rerender(dial(true));
  expect(document.activeElement).toBe(screen.getByRole("button"));
});

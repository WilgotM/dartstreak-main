// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import i18n, { ready } from "@/i18n";
import { MatchMenu } from "./MatchMenu";

beforeAll(async () => {
  await ready;
  await i18n.changeLanguage("sv");
});
afterEach(cleanup);

it("opens with Back, skips unavailable actions and closes before leaving", () => {
  const exit = vi.fn();
  const change = vi.fn();
  render(
    <MatchMenu onExit={exit} onOpenChange={change}>
      <button disabled>Rätta kast</button>
      <button>Scorekort</button>
    </MatchMenu>,
  );
  fireEvent.keyDown(window, { key: "Escape" });
  expect(document.activeElement?.textContent).toBe("Fortsätt");
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(document.activeElement?.textContent).toBe("Scorekort");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(change.mock.calls).toEqual([[true], [false]]);
  expect(exit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Spelmeny" }));
  fireEvent.click(screen.getByText("Lämna spelet"));
  expect(exit).toHaveBeenCalledOnce();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("leaves Escape to an existing dialog", () => {
  render(
    <>
      <MatchMenu onExit={vi.fn()}>
        <button>Scorekort</button>
      </MatchMenu>
      <dialog open>Regler</dialog>
    </>,
  );
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByText("Fortsätt")).toBeNull();
});

it("returns from the golf camera before opening the menu", () => {
  const arrive = vi.fn();
  render(
    <>
      <button className="mg3-camera" aria-pressed="true" onClick={arrive}>Camera</button>
      <MatchMenu onExit={vi.fn()}>
        <button>Scorekort</button>
      </MatchMenu>
    </>,
  );
  const camera = screen.getByText("Camera");
  fireEvent.keyDown(camera, { key: "Escape" });
  expect(arrive).toHaveBeenCalledOnce();
  expect(screen.queryByText("Fortsätt")).toBeNull();
  camera.setAttribute("aria-pressed", "false");
  fireEvent.keyDown(camera, { key: "Escape" });
  expect(screen.getByText("Fortsätt")).toBeTruthy();
});

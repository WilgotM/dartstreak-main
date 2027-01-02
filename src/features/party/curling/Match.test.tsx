// @vitest-environment jsdom
import { useRef } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n, { ready } from "@/i18n";
import { selectBoard } from "@/features/scoring/useBoard";
import Match from "./Match";
import { startGame } from "./game";
import { useRinkSound } from "./sound";
import type { View } from "./view";

vi.mock("@/tv", () => ({ isTV: true }));

class Socket {
  static active: Socket;
  onmessage?: (event: { data: string }) => void;
  constructor() { Socket.active = this; }
  close() {}
}
const bull = { segmentNumber: 25, multiplier: 2, coordsX: 0, coordsY: 0 };
const miss = { segmentNumber: 0, multiplier: 0 };
function send(throws: unknown[], status = "throw") {
  const event = throws.length ? "throwDetected" : "takeoutFinished";
  const data = JSON.stringify({ type: "state", data: { throws, event, status } });
  act(() => Socket.active.onmessage({ data }));
}
const tick = () => act(() => { vi.advanceTimersByTime(6000); });
const escape = () => fireEvent.keyDown(window, { key: "Escape" });
const score = () => Array.from(document.querySelectorAll(".curl-row strong"), (el) => Number(el.textContent));
const button = (name: string) => screen.getByRole("button", { name });

function Rink({ two = false, onRestart = vi.fn() }) {
  const scene = useRef<View | null>(null);
  const sound = useRinkSound();
  const players = ["Kim", "Robin"].slice(0, two ? 2 : 1).map((name) => ({ name, id: name, color: "" }));
  return (
    <Match initial={startGame(players, 1, "party")} scene={scene} paused={false} sound={sound}
      onHelp={vi.fn()} fullscreen={false} onFullscreen={vi.fn()} onRestart={onRestart} onMenu={vi.fn()} />
  );
}

beforeEach(async () => {
  await ready;
  await i18n.changeLanguage("en");
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", Socket);
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ status: "throw", running: true, throws: [] })));
  selectBoard("board");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Curling on TV", () => {
  it("uses only the board, restores the camera first and queues fast throws behind a menu", () => {
    render(<Rink two />);
    send([]);
    expect(document.querySelector(".curl-hit")).toBeNull();
    fireEvent.click(button("View the house from above"));
    escape();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button("View the house from above")).toBeTruthy();
    escape();
    send([bull, miss, miss]);
    send([]);
    tick();
    expect(score()).toEqual([0, 0]);
    fireEvent.click(button("Resume"));
    tick();
    tick();
    tick();
    expect(score()).toEqual([5, 0]);
    expect(document.querySelector(".curl-turn strong").textContent).toBe("Robin");
  });

  it("keeps the previous score through disconnection and ignores unread TV slots", () => {
    render(<Rink />);
    send([]);
    send([bull]);
    tick();
    send([bull], "error");
    expect(document.querySelector(".curl-notice")).toBeTruthy();
    expect(document.querySelector(".curl-hit")).toBeNull();
    send([bull, { failed: true }]);
    send([]);
    tick();
    expect(document.querySelector(".curl-notice")).toBeNull();
    expect(screen.getByText("Stone 2 of 3")).toBeTruthy();
    expect(score()).toEqual([5]);
  });

  it("waits for takeout, replays the last stone without rescoring, and offers a rematch", () => {
    const restart = vi.fn();
    render(<Rink onRestart={restart} />);
    send([]);
    send([miss, miss, bull]);
    tick();
    tick();
    tick();
    expect(document.querySelector(".curl-results")).toBeNull();
    send([]);
    expect(screen.getByText("5 points")).toBeTruthy();
    fireEvent.click(button("Replay last stone"));
    expect(document.querySelector(".curl-results")).toBeNull();
    tick();
    expect(screen.getByText("5 points")).toBeTruthy();
    fireEvent.click(button("Replay last stone"));
    escape();
    expect(screen.getByText("5 points")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(button("Play again"));
    expect(restart).toHaveBeenCalledOnce();
  });
});

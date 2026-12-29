// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n, { ready } from "@/i18n";
import { selectBoard } from "@/features/scoring/useBoard";
import Match from "./Match";
import { makeLanes } from "./lane";
import { useAlleySound } from "./sound";
import { useRef } from "react";
import type { View } from "./view";

// jsdom exposes an incomplete WebGPU API. The physics solver only needs Three’s math classes.
vi.mock("three/webgpu", async () => {
  const { Vector3, Quaternion } = await import("three");
  return { Vector3, Quaternion };
});

vi.hoisted(() => vi.stubEnv("VITE_AUTODARTS", "true"));
class Socket {
  static active: Socket;
  onmessage?: (event: { data: string }) => void;
  constructor() {
    Socket.active = this;
  }
  close() {}
}
const measured = { segmentNumber: 20, multiplier: 3, coordsX: 0, coordsY: 103.4 / 170 };
const bed = { segment: { number: 20, multiplier: 3 } };
const miss = { segmentNumber: 0, multiplier: 0 };
function send(throws: unknown[], event = throws.length ? "throwDetected" : "takeoutFinished") {
  const data = JSON.stringify({ type: "state", data: { throws, event, status: "throw" } });
  act(() => Socket.active.onmessage({ data }));
}
const tick = (millis = 4700) =>
  act(() => {
    vi.advanceTimersByTime(millis);
  });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const score = () =>
  Array.from(document.querySelectorAll(".bowl-player strong"), (el) => Number(el.textContent));
const current = () => document.querySelector(".bowl-player[data-current=true]").textContent;
const dial = () => document.querySelector(".mg-shoot") as HTMLButtonElement;
function TestGame({ two = false, bot = false }) {
  const scene = useRef<View | null>(null);
  const sound = useAlleySound();
  const players = [
    { id: "A", name: "Rae", color: "blue" },
    { id: "B", name: "Val", color: "red", botLevelId: bot ? 12 : undefined },
  ];
  return (
    <Match
      players={players.slice(0, two || bot ? 2 : 1)}
      lanes={makeLanes(3, "classic")}
      scene={scene}
      venue="cove"
      sound={sound}
      tools={null}
      paused={false}
      onRestart={() => {}}
      onMenu={() => {}}
    />
  );
}
beforeEach(async () => {
  await ready;
  await i18n.changeLanguage("en");
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", Socket);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ status: "throw", running: true, throws: [] })),
  );
});
afterEach(() => {
  cleanup();
  selectBoard("manual");
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
describe("Bowling controls", () => {
  it("closes the camera before opening the menu and holds board input until resume", () => {
    selectBoard("board");
    render(<TestGame />);
    send([], "started");
    fireEvent.keyDown(window, { key: "c" });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    send([measured]);
    tick();
    expect(score()).toEqual([0]);
    fireEvent.click(button("Resume"));
    tick();
    expect(score()).toEqual([10]);
  });
  it("uses the same T20 for both players and replays without another score", () => {
    selectBoard("board");
    render(<TestGame two />);
    send([], "started");
    expect(screen.getByText("Aim for T20 · 64%")).toBeTruthy();
    send([measured]);
    expect(score()).toEqual([0, 0]);
    tick();
    expect(score()).toEqual([10, 0]);
    expect(current()).toContain("Rae");
    send([]);
    expect(current()).toContain("Val");
    fireEvent.click(button("Game menu"));
    fireEvent.click(button("Replay"));
    tick(8000);
    expect(score()).toEqual([10, 0]);
    expect(current()).toContain("Val");
    send([bed]);
    send([]);
    tick();
    expect(score()).toEqual([10, 10]);
    expect(current()).toContain("Rae");
    expect(screen.getByText("Aim for T20 · 64%")).toBeTruthy();
  });
  it("keeps the second ball after an early takeout and queues a missing dart and the following throw", () => {
    selectBoard("board");
    render(<TestGame two />);
    send([], "started");
    send([miss]);
    send([]);
    tick();
    expect(current()).toContain("Rae");
    expect(screen.getByText("Ball 2")).toBeTruthy();
    send([measured]);
    send([]);
    tick();
    expect(current()).toContain("Val");
    send([{ failed: true }, bed]);
    send([]);
    fireEvent.click(button(i18n.t("trainingLastOrders.missing")));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Miss" }));
    tick();
    tick();
    expect(current()).toContain("Rae");
    expect(score()).toEqual([10, 10]);
    expect(screen.getByText("Frame 2 / 3")).toBeTruthy();
  });
  it("allows a keyboard strike, an undo across player handoff, and a return from Dartbot", () => {
    render(<TestGame bot />);
    expect(dial()).toBe(document.activeElement);
    fireEvent.keyDown(dial(), { key: "Enter" });
    tick();
    tick(320);
    expect(current()).toContain("Val");
    fireEvent.click(button("Game menu"));
    fireEvent.click(button(i18n.t("trainingLastOrders.correctDart")));
    fireEvent.click(button("Undo last dart"));
    expect(current()).toContain("Rae");
    expect(score()).toEqual([0, 0]);
    fireEvent.keyDown(dial(), { key: " " });
    tick();
    tick(320);
    for (let i = 0; i < 6 && current().includes("Val"); i++) tick();
    expect(current()).toContain("Rae");
    expect(score()[0]).toBe(10);
  });
  it("retains the two last-frame fill balls even when all three arrive before the first animation finishes", () => {
    selectBoard("board");
    render(<TestGame />);
    send([], "started");
    for (let i = 0; i < 2; i++) {
      send([bed]);
      send([]);
      tick();
    }
    send([bed, measured, bed]);
    send([]);
    tick();
    tick();
    tick();
    expect(document.querySelector(".bowl-results section>strong").textContent).toBe("90");
    expect(screen.getByText("Perfect game!")).toBeTruthy();
  });
});

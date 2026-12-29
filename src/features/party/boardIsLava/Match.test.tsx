// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n, { ready } from "@/i18n";
import { selectBoard } from "@/features/scoring/useBoard";
import TrainingBoardIsLava from "@/pages/TrainingBoardIsLava";
import * as game from "./game";
import { referenceOrder } from "./testFixtures";

vi.hoisted(() => vi.stubEnv("VITE_AUTODARTS", "true"));
vi.mock("@/components/AppLayout", () => ({ AppLayout: ({ children }) => children }));

// Only replace the transport. Exercise the same parser, subscriptions and
// components as the Board Manager connection in the browser.
class Socket {
  static active: Socket;
  onmessage?: (event: { data: string }) => void;
  onopen?: () => void;
  onclose?: () => void;
  constructor() {
    Socket.active = this;
  }
  close() {
    this.onclose?.();
  }
}

const hit = (number: number, multiplier = 1) => ({ segment: { number, multiplier } });
const miss = hit(0, 0);
const unread = { failed: true };
const s20 = { ...hit(20), coords: { x: 0, y: 0.77 } };
const lava = hit(15);
function frame(
  throws: unknown[],
  event = throws.length ? "throwDetected" : "takeoutFinished",
  status = "throw",
) {
  const data = JSON.stringify({ type: "state", data: { throws, event, status } });
  act(() => Socket.active.onmessage({ data }));
}
function tick(n = 1) {
  for (let i = 0; i < n; i++) act(() => vi.advanceTimersByTime(1600));
}
function button(name: string | RegExp) {
  return screen.getByRole("button", { name }) as HTMLButtonElement;
}
const click = (name: string | RegExp) => fireEvent.click(button(name));
const inPanel = (name: string | RegExp) =>
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
const scores = () =>
  [...document.querySelectorAll(".lava-score")].map((el) => Number(el.textContent));
const current = () => screen.getByRole("listitem", { current: true }).textContent;
const handoff = () => document.querySelector(".lava-handoff");
const manual = () => screen.queryByRole("button", { name: /^Aim at / });
function setup({ board = true, expert = false, two = false, reference = true } = {}) {
  if (reference) vi.spyOn(game, "lavaOrder").mockReturnValue(referenceOrder);
  if (board) selectBoard("board");
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <TrainingBoardIsLava />
    </MemoryRouter>,
  );
  if (expert) click(/^Expert/);
  click(i18n.t("trainingBoardIsLava.setup.start"));
  if (two) click("Add player");
  if (board) frame([], "started");
}

beforeEach(async () => {
  await ready;
  await i18n.changeLanguage("en");
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", Socket);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ status: "stopped", running: false, throws: [] })),
  );
  vi.spyOn(Math, "random").mockReturnValue(0.36);
});
afterEach(() => {
  cleanup();
  selectBoard("manual");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("The Board Is Lava with Autodarts", () => {
  it("waits for a clean board at launch and at the end of a visit, including early takeouts", () => {
    setup({ two: true });
    frame([miss]);
    click("Start game");
    expect(handoff()).toBeTruthy();
    frame([miss, s20]);
    expect(scores()).toEqual([0, 0]);
    frame([]);
    frame([s20]);
    expect(scores()).toEqual([5, 0]);
    frame([]);
    tick();
    expect(current()).toContain("Player 2");
    frame([s20, s20, s20]);
    frame([s20, s20, s20]);
    tick(3);
    expect(scores()).toEqual([5, 20]);
    expect(handoff()).toBeTruthy();
    frame([s20, s20, s20], "takeoutStarted", "takeoutInProgress");
    expect(current()).toContain("Player 2");
    frame([]);
    expect(current()).toContain("Player 1");
    expect(screen.getByText(/^Round 2/)).toBeTruthy();
  });

  it("keeps fast repeated hits and takeouts in order through the reference sequence", () => {
    setup();
    click("Start game");
    frame([s20, s20, s20]);
    frame([]);
    frame([hit(25), hit(25, 2), hit(19)]);
    frame([]);
    frame([s20, s20, s20]);
    frame([]);
    expect(scores()).toEqual([5]);
    for (const score of [10, 20, 65, 110, 120, 130, 140, 155]) {
      tick();
      expect(scores()).toEqual([score]);
    }
    tick();
    expect(screen.getByText(/^Round 4/)).toBeTruthy();
    expect(screen.getByRole("img", { name: "3 lives" })).toBeTruthy();
  });

  it("buffers later visits while adding an unread dart and correcting the previous turn", () => {
    setup({ two: true });
    click("Start game");
    frame([unread]);
    click("Add missing dart");
    frame([unread, s20, s20]);
    frame([]);
    inPanel("20");
    tick(3);
    expect(scores()).toEqual([20, 0]);
    click("Correct dart");
    inPanel(/^Correct dart 2/);
    frame([hit(25), unread, s20]);
    frame([]);
    frame([hit(19)]);
    inPanel("Miss");
    expect(scores()).toEqual([10, 30]);
    tick();
    click("Add missing dart");
    inPanel("Bull");
    tick(2);
    expect(scores()).toEqual([20, 65]);
    expect(current()).toContain("Player 1");
  });

  it("ends expert at the first lava hit, ignores extras and permits a final correction", () => {
    setup({ expert: true });
    click("Start game");
    frame([lava, s20, unread]);
    tick();
    expect(handoff()).toBeTruthy();
    expect(screen.queryByText("Game over")).toBeNull();
    frame([]);
    expect(screen.getByText("Game over")).toBeTruthy();
    click("Correct dart");
    inPanel("20");
    expect(scores()).toEqual([5]);
    expect(current()).toContain("Player 1");
    expect(screen.getByRole("img", { name: "1 life" })).toBeTruthy();
    frame([miss]);
    frame([]);
    tick();
    expect(screen.getByText("Game over")).toBeTruthy();
    expect(localStorage.getItem("lava.best.expert")).toBe("5");
    frame([s20]);
    click("Play again");
    expect(handoff()).toBeTruthy();
    frame([]);
    expect(scores()).toEqual([0]);
  });

  it("queues board throws while the match menu is open", () => {
    setup();
    click("Start game");
    click("Game menu");
    frame([s20]);
    expect(scores()).toEqual([0]);
    click("Resume");
    expect(scores()).toEqual([5]);
  });

  it("allows manual fallback, retains the saved choice and ignores a dirty board on return", async () => {
    setup();
    await act(async () => Socket.active.onopen());
    click("Start game");
    expect(screen.getByText("Detection stopped")).toBeTruthy();
    expect(manual()).toBeNull();
    click("Switch to manual");
    expect(manual()).toBeTruthy();
    frame([], "started");
    frame([s20]);
    expect(scores()).toEqual([0]);
    click("Game menu");
    click("Board control");
    click("Use Autodarts");
    expect(handoff()).toBeTruthy();
    frame([]);
    frame([s20]);
    expect(scores()).toEqual([5]);
    expect(localStorage.getItem("dartstreak.board.enabled")).toBe("true");
  });

  it("isolates practice from physical events without changing the saved board", () => {
    setup();
    click("Try without a board");
    frame([s20, s20, miss]);
    frame([]);
    tick(4);
    expect(scores()).toEqual([0]);
    fireEvent.keyDown(manual(), { key: " " });
    expect(scores()[0]).toBeGreaterThan(0);
    expect(localStorage.getItem("dartstreak.board.enabled")).toBe("true");
  });

  it("can finish a manually scored visit after switching back to a clean board", () => {
    setup();
    click("Start game");
    click("Game menu");
    click("Board control");
    click("Use manual scoring for this game");
    for (let i = 0; i < 3; i++) fireEvent.keyDown(manual(), { key: "Enter" });
    expect(scores()).toEqual([20]);
    click("Game menu");
    click("Board control");
    click("Use Autodarts");
    tick();
    expect(handoff()).toBeNull();
    click("Next");
    expect(screen.getByText(/^Round 2/)).toBeTruthy();
    frame([s20]);
    expect(scores()).toEqual([25]);
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  });

  it("uses precise manual entry after leaving practice and keeps that game out of records", () => {
    setup({ expert: true });
    click("Try without a board");
    click("Game menu");
    click("Board control");
    click("Use Autodarts");
    frame([s20]);
    frame([]);
    tick();
    click("Game menu");
    click("Board control");
    click("Use manual scoring for this game");
    fireEvent.keyDown(manual(), { key: "Home" });
    fireEvent.keyDown(manual(), { key: " " });
    expect(document.querySelector(".lava-slots b").textContent).toBe("50");
    click("Miss");
    tick(2);
    expect(screen.getByText("Game over")).toBeTruthy();
    expect(localStorage.getItem("lava.best.expert")).toBeNull();
  });

  it("resumes a corrected visit when the board was cleared before undo", () => {
    setup({ two: true });
    click("Start game");
    frame([s20, s20, s20]);
    frame([]);
    tick(3);
    click("Correct dart");
    inPanel("Undo");
    expect(scores()).toEqual([10, 0]);
    expect(current()).toContain("Player 1");
    click("Next");
    inPanel("Next");
    expect(current()).toContain("Player 2");
    frame([s20]);
    expect(scores()).toEqual([10, 5]);
    frame([s20, s20, s20]);
    tick(3);
    expect(handoff()).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  });

  it("blocks physical darts thrown during Dartbot's visit until taken out", () => {
    setup();
    fireEvent.click(screen.getByRole("radio", { name: "Play against Dartbot" }));
    click("Start game");
    frame([s20]);
    frame([]);
    tick();
    expect(current()).toContain("Dartbot");
    frame([miss, miss, miss]);
    tick(8);
    expect(scores()[0]).toBe(5);
    expect(scores()[1]).toBeGreaterThan(0);
    expect(current()).toContain("Player 1");
    expect(handoff()).toBeTruthy();
    frame([]);
    frame([hit(25)]);
    expect(scores()[0]).toBe(50);
  });
});

describe("The Board Is Lava without hardware", () => {
  it("draws new lava on reset, replay, returning to the lobby and reloading the page", () => {
    vi.mocked(Math.random).mockReturnValue(0);
    const options = { board: false, expert: true, reference: false };
    const opening = () =>
      [...document.querySelectorAll('.lava-numbers [data-gone="true"]')].map((el) =>
        Number(el.textContent),
      );
    setup(options);
    click("Start game");
    const initial = opening();
    expect(initial).toEqual([20, 1, 18]);
    fireEvent.keyDown(manual(), { key: "Enter" });
    expect(scores()[0]).toBeGreaterThan(0);
    cleanup();
    setup(options);
    expect(screen.queryByRole("dialog")).toBeNull();
    const reloaded = opening();
    expect(reloaded).not.toEqual(initial);
    click("Game menu");
    click("Reset");
    inPanel("Reset");
    const reset = opening();
    expect(reset).not.toEqual(reloaded);
    expect(scores()).toEqual([0]);
    click("Miss");
    tick(2);
    click("Play again");
    const replay = opening();
    expect(new Set([...initial, ...reloaded, ...reset, ...replay]).size).toBe(12);
    click("Game menu");
    click("Leave game");
    inPanel("Leave game");
    click("Try without a board");
    expect(new Set([...reloaded, ...reset, ...replay, ...opening()]).size).toBe(12);
  });

  it("plays with keys, corrects the triple bonus, and undoes across a player change", () => {
    setup({ board: false, two: true });
    click("Start game");
    // Radix restores focus on the next task after the lobby unmounts.
    act(() => vi.advanceTimersByTime(0));
    expect(document.activeElement).toBe(manual());
    fireEvent.keyDown(manual(), { key: "Enter" });
    fireEvent.keyDown(manual(), { key: " " });
    click("Enter dart");
    fireEvent.click(screen.getByRole("radio", { name: "Triple" }));
    inPanel("20");
    expect(scores()).toEqual([30, 0]);
    tick(2);
    expect(current()).toContain("Player 2");
    expect(document.activeElement).toBe(manual());
    click("Correct dart");
    inPanel(/^Correct dart 2/);
    inPanel("Miss");
    expect(scores()).toEqual([20, 0]);
    click("Correct dart");
    inPanel("Undo");
    expect(current()).toContain("Player 1");
    expect(scores()).toEqual([5, 0]);
    fireEvent.keyDown(manual(), { key: "Home" });
    fireEvent.keyDown(manual(), { key: "Enter" });
    expect(scores()).toEqual([35, 0]);
  });

  it("validates the roster and starts eight players in Swedish", async () => {
    await i18n.changeLanguage("sv");
    setup({ board: false });
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    click("Lägg till spelare");
    const second = screen.getByRole("textbox", { name: "Spelare 2" });
    fireEvent.change(second, { target: { value: "  " } });
    expect(button("Starta spel").disabled).toBe(true);
    fireEvent.change(second, { target: { value: " spelare 1 " } });
    expect(button("Starta spel").disabled).toBe(true);
    fireEvent.change(second, { target: { value: "Ada" } });
    for (let i = 2; i < 8; i++) click("Lägg till spelare");
    expect(screen.queryByText("Lägg till spelare")).toBeNull();
    click("Starta spel");
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    click("Ange kast");
    inPanel("25");
    expect(scores()[0]).toBe(30);
  });
});

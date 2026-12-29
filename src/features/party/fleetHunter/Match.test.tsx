// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n, { ready } from "@/i18n";
import { selectBoard } from "@/features/scoring/useBoard";
import TrainingFleetHunter from "@/pages/TrainingFleetHunter";
import { deploy, shot, type Class } from "./fleet";

vi.hoisted(() => vi.stubEnv("VITE_AUTODARTS", "true"));
vi.mock("@/components/AppLayout", () => ({ AppLayout: ({ children }) => children }));

// Only replace the transport. Frames pass through the normal board parser,
// connection store, animation queue and Fleet Hunter UI.
class BoardSocket {
  static current: BoardSocket;
  onmessage?: (e: { data: string }) => void;
  onopen?: () => void;
  onclose?: () => void;
  constructor() {
    BoardSocket.current = this;
  }
  close() {
    this.onclose?.();
  }
}
const seed = 0.5;
const off = { segmentNumber: 0, multiplier: 0 };
const unread = { failed: true };
function hit(kind: Class, owner = 1, count = 2) {
  const point = deploy(count, 3, seed * 4294967296).find(
    (s) => s.owner === owner && s.kind === kind,
  );
  const { label } = shot(point);
  const bull = label === "BULL" || label === "25";
  return {
    segmentNumber: bull ? 25 : Number(label.slice(1)),
    multiplier: label.startsWith("T") ? 3 : label.startsWith("D") || label === "BULL" ? 2 : 1,
    coordsX: point.x / 170,
    coordsY: -point.y / 170,
  };
}
function frame(
  throws: unknown[],
  event = throws.length ? "throwDetected" : "takeoutFinished",
  status = "throw",
) {
  const data = JSON.stringify({ type: "state", data: { throws, event, status } });
  act(() => BoardSocket.current.onmessage?.({ data }));
}
function tick(ms = 1500) {
  act(() => vi.advanceTimersByTime(ms));
}
const button = (name: string | RegExp) =>
  screen.getByRole("button", { name }) as HTMLButtonElement;
const click = (name: string | RegExp) => fireEvent.click(button(name));
const current = () =>
  document.querySelector('.fh-fleets [aria-current="true"] strong').textContent;
const scores = () =>
  Array.from(document.querySelectorAll(".fh-fleets small")).map((el) => el.textContent);
const manual = () => screen.queryByRole("button", { name: /^Aim at / });
function menu(board = true) {
  if (board) selectBoard("board");
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <TrainingFleetHunter />
    </MemoryRouter>,
  );
}
function lobby(two = true, board = true) {
  menu(board);
  click("Deploy fleet");
  if (two) click("Add player");
  if (board) frame([], "started");
}

beforeEach(async () => {
  await ready;
  await i18n.changeLanguage("en");
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", BoardSocket);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ status: "stopped", running: false, throws: [] })),
  );
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(Math, "random").mockReturnValue(seed);
  const cache = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => cache.get(key) ?? null,
    setItem: (key: string, value: string) => cache.set(key, value),
    removeItem: (key: string) => cache.delete(key),
  });
});
afterEach(() => {
  cleanup();
  selectBoard("manual");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Fleet Hunter with Autodarts", () => {
  it("ignores darts from the lobby and holds the turn until all darts are removed", () => {
    lobby();
    frame([hit(1)]);
    click("Start battle");
    expect(screen.getByText("Remove all darts")).toBeTruthy();
    expect(document.querySelectorAll(".fh-own")).toHaveLength(3);
    expect(screen.getByText("Avoid striped ships")).toBeTruthy();
    expect(manual()).toBeNull();
    frame([hit(1), hit(2)]);
    expect(scores()).toEqual(["3 ships · 0 pts", "3 ships · 0 pts"]);
    frame([]);
    frame([hit(1)]);
    expect(scores()).toEqual(["3 ships · 1 pt", "2 ships · 0 pts"]);
    expect(screen.getByText("Ship sunk!")).toBeTruthy();
    tick();
    frame([hit(1), off, off], "throwDetected", "takeout");
    tick();
    tick();
    click("Game menu");
    expect(button("Next").disabled).toBe(true);
    click("Resume");
    expect(screen.getByText("Remove all darts")).toBeTruthy();
    frame([hit(1), off, off], "takeoutStarted", "takeoutInProgress");
    expect(current()).toBe("Player 1");
    frame([]);
    expect(current()).toBe("Player 2");
    // The new captain owns only the two ships that survived the first turn.
    expect(document.querySelectorAll(".fh-own")).toHaveLength(2);
    frame([hit(2, 0)]);
    frame([]);
    tick();
    expect(current()).toBe("Player 1");
    expect(scores()).toEqual(["3 ships · 1 pt", "2 ships · 1 pt"]);
  });
  it("plays the takeout cue once after every shot in a burst has resolved", () => {
    lobby();
    click("Start battle");
    const cues = () =>
      vi
        .mocked(HTMLMediaElement.prototype.play)
        .mock.contexts.filter((clip: HTMLMediaElement) => clip.src.endsWith("/clear.mp3"));
    const a = hit(3);
    frame([a, a, a], "throwDetected", "takeout");
    tick();
    tick();
    expect(cues()).toHaveLength(0);
    tick();
    expect(cues()).toHaveLength(1);
    expect(screen.getByText("Remove all darts")).toBeTruthy();
    frame([a, a, a], "takeoutStarted", "takeoutInProgress");
    frame([]);
    expect(cues()).toHaveLength(1);
    expect(current()).toBe("Player 2");
  });
  it("orders repeated hits, duplicate snapshots, immediate takeout and the next captain’s dart", () => {
    lobby();
    click("Start battle");
    const a = hit(3),
      b = hit(1, 0);
    frame([a, a, a]);
    frame([a, a, a]);
    frame([]);
    frame([b]);
    expect(scores()).toEqual(["3 ships · 1 pt", "3 ships · 0 pts"]);
    tick();
    expect(scores()[0]).toBe("3 ships · 2 pts");
    tick();
    expect(scores()).toEqual(["3 ships · 3 pts", "2 ships · 0 pts"]);
    tick();
    expect(current()).toBe("Player 2");
    expect(scores()).toEqual(["2 ships · 3 pts", "2 ships · 1 pt"]);
    tick();
    frame([]);
    expect(current()).toBe("Player 1");
  });
  it("buffers visits behind an unread throw and replays corrections before new physical darts", () => {
    lobby();
    click("Start battle");
    const s = hit(2);
    frame([unread]);
    click("Add missing dart");
    frame([unread, s, s]);
    frame([]);
    frame([hit(1, 0)]);
    click("Miss");
    tick();
    tick();
    tick();
    tick();
    expect(scores()).toEqual(["2 ships · 2 pts", "2 ships · 1 pt"]);
    expect(current()).toBe("Player 2");
    click("Game menu");
    click("Correct dart");
    frame([hit(1, 0), off]);
    frame([]);
    frame([hit(1)]);
    expect(button("Undo").disabled).toBe(true);
    click("Miss");
    tick();
    tick();
    expect(current()).toBe("Player 1");
    expect(scores()).toEqual(["3 ships · 3 pts", "1 ship · 0 pts"]);
  });
  it("finishes a solo fleet, edits the winning dart after takeout and starts a fresh game safely", () => {
    lobby(false);
    click("Start battle");
    expect(document.querySelector(".fh-own")).toBeNull();
    expect(screen.queryByText("Avoid striped ships")).toBeNull();
    const boat = hit(1, 0, 1),
      sub = hit(2, 0, 1),
      carrier = hit(3, 0, 1);
    frame([carrier, carrier, carrier]);
    frame([]);
    frame([sub, sub, boat]);
    frame([]);
    for (let i = 0; i < 6; i++) tick();
    expect(screen.getByText("Fleet sunk!")).toBeTruthy();
    expect(screen.getByText("6 darts · 100% accuracy")).toBeTruthy();
    click("Correct dart");
    click("Miss");
    expect(screen.queryByText("Fleet sunk!")).toBeNull();
    expect(scores()).toEqual(["1 ship · 5 pts"]);
    frame([boat]);
    tick();
    expect(screen.getByText("Fleet sunk!")).toBeTruthy();
    click("Play again");
    expect(scores()).toEqual(["3 ships · 0 pts"]);
    expect(screen.getByText("Remove all darts")).toBeTruthy();
    frame([]);
    frame([boat]);
    expect(scores()).toEqual(["2 ships · 1 pt"]);
  });
  it("ends the game when the shooter loses the last friendly ship, with the survivor first", () => {
    lobby();
    click("Start battle");
    const a = hit(3, 0),
      b = hit(2, 0),
      c = hit(1, 0);
    frame([a, a, a]);
    frame([]);
    frame([off]);
    frame([]);
    frame([b, b, c]);
    for (let i = 0; i < 7; i++) tick();
    expect(screen.getByText("Player 2 wins!")).toBeTruthy();
    expect(document.querySelector(".fh-results li strong").textContent).toBe("1. Player 2");
    expect(document.querySelector(".fh-restart")).toBe(document.activeElement);
    expect(button("Correct dart").disabled).toBe(false);
    click("Correct dart");
    click("Undo");
    expect(current()).toBe("Player 1");
    expect(scores()).toEqual(["1 ship · 5 pts", "3 ships · 0 pts"]);
    frame([]);
    expect(current()).toBe("Player 2");
  });
  it("allows manual fallback when stopped, and waits for practice darts on rejoining", async () => {
    menu();
    click("Deploy fleet");
    await act(async () => BoardSocket.current.onopen?.());
    click("Start battle");
    expect(screen.getByRole("status").textContent).toContain("Detection stopped");
    click("Switch to manual");
    expect(manual()).toBeTruthy();
    frame([], "started");
    frame([hit(1, 0, 1)]);
    expect(scores()).toEqual(["3 ships · 0 pts"]);
    click("Game menu");
    click("Board control");
    click("Use Autodarts");
    expect(manual()).toBeNull();
    expect(screen.getByText("Remove all darts")).toBeTruthy();
    frame([]);
    frame([hit(1, 0, 1)]);
    expect(scores()).toEqual(["2 ships · 1 pt"]);
  });
  it("resumes a visit on reconnect and passes the turn if removal happened offline", async () => {
    lobby();
    await act(async () => BoardSocket.current.onopen?.());
    frame([], "started");
    click("Start battle");
    const sub = hit(2);
    frame([sub]);
    tick();
    act(() => BoardSocket.current.close());
    expect(screen.getByRole("status").textContent).toContain("Disconnected");
    tick(1000);
    await act(async () => BoardSocket.current.onopen?.());
    frame([sub]);
    expect(scores()[0]).toBe("3 ships · 1 pt");
    frame([sub, sub]);
    tick();
    expect(scores()).toEqual(["3 ships · 2 pts", "2 ships · 0 pts"]);
    act(() => BoardSocket.current.close());
    tick(1000);
    await act(async () => BoardSocket.current.onopen?.());
    frame([], "started");
    expect(current()).toBe("Player 2");
    frame([hit(1, 0)]);
    expect(scores()).toEqual(["2 ships · 2 pts", "2 ships · 1 pt"]);
  });
  it("does not score practice throws while Dartbot takes its turn", () => {
    lobby(false);
    fireEvent.click(screen.getByRole("radio", { name: /Dartbot/ }));
    click("Start battle");
    frame([hit(3)]);
    frame([]);
    tick();
    expect(current()).toBe("Dartbot");
    frame([hit(1, 0)]);
    expect(scores()[0]).toBe("3 ships · 1 pt");
    for (let i = 0; i < 7; i++) tick();
    expect(current()).toBe("Player 1");
    expect(screen.getByText("Remove all darts")).toBeTruthy();
    frame([]);
    frame([hit(3)]);
    expect(scores()[0]).toContain("2 pts");
  });
});

describe("Fleet Hunter without hardware", () => {
  it("explains that undo also unwinds Dartbot’s reply", () => {
    lobby(false, false);
    fireEvent.click(screen.getByRole("radio", { name: /Dartbot/ }));
    click("Start battle");
    click("Miss");
    tick();
    click("Game menu");
    click("Next");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Next" }));
    tick();
    tick();
    expect(current()).toBe("Dartbot");
    click("Game menu");
    click("Correct dart");
    expect(screen.getByText(/also removes the darts Dartbot threw/)).toBeTruthy();
    click("Undo");
    expect(current()).toBe("Player 1");
    expect(scores()).toEqual(["3 ships · 0 pts", "3 ships · 0 pts"]);
    click("Game menu");
    expect(button("Correct dart").disabled).toBe(true);
    click("Resume");
  });
  it("plays with keys, preserves the radar’s focus and undoes across a manual handoff", () => {
    lobby(true, false);
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    click("Start battle");
    const radar = manual();
    expect(radar).toBe(document.activeElement);
    expect(
      focus.mock.calls
        .filter((_, i) => focus.mock.contexts[i] === radar)
        .every(([options]) => options?.preventScroll),
    ).toBe(true);
    fireEvent.keyDown(radar, { key: "ArrowRight", shiftKey: true });
    expect(radar.getAttribute("aria-label")).toContain("14 mm");
    fireEvent.keyDown(radar, { key: "Home" });
    fireEvent.keyDown(radar, { key: " " });
    tick();
    click("Game menu");
    click("Next");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Next" }));
    expect(current()).toBe("Player 2");
    click("Game menu");
    click("Correct dart");
    expect(screen.getByText("Previous turn · Player 1")).toBeTruthy();
    click("Undo");
    expect(current()).toBe("Player 1");
    click("Game menu");
    expect(button("Correct dart").disabled).toBe(true);
    click("Resume");
  });
  it("ignores the connected board during practice and restores it from the main menu", () => {
    lobby();
    click("Try without a board");
    frame([hit(1)]);
    frame([]);
    expect(scores()).toEqual(["3 ships · 0 pts", "3 ships · 0 pts"]);
    for (let i = 0; i < 3; i++) {
      click("Miss");
      tick();
    }
    tick();
    expect(current()).toBe("Player 2");
    fireEvent.keyDown(window, { key: "Escape" });
    click("Resume");
    expect(current()).toBe("Player 2");
    click("Game menu");
    click("Leave game");
    click("Leave game");
    click("Deploy fleet");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(manual()).toBeNull();
    frame([hit(1)]);
    expect(scores()).toEqual(["3 ships · 1 pt", "2 ships · 0 pts"]);
  });
  it("validates eight captains, persists choices and renders all 56 ships in Swedish", async () => {
    await i18n.changeLanguage("sv");
    menu(false);
    click(/7 Skepp var/);
    click(/^Svår/);
    click("Sjösätt flottan");
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    click("Lägg till spelare");
    const second = screen.getByRole("textbox", { name: "Spelare 2" });
    fireEvent.change(second, { target: { value: "  spelare 1 " } });
    expect(button("Starta spelet").disabled).toBe(true);
    fireEvent.change(second, { target: { value: "Ada" } });
    for (let i = 2; i < 8; i++) click("Lägg till spelare");
    expect(screen.queryByRole("button", { name: "Lägg till spelare" })).toBeNull();
    click("Starta spelet");
    expect(document.querySelectorAll(".fh-echo")).toHaveLength(56);
    expect(localStorage.getItem("fleetHunter.level")).toBe("hard");
    expect(localStorage.getItem("fleetHunter.size")).toBe("7");
    expect(document.querySelector(".fh-brand")?.textContent).toBe("Dartstreak");
  });
});

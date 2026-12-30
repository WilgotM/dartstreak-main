// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n, { ready } from "@/i18n";
import { selectBoard } from "@/features/scoring/useBoard";
import TrainingMiniGolf from "@/pages/TrainingMiniGolf";
import { chooseAim } from "./aim";
import {
  courseOf,
  playStroke,
  playerOf,
  startGolf,
  takeout,
  total,
  visitOver,
} from "./game";
import { sectorAt, type Stroke } from "./physics";

vi.hoisted(() => vi.stubEnv("VITE_AUTODARTS", "true"));
vi.mock("@/components/AppLayout", () => ({ AppLayout: ({ children }) => children }));

// Exercise the real transport, parser, subscription and UI as one stack.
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

const miss = { segmentNumber: 0, multiplier: 0 };
const unread = { failed: true };
const ace = { segmentNumber: 11, multiplier: 2, coordsX: -0.98, coordsY: 0 };
const soft = { segmentNumber: 11, multiplier: 1, coordsX: -0.2, coordsY: 0 };
function raw(shot: Stroke) {
  const bull = shot.label === "25" || shot.label === "BULL";
  return {
    segmentNumber: bull ? 25 : sectorAt(shot.angle),
    multiplier:
      shot.label.startsWith("D") || shot.label === "BULL"
        ? 2
        : shot.label.startsWith("T")
          ? 3
          : 1,
    coordsX: Math.cos(shot.angle) * shot.power,
    coordsY: -Math.sin(shot.angle) * shot.power,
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
function tick(ms = 3200) {
  act(() => vi.advanceTimersByTime(ms));
}
const button = (name: string | RegExp) =>
  screen.getByRole("button", { name }) as HTMLButtonElement;
const click = (name: string | RegExp) => fireEvent.click(button(name));
const current = () => screen.getByRole("listitem", { current: true }).textContent;
const totals = () =>
  Array.from(document.querySelectorAll(".mg-total")).map((el) => parseInt(el.textContent));
const manual = () => screen.queryByRole("button", { name: /^Aim / });
function menu(board = true) {
  if (board) selectBoard("board");
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <TrainingMiniGolf />
    </MemoryRouter>,
  );
}
function lobby(board = true, two = true) {
  menu(board);
  click("Start round");
  if (two) click("Add player");
  if (board) frame([], "started");
}

beforeEach(async () => {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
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
  vi.spyOn(Math, "random").mockReturnValue(0.15);
});
afterEach(() => {
  cleanup();
  selectBoard("manual");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Mini Golf course selection", () => {
  it("swaps duplicates and plays the chosen courses and finale", () => {
    menu(false);
    click("Choose courses");
    click("Hole 1 Sunrise Meadow");
    click("Hole 2 Emerald Peaks");
    expect(document.activeElement).toBe(button("Hole 1 Emerald Peaks"));
    expect(button("Hole 2 Sunrise Meadow")).toBeTruthy();
    click("Hole 1 Emerald Peaks");
    click("Cloud Nine");
    click("Finale Sky Cyclone");
    click("High Voltage");
    click("Done");
    click("Start round");
    click("Tee off");
    click("Game menu");
    click("Scorecard");
    expect(
      Array.from(document.querySelectorAll("th[title]"), (el) => el.getAttribute("title")),
    ).toEqual([
      "Cloud Nine",
      "Sunrise Meadow",
      "Breezy Bluff",
      "Switchback Ridge",
      "High Voltage",
    ]);
  });

  it("keeps a custom lineup with its world when reordering a trip", () => {
    menu(false);
    click("Candy Land");
    click("Choose courses");
    expect(button("Finale Gumball Rally")).toBeTruthy();
    click("Hole 1 Taffy Twist");
    click("Wafer Ridge");
    click("Done");
    click("10 holes");
    click("Desert");
    click("Candy Land");
    click("Choose courses");
    expect(button("Hole 1 Mirage")).toBeTruthy();
    click("Candy Land");
    expect(button("Hole 6 Wafer Ridge")).toBeTruthy();
    click("Done");
    click("Start round");
    click("Tee off");
    click("Game menu");
    click("Scorecard");
    const names = Array.from(document.querySelectorAll("th[title]"), (el) =>
      el.getAttribute("title"),
    );
    expect(names).toHaveLength(10);
    expect(names[4]).toBe("Scarab Run");
    expect(names[5]).toBe("Wafer Ridge");
    expect(names[9]).toBe("Gumball Rally");
  });

  it("shuffles without duplicates and discards unsaved edits", () => {
    menu(false);
    click("20 holes");
    click("Choose courses");
    click("Shuffle courses");
    const rows = document.querySelectorAll(".mg-course-row");
    expect(rows).toHaveLength(5);
    expect(
      new Set(Array.from(rows, (row) => row.querySelector("strong").textContent)).size,
    ).toBe(5);
    expect(rows[0].textContent).not.toContain("Sunrise Meadow");
    click("Close");
    click("Choose courses");
    expect(button("Hole 1 Sunrise Meadow")).toBeTruthy();
  });
});

describe("Mini Golf on a physical board", () => {
  it("shows a dead-centre bull as a stroke with zero roll, including in corrections", () => {
    lobby();
    click("Tee off");
    const drive = { ...soft, coordsX: -0.8 };
    frame([drive]);
    tick();
    const target = () => document.querySelector(".mg-aim ellipse").getAttribute("cx");
    const before = target();
    frame([drive, { segmentNumber: 25, multiplier: 2, coordsX: 0, coordsY: 0 }]);
    expect(screen.getByText("BULL · 0%")).toBeTruthy();
    tick();
    expect(totals()).toEqual([2, 0]);
    expect(target()).toBe(before);
    click("Game menu");
    click("Correct dart");
    expect(button(/^Correct dart 2 · BULL/)).toBeTruthy();
    expect(button(/^Aim BULL, 0%/)).toBeTruthy();
  });

  it("rescales a missed putt and accepts the dart at the visible cup before handoff", () => {
    lobby();
    click("Tee off");
    const drive = { ...soft, coordsX: -0.8 };
    const short = { ...soft, coordsX: -0.52 };
    const cup = () => {
      const dial = document.querySelector('.mg-aim[data-putting="true"]');
      expect(dial.querySelectorAll("text")).toHaveLength(20);
      expect(dial.querySelector(".mg-shoot, .mg-readout")).toBeNull();
      const lip = dial.querySelector("ellipse");
      return {
        coordsX: Number(lip.getAttribute("cx")) / 100,
        coordsY: -Number(lip.getAttribute("cy")) / 100,
      };
    };
    frame([drive]);
    tick();
    expect(cup().coordsX).toBeCloseTo(-0.94);
    frame([drive, short]);
    tick();
    const target = cup();
    expect(target.coordsX).toBeCloseTo(-0.624);
    expect(target.coordsY).toBeCloseTo(0);
    frame([drive, short, { ...soft, multiplier: 3, ...target }]);
    tick();
    expect(totals()).toEqual([3, 0]);
    expect(document.querySelector(".mg-aim")).toBeNull();
    expect(document.querySelector('.mg-field[data-putting="true"]')).toBeTruthy();
    frame([]);
    expect(current()).toContain("Player 2");
    expect(document.querySelector('.mg-aim[data-putting="false"]')).toBeTruthy();
    click("Game menu");
    click("Correct dart");
    click("Undo");
    expect(totals()).toEqual([2, 0]);
    expect(cup()).toEqual(target);
  });

  it("requires a fresh board, ignores leftover darts, and waits for removal after an ace", () => {
    lobby();
    frame([miss]);
    click("Tee off");
    expect(screen.getByText("Take out your darts")).toBeTruthy();
    frame([miss, ace]);
    expect(totals()).toEqual([0, 0]);
    frame([]);
    frame([ace]);
    expect(totals()).toEqual([1, 0]);
    tick(1800);
    expect(screen.getByText("Hole in one!")).toBeTruthy();
    tick();
    expect(screen.getByText("Take out your darts")).toBeTruthy();
    click("Game menu");
    expect(button("Next").disabled).toBe(true);
    click("Resume");
    frame([ace, soft, soft], "throwDetected", "takeout");
    expect(current()).toContain("Player 1");
    frame([ace, soft, soft], "takeoutStarted", "takeoutInProgress");
    expect(current()).toContain("Player 1");
    frame([]);
    expect(totals()).toEqual([1, 0]);
    expect(current()).toContain("Player 2");
  });
  it("keeps simultaneous repeated hits, physical takeouts and the next throw in order", () => {
    lobby();
    click("Tee off");
    expect(current()).toContain("0 strokes");
    frame([soft, soft, soft]);
    frame([soft, soft, soft]);
    frame([]);
    frame([miss]);
    expect(totals()).toEqual([1, 0]);
    tick();
    expect(totals()).toEqual([2, 0]);
    tick();
    expect(totals()).toEqual([3, 0]);
    tick();
    expect(current()).toContain("Player 2");
    expect(totals()).toEqual([3, 1]);
    tick();
    expect(current()).toContain("1 stroke");
    frame([]);
    expect(current()).toContain("Player 1");
    expect(current()).toContain("3 strokes");
  });
  it("keeps the next visit when a missing dart and a correction are resolved late", () => {
    lobby();
    click("Tee off");
    frame([unread]);
    click("Add missing dart");
    frame([unread, soft, miss]);
    frame([]);
    frame([unread, miss]);
    click("Miss");
    tick();
    tick();
    tick();
    expect(totals()).toEqual([3, 0]);
    expect(current()).toContain("Player 2");
    click("Add missing dart");
    click("Miss");
    tick();
    tick();
    expect(totals()).toEqual([3, 2]);
    click("Game menu");
    click("Correct dart");
    click(/^Correct dart 1/);
    frame([unread, miss, soft]);
    frame([]);
    frame([miss]);
    click("Miss");
    tick();
    tick();
    expect(totals()).toEqual([4, 3]);
    expect(current()).toContain("Player 1");
  });
  it("scores the saved hit before buffered hits and drops any darts after a finish", () => {
    lobby();
    click("Tee off");
    frame([miss]);
    tick();
    click("Game menu");
    click("Correct dart");
    frame([miss, miss, miss]);
    frame([]);
    frame([soft]);
    const target = within(screen.getByRole("dialog")).getByRole("button", {
      name: /^Aim /,
    });
    // Start with the suggested angle, then fine-tune to the left-hand double.
    for (let i = 0; i < 4; i++) fireEvent.keyDown(target, { key: "ArrowLeft" });
    fireEvent.keyDown(target, { key: "End" });
    fireEvent.keyDown(target, { key: "Enter" });
    tick();
    tick();
    tick();
    expect(current()).toContain("Player 2");
    expect(totals()).toEqual([1, 1]);
  });
  it("shows stopped detection, permits manual play and returns to a clear board", async () => {
    menu();
    click("Start round");
    await act(async () => BoardSocket.current.onopen?.());
    click("Tee off");
    expect(screen.getByText("Detection stopped")).toBeTruthy();
    expect(manual()).toBeNull();
    click("Switch to manual");
    expect(manual()).toBeTruthy();
    frame([], "started");
    frame([ace]);
    expect(totals()).toEqual([0]);
    click("Game menu");
    click("Board control");
    click("Use Autodarts");
    expect(screen.getByText("Take out your darts")).toBeTruthy();
    frame([]);
    frame([soft]);
    expect(totals()).toEqual([1]);
    expect(manual()).toBeNull();
  });
  it("blocks practice throws while Dartbot plays, including darts left in the board", () => {
    lobby(true, false);
    fireEvent.click(screen.getByRole("radio", { name: "Play against Dartbot" }));
    click("Tee off");
    frame([miss]);
    frame([]);
    tick();
    expect(current()).toContain("Dartbot");
    frame([ace]);
    for (let i = 0; i < 8; i++) tick();
    expect(current()).toContain("Player 1");
    expect(totals()[0]).toBe(1);
    expect(totals()[1]).toBeGreaterThan(0);
    expect(screen.getByText("Take out your darts")).toBeTruthy();
    frame([]);
    frame([soft]);
    expect(totals()[0]).toBe(2);
  });
  it("holds incoming board darts until the next world is visible", () => {
    menu();
    click("10 holes");
    click("Start round");
    frame([], "started");
    click("Tee off");
    let game = startGolf([{ id: "a", name: "Player 1", color: "" }], {
      length: 10,
      difficulty: "easy",
    });
    while (game.hole < 5) {
      const shot = chooseAim(courseOf(game), playerOf(game).pos);
      frame([raw(shot)]);
      tick(5000);
      frame([]);
      game = takeout(playStroke(game, shot));
    }
    expect(screen.getByText("Candy Land")).toBeTruthy();
    const before = totals()[0];
    frame([miss]);
    tick(500);
    expect(totals()[0]).toBe(before);
    tick(1600);
    expect(totals()[0]).toBe(before + 1);
    expect(document.querySelector(".mg-travel")).toBeNull();
  });

  it("plays a whole solo round from coordinates and holds the results until final removal", () => {
    lobby(true, false);
    click("Tee off");
    let game = startGolf([{ id: "a", name: "Player 1", color: "" }], {
      length: 5,
      difficulty: "easy",
    });
    let batch = [];
    for (let i = 0; i < 50 && !game.complete; i++) {
      const c = courseOf(game);
      const shot = chooseAim(c, playerOf(game).pos);
      batch.push(raw(shot));
      frame(batch);
      tick();
      game = playStroke(game, shot);
      expect(totals()).toEqual([total(playerOf(game))]);
      if (visitOver(game)) {
        expect(screen.queryByText("Course complete!")).toBeNull();
        frame([]);
        batch = [];
        game = takeout(game);
      }
    }
    expect(screen.getByText("Course complete!")).toBeTruthy();
    click("Scorecard");
    expect(screen.getAllByRole("row")).toHaveLength(2);
    click("Close");
    frame([miss]);
    click("Play again");
    expect(screen.getByText("Take out your darts")).toBeTruthy();
    expect(totals()).toEqual([0]);
  });
});

describe("Mini Golf without hardware", () => {
  it("starts a manual putt at neutral power with keyboard focus, without a predicted path", () => {
    lobby(false);
    click("Tee off");
    const key = (key: string) => fireEvent.keyDown(manual(), { key, shiftKey: true });
    key("ArrowUp");
    key("Enter");
    tick();
    expect(manual()).toBe(document.activeElement);
    expect(manual()).toBe(button(/^Aim S20, 50%/));
    for (let i = 0; i < 5; i++) key("ArrowLeft");
    for (let i = 0; i < 4; i++) key("ArrowUp");
    expect(manual()).toBe(button(/^Aim S11, 90%/));
    expect(
      document.querySelector(".mg-readout, .mg-layer polyline[stroke-dasharray]"),
    ).toBeNull();
    key(" ");
    tick(800);
    expect(document.querySelector('.mg-call[data-sunk="true"]')).toBeTruthy();
    expect(totals()).toEqual([2, 0]);
  });

  it("focuses the moving aim control without scrolling the course or score panels", () => {
    lobby(false);
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    click("Tee off");
    function expectStableFocus() {
      const button = manual();
      expect(button).toBe(document.activeElement);
      const calls = focus.mock.calls.filter((_, i) => focus.mock.contexts[i] === button);
      expect(calls.length).toBeGreaterThan(0);
      for (const [options] of calls) expect(options?.preventScroll).toBe(true);
    }
    expectStableFocus();
    fireEvent.keyDown(manual(), { key: "Home" });
    fireEvent.keyDown(manual(), { key: "Enter" });
    tick();
    expect(totals()).toEqual([1, 0]);
    expectStableFocus();
  });
  it("supports solo, validates the names, and accepts eight players in Swedish", async () => {
    await i18n.changeLanguage("sv");
    menu(false);
    click("20 hål");
    click("Svår");
    click("Starta rundan");
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    click("Lägg till spelare");
    const second = screen.getByRole("textbox", { name: "Spelare 2" });
    fireEvent.change(second, { target: { value: "  " } });
    expect(button("Slå ut").disabled).toBe(true);
    fireEvent.change(second, { target: { value: " spelare 1 " } });
    expect(button("Slå ut").disabled).toBe(true);
    fireEvent.change(second, { target: { value: "Ada" } });
    for (let i = 2; i < 8; i++) click("Lägg till spelare");
    expect(screen.queryByRole("button", { name: "Lägg till spelare" })).toBeNull();
    click("Slå ut");
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    expect(screen.getByText("Hål 01 / 20")).toBeTruthy();
  });
  it("plays with keys, handles a manual early finish, and can correct or undo across turns", () => {
    lobby(false);
    click("Tee off");
    const dial = manual();
    fireEvent.keyDown(dial, { key: "ArrowRight", shiftKey: true });
    fireEvent.keyDown(dial, { key: "Home" });
    fireEvent.keyDown(dial, { key: " " });
    tick();
    expect(totals()).toEqual([1, 0]);
    click("Game menu");
    click("Next");
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Next" }),
    );
    expect(current()).toContain("Player 2");
    click("Game menu");
    click("Correct dart");
    expect(screen.getByText("Previous turn · Player 1")).toBeTruthy();
    click("Undo");
    expect(totals()).toEqual([0, 0]);
    expect(current()).toContain("Player 1");
  });
  it("allows trying the game without changing or scoring from a configured board", () => {
    lobby();
    click("Try without a board");
    frame([ace]);
    frame([]);
    expect(totals()).toEqual([0, 0]);
    for (let i = 0; i < 3; i++) {
      click("Game menu");
      click("Miss");
      tick();
    }
    tick();
    expect(current()).toContain("Player 2");
    click("Game menu");
    click("Leave game");
    click("Leave game");
    click("Start round");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(manual()).toBeNull();
    frame([miss]);
    expect(totals()).toEqual([1, 0]);
  });
});

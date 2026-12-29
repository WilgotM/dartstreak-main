// @vitest-environment jsdom
import { BoardConnection } from "@/features/scoring/BoardConnection";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n, { ready } from "@/i18n";
import { selectBoard } from "@/features/scoring/useBoard";
import TrainingLastOrders from "@/pages/TrainingLastOrders";
import { DARTBOT_THROW_INTERVAL_MS, DARTBOT_TURN_PAUSE_MS } from "@/lib/dartbotTiming";

vi.hoisted(() => vi.stubEnv("VITE_AUTODARTS", "true"));
vi.mock("@/components/AppLayout", () => ({
  AppLayout: ({ children }) => children,
}));

// Run the actual board reader and useBoard subscription. One snapshot may
// contain several identical hits, or may repeat a previously processed hit.
class BoardSocket {
  static current: BoardSocket;
  onopen?: () => void;
  onmessage?: (message: { data: string }) => void;
  onclose?: () => void;
  constructor() {
    BoardSocket.current = this;
  }
  close() {
    this.onclose?.();
  }
  state(
    throws: unknown[],
    event = throws.length ? "throwDetected" : "takeoutFinished",
    status = "throw",
  ) {
    act(() =>
      this.onmessage?.({
        data: JSON.stringify({ type: "state", data: { event, throws, status } }),
      }),
    );
  }
}

const triple = { segmentNumber: 20, multiplier: 3 };
const double = { segmentNumber: 20, multiplier: 2 };
const bull = { segment: { number: 25, multiplier: 2 } };
const miss = { segmentNumber: 0, multiplier: 0 };
const unread = { ...triple, failed: true };
const frame = (...args: Parameters<BoardSocket["state"]>) =>
  BoardSocket.current.state(...args);

function button(name: string | RegExp) {
  return screen.getByRole("button", { name }) as HTMLButtonElement;
}
function click(name: string | RegExp) {
  fireEvent.click(button(name));
}
function glass(player: number, ml: number, caps = 0) {
  return button(new RegExp(`^Player ${player} ${ml} ml, ${caps} of 3 caps`));
}
function current() {
  return screen.getByRole("listitem", { current: true }).textContent;
}
function lobby(board = true, mode = "Classic") {
  if (board) selectBoard("board");
  render(
    <MemoryRouter initialEntries={["/training/last-orders"]}>
      <BoardConnection />
      <TrainingLastOrders />
    </MemoryRouter>,
  );
  click(new RegExp("^" + mode));
  click("Open the bar");
  if (board) frame([], "started");
}
function tick(ms: number) {
  act(() => vi.advanceTimersByTime(ms));
}

beforeEach(async () => {
  await ready;
  await i18n.changeLanguage("en");
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", BoardSocket);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        event: "stopped",
        status: "stopped",
        running: false,
        throws: [],
      }),
    ),
  );
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  // The first three rounds in this Classic draw have no events.
  vi.spyOn(Math, "random").mockReturnValue(0.97);
});
afterEach(() => {
  cleanup();
  selectBoard("manual");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Last Orders at the bar", () => {
  it("shows stopped detection instead of asking the player to throw, then recovers", async () => {
    selectBoard("board");
    render(
      <MemoryRouter initialEntries={["/training/last-orders"]}>
        <BoardConnection />
        <TrainingLastOrders />
      </MemoryRouter>,
    );
    click("Open the bar");
    await act(async () => BoardSocket.current.onopen?.());
    expect(screen.getByText("Detection stopped")).toBeTruthy();
    click("Start game");
    expect(screen.getByText("Detection stopped")).toBeTruthy();
    expect(screen.queryByText("Player 1 is up!")).toBeNull();
    expect(button("Switch to manual")).toBeTruthy();
    frame([], "started");
    expect(screen.getByText("Player 1 is up!")).toBeTruthy();
    frame([triple]);
    expect(glass(1, 60)).toBeTruthy();
    expect(screen.getByText("Player 1 · Dart 2/3")).toBeTruthy();
  });

  it("requests a clear board before playing on a manager with existing darts", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({
        event: "throwDetected",
        status: "throw",
        running: true,
        throws: [double],
      }),
    );
    selectBoard("board");
    render(
      <MemoryRouter initialEntries={["/training/last-orders"]}>
        <BoardConnection />
        <TrainingLastOrders />
      </MemoryRouter>,
    );
    click("Open the bar");
    await act(async () => BoardSocket.current.onopen?.());
    click("Start game");
    expect(screen.getByText("Remove the darts to continue")).toBeTruthy();
    expect(screen.getByText("Player 1 is next")).toBeTruthy();
    frame([double, triple]);
    expect(glass(1, 0)).toBeTruthy();
    frame([]);
    frame([triple]);
    expect(glass(1, 60)).toBeTruthy();
  });

  it("lets a group try automatic handoffs without accepting real board hits", () => {
    lobby();
    click("Try without a board");
    expect(screen.queryByRole("button", { name: "Board control" })).toBeNull();
    frame([triple, triple, triple]);
    frame([]);
    expect(glass(1, 0)).toBeTruthy();
    const practice = button(/^Throw test dart/);
    click("Game menu");
    const sound = button(/^Effects/);
    const pressed = sound.getAttribute("aria-pressed");
    fireEvent.click(sound, { detail: 1 });
    expect(screen.queryByRole("dialog")).toBeNull();
    click("Game menu");
    expect(button(/^Effects/).getAttribute("aria-pressed")).not.toBe(pressed);
    click(/^Effects/);
    for (let i = 0; i < 3; i++) fireEvent.click(practice);
    expect(button("Removing darts…")).toBe(practice);
    expect(practice.getAttribute("aria-disabled")).toBe("true");
    frame([bull]);
    frame([]);
    expect(current()).toContain("Player 1");
    click("Game menu");
    tick(5000);
    click("Resume");
    expect(current()).toContain("Player 1");
    click("Game menu");
    click("How to play");
    tick(5000);
    click("Close");
    expect(current()).toContain("Player 1");
    tick(DARTBOT_TURN_PAUSE_MS);
    expect(current()).toContain("Player 2");
    expect(button(/^Throw test dart/)).toBe(practice);
    expect(localStorage.getItem("dartstreak.board.enabled")).toBe("true");
    click("Game menu");
    click("Leave game");
    click("Leave game");
    click("Open the bar");
    expect(screen.queryByRole("dialog")).toBeNull();
    frame([double]);
    expect(glass(1, 40)).toBeTruthy();
  });

  it("holds the display awake only during a live match and reacquires on return", async () => {
    const first = { released: false, release: vi.fn(async () => {}) };
    const second = { released: false, release: vi.fn(async () => {}) };
    const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    const previous = Object.getOwnPropertyDescriptor(navigator, "wakeLock");
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
    try {
      lobby(false);
      expect(request).not.toHaveBeenCalled();
      await act(async () => click("Start game"));
      expect(request).toHaveBeenCalledExactlyOnceWith("screen");
      first.released = true;
      await act(async () => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      expect(request).toHaveBeenCalledTimes(2);
      click("Game menu");
      click("Leave game");
      click("Leave game");
      expect(second.release).toHaveBeenCalledOnce();
    } finally {
      if (previous) Object.defineProperty(navigator, "wakeLock", previous);
      else Reflect.deleteProperty(navigator, "wakeLock");
    }
  });

  it("defaults to Party, validates two to eight names and lists all events in Swedish", async () => {
    await i18n.changeLanguage("sv");
    render(
      <MemoryRouter initialEntries={["/training/last-orders"]}>
        <BoardConnection />
        <TrainingLastOrders />
      </MemoryRouter>,
    );
    expect(button(/^Fest/).getAttribute("aria-pressed")).toBe("true");
    click("Så spelar ni");
    expect(screen.getAllByRole("term", { hidden: true })).toHaveLength(15);
    click("Stäng");
    click("Öppna baren");
    expect(screen.getAllByRole("textbox")).toHaveLength(2);
    const second = screen.getByRole("textbox", { name: "Spelare 2" });
    fireEvent.change(second, { target: { value: "  " } });
    expect(button("Starta spel").disabled).toBe(true);
    fireEvent.change(second, { target: { value: " spelare 1 " } });
    expect(screen.getByRole("alert").textContent).toBe(
      i18n.t("trainingRedZone.setup.duplicateNames"),
    );
    fireEvent.change(second, { target: { value: "Ada" } });
    for (let i = 2; i < 8; i++) click("Lägg till spelare");
    expect(screen.queryByRole("button", { name: "Lägg till spelare" })).toBeNull();
    click("Starta spel");
    expect(screen.getByRole("list", { name: "Spelare vid baren" }).children).toHaveLength(8);
    expect(screen.getByText("Ada")).toBeTruthy();
  });

  it("enters individual darts, replays a correction and undoes across a handoff", () => {
    lobby(false);
    click("Start game");
    click("Enter dart");
    fireEvent.click(screen.getByRole("radio", { name: "Triple" }));
    click("20");
    fireEvent.click(screen.getByRole("radio", { name: "Single" }));
    click("20");
    click("Miss");
    expect(glass(1, 60)).toBeTruthy();
    click(/^Correct dart 1/);
    click("25");
    expect(glass(1, 25)).toBeTruthy();
    click("Next");
    expect(current()).toContain("Player 2");
    click("Game menu");
    click("Correct dart");
    click("Undo");
    expect(current()).toContain("Player 1");
    expect(glass(1, 45)).toBeTruthy();
    click("Game menu");
    click("Next");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Next" }));
    expect(current()).toContain("Player 2");
  });

  it("can edit a visit after the darts have been removed until the next player throws", () => {
    lobby();
    click("Start game");
    frame([triple, triple, triple]);
    frame([]);
    expect(glass(1, 0, 1)).toBeTruthy();
    click("Game menu");
    click("Correct dart");
    expect(screen.getByText("Previous turn · Player 1")).toBeTruthy();
    click(/^Correct dart 2/);
    click("10");
    expect(glass(1, 130)).toBeTruthy();
    expect(current()).toContain("Player 2");
    expect(screen.queryByText("Perfect pour!")).toBeNull();
    expect(screen.getByText("Player 2 · Dart 1/3")).toBeTruthy();
    frame([bull]);
    expect(glass(1, 110)).toBeTruthy();
    expect(glass(2, 70)).toBeTruthy();
    click("Game menu");
    click("Correct dart");
    expect(screen.queryByText("Previous turn · Player 1")).toBeNull();
  });

  it("holds later hits and a takeout until a failed detection is corrected", () => {
    lobby();
    click("Start game");
    frame([triple, unread, double]);
    frame([triple, unread, double]);
    expect(glass(1, 60)).toBeTruthy();
    frame([]);
    expect(current()).toContain("Player 1");
    click("Game menu");
    expect(button("Next").disabled).toBe(true);
    click("Resume");
    expect(screen.getByText("Check dart 2")).toBeTruthy();
    click("Add missing dart");
    click("10");
    expect(glass(1, 110)).toBeTruthy();
    expect(current()).toContain("Player 2");
    expect(screen.queryByText("Check dart 2")).toBeNull();
    frame([double]);
    expect(glass(2, 40)).toBeTruthy();
  });

  it("keeps hits arriving while the missing dart keypad is open", () => {
    lobby();
    click("Start game");
    frame([unread]);
    click("Add missing dart");
    frame([unread, double]);
    frame([unread, double, triple], "throwDetected", "takeout");
    frame([]);
    click("10");
    expect(glass(1, 110)).toBeTruthy();
    expect(current()).toContain("Player 2");
    frame([double]);
    expect(glass(2, 40)).toBeTruthy();
  });

  it("applies a correction before scoring subsequent hits received during the edit", () => {
    lobby();
    click("Start game");
    frame([triple]);
    click(/^Correct dart 1/);
    frame([triple, double]);
    frame([triple, double, triple]);
    frame([]);
    frame([bull]);
    click("10");
    expect(glass(1, 90)).toBeTruthy();
    expect(current()).toContain("Player 2");
    expect(glass(2, 70)).toBeTruthy();
  });

  it("uses the physical takeout to separate throws on either side of a late correction", () => {
    lobby();
    click("Start game");
    frame([triple, unread]);
    click("Add missing dart");
    frame([triple, unread, double]);
    frame([]);
    frame([bull]);
    frame([bull, unread]);
    click("10");
    expect(current()).toContain("Player 2");
    expect(glass(1, 90)).toBeTruthy();
    expect(glass(2, 70)).toBeTruthy();
    expect(screen.getByText("Check dart 2")).toBeTruthy();
    click("Add missing dart");
    click("10");
    expect(glass(2, 80)).toBeTruthy();
    frame([]);
    expect(current()).toContain("Player 1");
    expect(screen.getByText("Round 2")).toBeTruthy();
  });

  it("drops buffered extras when the first missing dart earns a cap", () => {
    lobby();
    click("Start game");
    frame([triple, triple]);
    frame([]);
    frame([double]);
    frame([]);
    frame([unread, bull]);
    click("Add missing dart");
    fireEvent.click(screen.getByRole("radio", { name: "Triple" }));
    click("20");
    expect(glass(1, 180, 1)).toBeTruthy();
    expect(glass(2, 40)).toBeTruthy();
    click("Game menu");
    expect(button("Next").disabled).toBe(true);
    click("Resume");
    tick(2200);
    expect(screen.getByText("Remove the darts to continue")).toBeTruthy();
    frame([]);
    expect(current()).toContain("Player 2");
  });

  it("handles two unrecognised darts in one frame without penalising either automatically", () => {
    lobby();
    click("Start game");
    frame([unread, unread, triple]);
    click("Add missing dart");
    click("10");
    expect(glass(1, 10)).toBeTruthy();
    click("Add missing dart");
    click("Miss");
    expect(glass(1, 60)).toBeTruthy();
    expect(screen.queryByText(/Check dart/)).toBeNull();
    frame([]);
    expect(current()).toContain("Player 2");
  });

  it("waits for takeout after an early spill, even if an extra hit arrives in the same frame", () => {
    lobby();
    click("Start game");
    frame([triple, triple, double]);
    frame([triple, triple, double]);
    expect(glass(1, 160)).toBeTruthy();
    click("Game menu");
    expect(button("Next").disabled).toBe(true);
    click("Resume");
    frame([], "takeoutStarted", "Takeout in progress");
    expect(current()).toContain("Player 1");
    frame([]);
    frame([miss]);
    frame([]);
    frame([triple, triple]);
    expect(glass(1, 220)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Overflow!" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Correct dart 2/ })).toBeNull();
    tick(2200);
    expect(glass(1, 100)).toBeTruthy();
    expect(screen.getByText("Remove the darts to continue")).toBeTruthy();
    expect(screen.getByText("Player 2 is next")).toBeTruthy();
    expect(current()).toContain("Player 1");
    frame([]);
    expect(current()).toContain("Player 2");
    expect(glass(2, 0)).toBeTruthy();
  });

  it("clears pre-game darts, handles a takeout during editing and removes only one sip for a repeated bull", () => {
    lobby();
    frame([double]);
    click("Start game");
    frame([double, triple]);
    expect(glass(1, 0)).toBeTruthy();
    frame([]);
    frame([triple, double]);
    click(/^Correct dart 1/);
    frame([]);
    click("10");
    expect(glass(1, 50)).toBeTruthy();
    expect(current()).toContain("Player 2");
    frame([bull]);
    frame([bull]);
    expect(glass(1, 30)).toBeTruthy();
    expect(glass(2, 70)).toBeTruthy();
    expect(screen.getByText("Stole 20 ml from Player 1")).toBeTruthy();
    frame([bull, miss]);
    expect(glass(2, 50)).toBeTruthy();
    expect(button(/^Correct dart 2/).textContent).toContain("-20 ml");
  });

  it("uses the third cap to stop scoring, corrects the finish, then starts a clean rematch", () => {
    lobby();
    click("Start game");
    for (let caps = 1; caps < 3; caps++) {
      frame([triple, triple, triple]);
      expect(glass(1, 180, caps)).toBeTruthy();
      frame([]);
      expect(glass(1, 0, caps)).toBeTruthy();
      expect(screen.getByRole("heading", { name: "Perfect pour!" })).toBeTruthy();
      frame([miss]);
      frame([]);
    }
    frame([triple, triple, triple]);
    expect(glass(1, 180, 3)).toBeTruthy();
    frame([]);
    expect(button("Play again")).toBeTruthy();
    click(/^Correct dart 3/);
    click("Miss");
    expect(screen.queryByRole("button", { name: "Play again" })).toBeNull();
    expect(glass(1, 100, 2)).toBeTruthy();
    click(/^Correct dart 3/);
    fireEvent.click(screen.getByRole("radio", { name: "Triple" }));
    click("20");
    click("Play again");
    expect(glass(1, 0)).toBeTruthy();
    click("Game menu");
    expect(button("Correct dart").disabled).toBe(true);
    click("Resume");
  });

  it("allows manual scoring after a disconnect without forgetting the board", () => {
    lobby();
    click("Start game");
    frame([double]);
    act(() => BoardSocket.current.close());
    click("Switch to manual");
    click("Enter dart");
    click("20");
    click("Miss");
    expect(glass(1, 40)).toBeTruthy();
    expect(localStorage.getItem("dartstreak.board.enabled")).toBe("true");
    click("Game menu");
    click("Board control");
    click("Use Autodarts");
    tick(1000);
    frame([], "started");
    expect(current()).toContain("Player 2");
    frame([triple]);
    expect(glass(2, 60)).toBeTruthy();
  });

  it("pauses Dartbot for the rules and ignores physical hits throughout its visit", () => {
    lobby();
    fireEvent.click(screen.getByRole("radio", { name: "Play against Dartbot" }));
    click("Start game");
    frame([miss]);
    frame([]);
    expect(current()).toContain("Dartbot");
    click("Game menu");
    click("How to play");
    tick(10000);
    click("Close");
    frame([triple]);
    expect(current()).toContain("0 ml");
    for (let i = 0; i < 3; i++) tick(DARTBOT_THROW_INTERVAL_MS);
    tick(DARTBOT_TURN_PAUSE_MS);
    expect(current()).toContain("Player 1");
    frame([triple, triple]);
    expect(glass(1, 0)).toBeTruthy();
    frame([]);
    frame([double]);
    expect(glass(1, 40)).toBeTruthy();
  });
});

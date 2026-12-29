// @vitest-environment jsdom
import { BoardConnection } from "@/features/scoring/BoardConnection";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n, { ready } from "@/i18n";
import { selectBoard } from "@/features/scoring/useBoard";
import TrainingFourInARow from "@/pages/TrainingFourInARow";
import { DARTBOT_THROW_INTERVAL_MS, DARTBOT_TURN_PAUSE_MS } from "@/lib/dartbotTiming";

vi.hoisted(() => vi.stubEnv("VITE_AUTODARTS", "true"));
vi.mock("@/components/AppLayout", () => ({
  AppLayout: ({ children }) => children,
}));

// Exercise the real read-only Board Manager adapter and subscription, including
// batched snapshots, repeated messages and physical clears.
class BoardSocket {
  static current: BoardSocket;
  onmessage?: (message: { data: string }) => void;
  onclose?: () => void;
  constructor() {
    BoardSocket.current = this;
  }
  close() {
    this.onclose?.();
  }
}

const hit = (segmentNumber: number, multiplier = 1) => ({ segmentNumber, multiplier });
const bull = { segment: { number: 25, multiplier: 2 } };
const triple = hit(20, 3);
const miss = hit(0, 0);
const unread = { failed: true };

function frame(
  throws: unknown[],
  event = throws.length ? "throwDetected" : "takeoutFinished",
  status = "throw",
) {
  act(() =>
    BoardSocket.current.onmessage?.({
      data: JSON.stringify({ type: "state", data: { throws, event, status } }),
    }),
  );
}
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;
const click = (name: string | RegExp) => fireEvent.click(button(name));
const count = () => document.querySelectorAll("[data-disc]").length;
const chip = (cell: number) =>
  document.querySelector(`[data-cell="${cell}"]`)?.getAttribute("data-disc");
const current = () => document.querySelector(".four-seat[aria-current=true] bdi")?.textContent;
const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));

function lobby(automatic = true) {
  if (automatic) selectBoard("board");
  render(
    <MemoryRouter initialEntries={["/training/4-in-a-row"]}>
      <BoardConnection />
      <TrainingFourInARow />
    </MemoryRouter>,
  );
  if (automatic) frame([], "started");
}

beforeEach(async () => {
  await ready;
  await i18n.changeLanguage("en");
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", BoardSocket);
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
});
afterEach(() => {
  cleanup();
  selectBoard("manual");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("4-In-A-Row at the oche", () => {
  it("updates the checkout guide after each dart and clears it on a hit", () => {
    lobby();
    click("Start game");
    const guides = () =>
      Array.from(document.querySelectorAll(".four-number small"), (el) => el.textContent);
    expect(guides()).toHaveLength(7);
    expect(guides()[3]).toBe("BULL");
    frame([triple]);
    expect(guides()).toEqual(["S8", "S6", "S14"]);
    frame([triple, hit(8)]);
    expect(guides()).toHaveLength(0);
    frame([]);
    expect(guides()).toHaveLength(7);
  });

  it("supports exactly two players, validates the names and opens the rules in Swedish", async () => {
    await i18n.changeLanguage("sv");
    lobby(false);
    expect(screen.getAllByRole("textbox")).toHaveLength(2);
    const second = screen.getByRole("textbox", { name: "Spelare 2" });
    fireEvent.change(second, { target: { value: "  " } });
    expect(button("Starta spel").disabled).toBe(true);
    fireEvent.change(second, { target: { value: " spelare 1 " } });
    expect(screen.getByRole("alert").textContent).toBe(
      i18n.t("trainingRedZone.setup.duplicateNames"),
    );
    fireEvent.change(second, { target: { value: " Linnea " } });
    click("Så spelar ni");
    expect(screen.getByText(/Trippel 20/)).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("dialog")).getAllByRole("button", { name: "Stäng" })[0],
    );
    click("Starta spel");
    click(/^Markera 68/);
    expect(current()).toBe("Linnea");
    expect(chip(35)).toBe("0");
    click("Ingen träff");
    expect(current()).toBe("Spelare 1");
    expect(count()).toBe(1);
  });

  it("plays solely by marking columns, corrects the finish, then alternates the starter", () => {
    lobby(false);
    click("Start game");
    for (const n of [68, 58, 55, 66, 49, 74, 50]) click(new RegExp("^Mark " + n));
    expect(screen.getByText("Player 1 wins!")).toBeTruthy();
    expect(count()).toBe(7);
    expect(document.querySelector(".four-line")).toBeTruthy();
    click("Undo");
    expect(count()).toBe(6);
    expect(current()).toBe("Player 1");
    click(/^Mark 50/);
    click("Play again");
    expect(current()).toBe("Player 2");
    expect(count()).toBe(0);
    expect(button("Undo").disabled).toBe(true);
  });

  it("keeps the manual keypad open until a target is hit, then allows a previous visit edit", () => {
    lobby(false);
    click("Start game");
    click("Enter dart");
    fireEvent.click(screen.getByRole("radio", { name: "Triple" }));
    click("20");
    click("8");
    expect(chip(35)).toBe("0");
    expect(screen.queryByRole("dialog")).toBeNull();
    tick(1100);
    expect(current()).toBe("Player 2");
    click("Correct dart");
    click("6");
    expect(chip(35)).toBeUndefined();
    expect(chip(40)).toBe("0");
    click("Correct dart");
    click(/^Correct dart 1/);
    click("10");
    expect(count()).toBe(0);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(current()).toBe("Player 2");
  });

  it("counts a bull immediately, ignores later darts and duplicate frames, and waits for takeout", () => {
    lobby();
    click("Start game");
    frame([bull, hit(5), hit(11)]);
    frame([bull, hit(5), hit(11)]);
    expect(chip(38)).toBe("0");
    expect(count()).toBe(1);
    expect(screen.getByText("Remove the darts to continue")).toBeTruthy();
    tick(5000);
    frame([], "takeoutStarted", "Takeout in progress");
    expect(current()).toBe("Player 1");
    frame([]);
    frame([]);
    expect(current()).toBe("Player 2");
    frame([triple, hit(8)], "throwDetected", "takeout");
    expect(chip(35)).toBe("1");
    frame([]);
    expect(current()).toBe("Player 1");
    frame([hit(20), hit(20), hit(18)]);
    expect(chip(39)).toBe("0");
    frame([]);
    frame([miss]);
    frame([]);
    expect(current()).toBe("Player 1");
    expect(count()).toBe(3);
  });

  it("rejects a dirty board before play and does not let a delayed takeout skip another player", () => {
    lobby();
    frame([triple]);
    click("Start game");
    frame([triple, hit(8)]);
    expect(screen.getByText("Remove the darts to continue")).toBeTruthy();
    expect(count()).toBe(0);
    frame([]);
    frame([bull]);
    frame([]);
    frame([hit(20)], "takeoutFinished");
    frame([hit(20), hit(20), hit(9)]);
    expect(current()).toBe("Player 2");
    expect(chip(37)).toBe("1");
    expect(chip(38)).toBe("0");
  });

  it("buffers unread darts through corrections and separates the next player's hits by the physical clear", () => {
    lobby();
    click("Start game");
    frame([unread]);
    click("Add missing dart");
    frame([unread, unread, triple]);
    frame([]);
    frame([triple, hit(6)]);
    frame([]);
    click("Bull");
    expect(chip(38)).toBe("0");
    expect(chip(40)).toBe("1");
    expect(screen.queryByText(/Check dart/)).toBeNull();
    expect(current()).toBe("Player 1");
    frame([unread, unread, hit(18)]);
    frame([]);
    click("Add missing dart");
    click("20");
    expect(screen.getByText("Check dart 2")).toBeTruthy();
    click("Add missing dart");
    click("20");
    expect(chip(39)).toBe("0");
    expect(current()).toBe("Player 2");
  });

  it("replays later detections in order after the player changes an earlier score", () => {
    lobby();
    click("Start game");
    frame([triple]);
    click(/^Correct dart 1/);
    frame([triple, hit(20), hit(9)]);
    frame([]);
    frame([bull]);
    click("20");
    expect(current()).toBe("Player 2");
    expect(chip(37)).toBe("0");
    expect(chip(38)).toBe("1");
    expect(count()).toBe(2);
    frame([]);
    click("Correct dart");
    click("Miss");
    expect(count()).toBe(1);
    expect(current()).toBe("Player 1");
  });

  it("can finish, undo the final hit and start a clean game after physical takeout", () => {
    lobby();
    click("Start game");
    for (let i = 0; i < 3; i++) {
      frame([bull]);
      frame([]);
      frame([triple, hit(8)]);
      frame([]);
    }
    frame([bull]);
    frame([]);
    expect(screen.getByText("Player 1 wins!")).toBeTruthy();
    frame([bull]);
    frame([]);
    expect(count()).toBe(7);
    click("Correct dart");
    click("Miss");
    expect(screen.queryByText("Player 1 wins!")).toBeNull();
    expect(count()).toBe(6);
    click(/^Correct dart 1/);
    click("Bull");
    click("Play again");
    expect(count()).toBe(0);
    frame([bull]);
    expect(chip(38)).toBe("1");
  });

  it("opens the match menu with Escape and resumes the same game", () => {
    lobby();
    click("Start game");
    const player = current();
    fireEvent.keyDown(window, { key: "Escape" });
    click("Resume");
    expect(current()).toBe(player);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("exposes stopped detection and switches to manual without changing the saved board", () => {
    lobby();
    frame([], "stopped", "stopped");
    click("Start game");
    expect(screen.getByText("Detection stopped")).toBeTruthy();
    frame([], "started");
    frame([triple]);
    act(() => BoardSocket.current.close());
    click("Switch to manual");
    click("Enter dart");
    click("8");
    tick(1100);
    expect(current()).toBe("Player 2");
    expect(chip(35)).toBe("0");
    expect(localStorage.getItem("dartstreak.board.enabled")).toBe("true");
    click("Game menu");
    click(/^Board control/);
    click("Use Autodarts");
    tick(1000);
    frame([], "started");
    frame([bull]);
    expect(chip(38)).toBe("1");
  });

  it("keeps physical darts out of trial games and pauses the simulated takeout for help", () => {
    lobby();
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    click("Try without a board");
    const trial = button(/^Throw test dart/);
    frame([bull]);
    frame([]);
    expect(count()).toBe(0);
    for (let i = 0; i < 3; i++) fireEvent.click(trial);
    expect(count()).toBe(1);
    click("Game menu");
    click("How to play");
    tick(5000);
    expect(current()).toBe("Player 1");
    fireEvent.click(
      within(screen.getByRole("dialog")).getAllByRole("button", { name: "Close" })[0],
    );
    tick(1100);
    expect(current()).toBe("Player 2");
    expect(localStorage.getItem("dartstreak.board.enabled")).toBe("true");
  });

  it("ignores physical darts during Dartbot's reply and waits for those darts to be removed", () => {
    lobby();
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    fireEvent.click(screen.getByRole("radio", { name: "Play against Dartbot" }));
    click("Start game");
    frame([bull]);
    frame([]);
    expect(current()).toBe("Dartbot");
    frame([bull]);
    for (let i = 0; i < 3; i++) tick(DARTBOT_THROW_INTERVAL_MS);
    tick(DARTBOT_TURN_PAUSE_MS);
    expect(current()).toBe("Player 1");
    expect(count()).toBe(2);
    expect(screen.getByText("Remove the darts to continue")).toBeTruthy();
    frame([]);
    expect(current()).toBe("Player 1");
    click("Undo");
    expect(count()).toBe(0);
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import i18n, { ready } from "@/i18n";
import TrainingGolf from "@/pages/TrainingGolf";
import TrainingTicTacToe from "@/pages/TrainingTicTacToe";
import TrainingRedZone from "@/pages/TrainingRedZone";
import { selectBoard, type BoardDart } from "@/features/scoring/useBoard";
import type { BoardEvent } from "@/features/scoring/autodarts";
import BullDecider from "./BullDecider";

vi.hoisted(() => vi.stubEnv("VITE_AUTODARTS", "true"));
let receive: (event: BoardEvent) => void;
vi.mock("@/features/scoring/autodarts", () => ({
  connectBoard: (_host: string, update: typeof receive) => {
    receive = update;
    return () => {};
  },
}));
vi.mock("@/components/AppLayout", () => ({
  AppLayout: ({ children }) => children,
}));
vi.mock("@/components/training/DartbotBoard3D", () => ({
  default: () => null,
}));

beforeEach(async () => {
  await ready;
  await i18n.changeLanguage("en");
  selectBoard("board");
});
afterEach(() => {
  cleanup();
  selectBoard("manual");
  vi.useRealTimers();
});

function dart(
  segment: number | null,
  point?: BoardDart["point"],
  multiplier: 1 | 2 | 3 = 1,
) {
  act(() =>
    receive({
      type: "dart",
      dart: {
        segment,
        multiplier,
        point,
        isDouble: multiplier === 2,
        score: (segment ?? 0) * multiplier,
        label: segment ? ["", "S", "D", "T"][multiplier] + segment : "MISS",
      },
    }),
  );
}
function clear() {
  act(() => receive({ type: "clear" }));
}
function click(key: string) {
  fireEvent.click(screen.getByRole("button", { name: i18n.t(key) }));
}
function cellTargets() {
  return [...document.querySelectorAll(".grid-squares button")].map(
    (button) => Number(button.firstChild?.textContent),
  );
}
function start(game: "trainingRedZone" | "trainingTicTacToe") {
  const grid = game === "trainingTicTacToe";
  render(
    <MemoryRouter>
      {grid ? <TrainingTicTacToe /> : <TrainingRedZone />}
    </MemoryRouter>,
  );
  if (grid)
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "beginner_numbers" },
    });
  else
    click("trainingRedZone.setup.mode.expanding.label");
  click(game + ".setup.start");
  dart(25, { x: 100, y: 100, distance: 0 });
  dart(25, { x: 100, y: 101, distance: 2 });
  expect(screen.getByText(i18n.t("scoring.takeout"))).toBeTruthy();
  clear();
  dart(25, { x: 100, y: 104, distance: 8 });
  clear();
  click(
    grid
      ? "trainingTicTacToe.bullDecider.start"
      : "trainingRedZone.bullDecider.startGame",
  );
}

it("holds an early grid claim until takeout and allows correction before switching", () => {
  start("trainingTicTacToe");
  const target = cellTargets()[0];
  dart(target);
  expect(screen.getByText("Current turn: Player A")).toBeTruthy();
  expect(
    screen.getByRole("button", {
      name: i18n.t("trainingTicTacToe.turn.pendingSquare") + " " + target,
    }),
  ).toBeTruthy();
  clear();
  expect(screen.getByText("Current turn: Player B")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Player A " + target }),
  ).toBeTruthy();
  click("trainingTicTacToe.turn.undo");
  expect(screen.getByText("Current turn: Player A")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Player A " + target }),
  ).toBeNull();
  click("trainingTicTacToe.turn.undo");
  expect(screen.getByText("Current turn: Player A")).toBeTruthy();
  dart(target);
  clear();
  expect(screen.getByText("Current turn: Player B")).toBeTruthy();
  dart(null);
  dart(null);
  dart(null);
  clear();
  expect(screen.getByText("Current turn: Player A")).toBeTruthy();
});

it("undoes a claimed square, returns to the previous player and removes the dart", () => {
  start("trainingTicTacToe");
  const target = cellTargets()[0];
  dart(target);
  clear();
  expect(screen.getByText("Current turn: Player B")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Player A " + target }),
  ).toBeTruthy();
  click("trainingTicTacToe.turn.undo");
  expect(screen.getByText("Current turn: Player A")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Player A " + target }),
  ).toBeNull();
  click("trainingTicTacToe.turn.undo");
  expect(screen.getByText("Current turn: Player A")).toBeTruthy();
  expect(screen.getAllByText("–")).toHaveLength(3);
});

it("claims several squares in one turn", () => {
  start("trainingTicTacToe");
  const targets = cellTargets();
  const values = [targets[0], targets[1], targets[3]].sort((a, b) => a - b);
  dart(values[0]);
  dart(values[1] - values[0]);
  dart(values[2] - values[1]);
  clear();
  expect(screen.getByText("Current turn: Player B")).toBeTruthy();
  values.forEach((target) => {
    expect(
      screen.getByRole("button", { name: "Player A " + target }),
    ).toBeTruthy();
  });
});

it("undoes a finished round and returns to the winning player's turn", () => {
  start("trainingTicTacToe");
  const targets = cellTargets();
  [0, 3, 1, 4, 2].forEach((cell) => {
    dart(targets[cell]);
    clear();
  });
  expect(screen.getByText(i18n.t("party.roundWinner", { player: "Player A" }))).toBeTruthy();
  click("trainingTicTacToe.turn.undo");
  expect(screen.getByText("Current turn: Player A")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Player A " + targets[2] }),
  ).toBeNull();
});

it("checks danger by segment, undoes a pending dart, and scores misses only on takeout", () => {
  start("trainingRedZone");
  dart(25);
  dart(20, undefined, 3);
  expect(screen.getByText("Hit the red zone with dart 2.")).toBeTruthy();
  click("trainingRedZone.actions.undo");
  dart(null);
  expect(screen.getByText("Missed the board with dart 2.")).toBeTruthy();
  clear();
  expect(screen.getByText("Player 2 throws now")).toBeTruthy();
  dart(1);
  dart(2);
  dart(3);
  clear();
  expect(
    screen.getByText(
      i18n.t("trainingRedZone.result.winner", { player: "Player 2" }),
    ),
  ).toBeTruthy();
  click("trainingRedZone.actions.undo");
  act(() => selectBoard("manual"));
  click("trainingRedZone.throw.safe");
  expect(
    screen.getByText(
      i18n.t("trainingRedZone.result.winner", { player: "Player 2" }),
    ),
  ).toBeTruthy();
});

it("accepts keyboard placement for missing coordinates and undoes a bot reply with the human throw", () => {
  vi.useFakeTimers();
  render(
    <BullDecider
      game="trainingRedZone"
      players={[
        { id: "A", name: "A", color: "red" },
        { id: "B", name: "B", color: "blue", botLevelId: 1 },
      ]}
      onStart={vi.fn()}
    />,
  );
  dart(25);
  fireEvent.keyDown(
    screen.getByRole("button", { name: i18n.t("party.board") }),
    { key: "Enter" },
  );
  act(() => vi.advanceTimersByTime(3000));
  expect(screen.getByText("Registered throws: 1 / 2")).toBeTruthy();
  clear();
  dart(20, { x: 100, y: 120, distance: 40 });
  act(() => vi.advanceTimersByTime(3000));
  expect(screen.getByText("Registered throws: 2 / 2")).toBeTruthy();
  click("trainingRedZone.actions.undo");
  expect(screen.getByText("A throws now")).toBeTruthy();
});

it("keeps all three Golf darts until takeout and advances once for a grouping bonus", () => {
  render(<TrainingGolf />, { wrapper: MemoryRouter });
  click("trainingGolf.setup.start");
  expect(document.querySelector(".golf-controls")).toBeNull();
  const outer = { x: 100, y: 162, distance: 127 };
  dart(1, outer);
  dart(1, outer);
  expect(screen.getByText("Par · 4")).toBeTruthy();
  dart(1, outer);
  dart(1, undefined, 3);
  expect(screen.getByText("Grouping bonus · 3")).toBeTruthy();
  clear();
  clear();
  expect(document.querySelector(".golf-status > strong")?.textContent).toBe("2");
  expect(document.querySelector(".golf-scores b")?.textContent).toBe("-1");
  dart(2, { x: 100, y: 130, distance: 61 });
  expect(screen.getByText("Birdie · 3")).toBeTruthy();
});

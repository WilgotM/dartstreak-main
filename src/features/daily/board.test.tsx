// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { selectBoard, setManualOverride } from "@/features/scoring/useBoard";
import ThrowInput from "@/components/ThrowInput";
import DailyRound from "./DailyRound";

vi.hoisted(() => vi.stubEnv("VITE_AUTODARTS", "true"));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
class Board {
  static current: Board;
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  constructor() {
    Board.current = this;
  }
  close() {}
  visit(...darts: number[]) {
    const data = {
      event: darts.length ? "throwDetected" : "takeoutFinished",
      throws: darts.map((segmentNumber) => ({ segmentNumber, multiplier: 3 })),
    };
    this.onmessage?.({ data: JSON.stringify({ type: "state", data }) });
  }
}

const props = {
  videoRef: vi.fn(),
  stopRecording: vi.fn(),
  onComplete: vi.fn(async () => {}),
  onExpire: vi.fn(),
};

beforeEach(async () => {
  await i18n.changeLanguage("en");
  vi.stubGlobal("WebSocket", Board);
});
afterEach(() => {
  cleanup();
  selectBoard("manual");
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("accepts three visits via WebSocket, ignores replay and extra darts and requires review", async () => {
  selectBoard("board");
  render(
    <ThrowInput leagueId="league" userId="user" throwDate="2026-12-27"
      cameraRequired={false} boardOnly onComplete={props.onComplete} />
  );
  expect(document.querySelector("video")).toBeNull();
  expect(screen.queryByText(i18n.t("scoring.disconnect"))).toBeNull();
  const board = Board.current;
  act(() => {
    board.onopen?.();
    board.visit();
    for (const n of [20, 19, 18]) {
      board.visit(n, n, n);
      board.visit(n, n, n);
      board.visit();
    }
    board.visit(1);
  });
  expect(screen.getByText("513")).toBeTruthy();
  expect(props.onComplete).not.toHaveBeenCalled();
  await act(async () =>
    fireEvent.click(
      screen.getByRole("button", { name: i18n.t("daily.submit") }),
    ),
  );
  expect(props.onComplete).toHaveBeenCalledWith(
    [60, 60, 60, 57, 57, 57, 54, 54, 54],
    undefined,
  );
});

it("keeps the score when switching to manual and ignores later detections", () => {
  selectBoard("board");
  render(<DailyRound {...props} />);
  const board = Board.current;
  act(() => {
    board.onopen?.();
    board.visit(20);
  });
  fireEvent.click(
    screen.getByRole("button", { name: i18n.t("scoring.disconnect") }),
  );
  act(() => board.visit(20, 19));
  expect(document.querySelector(".daily-total strong")?.textContent).toBe("60");
  expect(document.querySelector(".daily-fields")).toBeTruthy();
  act(() => setManualOverride(false));
  act(() => board.visit(20, 19, 18));
  expect(document.querySelector(".daily-total strong")?.textContent).toBe(
    "114",
  );
});

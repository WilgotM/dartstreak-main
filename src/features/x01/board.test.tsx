// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { selectBoard } from "@/features/scoring/useBoard";
import type { BoardEvent } from "@/features/scoring/autodarts";
import useX01Match from "@/hooks/useX01Match";
import { DEFAULT_X01_SETTINGS, makeX01Dart } from "@/lib/x01Match";
import { DARTBOT_THROW_INTERVAL_MS } from "@/lib/dartbotTiming";
import BullOff from "./BullOff";

vi.hoisted(() => vi.stubEnv("VITE_AUTODARTS", "true"));
let receive: (event: BoardEvent) => void;
vi.mock("@/features/scoring/autodarts", () => ({
  connectBoard: (_host: string, callback: typeof receive) => {
    receive = callback;
    return () => {};
  },
}));
vi.mock("@/lib/trainingDartbot", async (original) => ({
  ...(await original<typeof import("@/lib/trainingDartbot")>()),
  simulateDartbotBull: () => ({ x: 110, y: 100, distance: 20 }),
}));

const send = (event: BoardEvent) => act(() => receive(event));
const dart = (
  segment: number | null,
  multiplier: 1 | 2 | 3 = 1,
  distance?: number,
) =>
  send({
    type: "dart",
    dart: {
      segment,
      multiplier,
      score: (segment ?? 0) * multiplier,
      isDouble: multiplier === 2,
      label: "hit",
      point: distance === undefined ? undefined : { x: 100, y: 100, distance },
    },
  });
const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));
function start(startScore: number) {
  const { result } = renderHook(() => useX01Match());
  act(() =>
    result.current.start({ ...DEFAULT_X01_SETTINGS, startScore }, "human"),
  );
  send({ type: "status", status: "ready" });
  return result;
}

beforeEach(async () => {
  await i18n.changeLanguage("en");
  vi.useFakeTimers();
  selectBoard("board");
});
afterEach(() => {
  cleanup();
  selectBoard("manual");
  vi.useRealTimers();
});

describe("X01 board scoring", () => {
  it("holds an early bust through takeout, supports undo and ignores darts during bot play", () => {
    const result = start(40);
    dart(20, 3);
    send({ type: "status", status: "takeout" });
    tick(5000);
    expect(result.current.match).toMatchObject({
      current: "human",
      bust: true,
    });
    expect(result.current.waiting).toBe(true);
    act(() => result.current.undo());
    send({ type: "clear" });
    send({ type: "status", status: "ready" });
    expect(result.current.match?.darts).toHaveLength(0);
    dart(null);
    dart(25);
    dart(5);
    expect(result.current.match?.players.human.remaining).toBe(10);
    send({ type: "clear" });
    expect(result.current.match?.current).toBe("bot");
    dart(20, 3);
    expect(result.current.match?.darts).toHaveLength(0);
  });

  it("waits for takeout on a bull checkout and blocks extra darts", () => {
    const result = start(50);
    dart(25, 2);
    dart(1);
    act(() => result.current.advance());
    expect(result.current.match?.phase).toBe("legEnd");
    expect(result.current.match?.darts).toEqual([makeX01Dart(50)]);
    send({ type: "clear" });
    act(() => result.current.advance());
    expect(result.current.match?.legNumber).toBe(2);
  });

  it("keeps the visit when switching to manual entry and ignores paused throws", () => {
    const result = start(100);
    act(() => result.current.setPaused(true));
    dart(20, 3);
    act(() => result.current.setPaused(false));
    dart(20, 3);
    act(() => selectBoard("manual"));
    expect(result.current.boardReady).toBe(false);
    act(() => result.current.humanDarts([makeX01Dart(20, 2)]));
    expect(result.current.match?.phase).toBe("legEnd");
    expect(result.current.waiting).toBe(false);
  });
});

function Bull({ start }: { start: (first: string) => void }) {
  const game = useX01Match();
  return (
    <BullOff
      paused={game.paused}
      playerName="Kim"
      levelId={1}
      onImpact={() => {}}
      onStart={start}
    />
  );
}

describe("BullOff board scoring", () => {
  it("uses the first measured point and waits for takeout before starting", () => {
    const onStart = vi.fn();
    render(<Bull start={onStart} />);
    send({ type: "status", status: "ready" });
    dart(25, 2, 0);
    dart(4, 1, 80);
    tick(DARTBOT_THROW_INTERVAL_MS);
    const button = screen.getByRole("button", { name: "Start match" });
    fireEvent.click(button);
    expect(onStart).not.toHaveBeenCalled();
    send({ type: "clear" });
    fireEvent.click(button);
    expect(onStart).toHaveBeenCalledWith("human");
  });

  it("allows keyboard marking when a segment lacks coordinates", () => {
    const onStart = vi.fn();
    render(<Bull start={onStart} />);
    send({ type: "status", status: "ready" });
    dart(25, 2);
    send({ type: "clear" });
    fireEvent.click(screen.getByRole("button", { name: /Mark your dart/ }));
    tick(DARTBOT_THROW_INTERVAL_MS);
    fireEvent.click(screen.getByRole("button", { name: "Start match" }));
    expect(onStart).toHaveBeenCalledWith("human");
  });
});

import { afterEach, expect, it, vi } from "vitest";
import { Vector3 } from "three/webgpu";
import { session, reduceSession } from "../miniGolf/session";
import { adventure } from "./adventure";
import { defaultAim, startSkyGolf } from "./game";
import { flightSolver, guideFlight } from "./flightSolver";
import { simulate } from "./physics";

const hole = adventure[0];
const start = hole.path[0];
const input = defaultAim(hole, start);
const players = [{ id: "p", name: "Player", color: "#fff" }];

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function fakeWorker() {
  const worker = {
    terminate: vi.fn(),
    postMessage: vi.fn(),
    onmessage: null as Worker["onmessage"],
    onerror: null as (() => void) | null,
  };
  vi.stubGlobal("Worker", class { constructor() { return worker; } });
  vi.stubGlobal("window", globalThis);
  return worker;
}

it("restores cloned positions and ignores a late worker result", () => {
  const worker = fakeWorker();
  const solver = flightSolver();
  const complete = vi.fn();
  const cancel = solver.solve(hole, start, input, complete);
  const old = worker.onmessage;
  if (cancel) cancel();
  solver.solve(hole, start, input, complete);
  const flight = simulate(hole, start, input);
  const aim = defaultAim(hole, flight.end);
  const guide = simulate(hole, flight.end, aim);
  const reply = (id: number) =>
    new MessageEvent("message", { data: structuredClone({ id, flight, guide }) });
  old.call(worker, reply(1));
  worker.onmessage.call(worker, reply(1));
  expect(complete).not.toHaveBeenCalled();
  worker.onmessage.call(worker, reply(2));
  expect(complete).toHaveBeenCalledOnce();
  const restored = complete.mock.calls[0][0];
  expect(restored.frames[0]).toBeInstanceOf(Vector3);
  expect(restored.end).toBeInstanceOf(Vector3);
  expect(restored).toEqual(flight);
  expect(guideFlight(hole, restored.end, aim)).toEqual(guide);
  solver.dispose();
  expect(worker.terminate).toHaveBeenCalledOnce();
});

it("falls back once if the worker hangs and rejects stale throws after restart", () => {
  vi.useFakeTimers();
  const worker = fakeWorker();
  const solver = flightSolver();
  const complete = vi.fn();
  solver.solve(hole, start, input, complete);
  vi.advanceTimersByTime(2100);
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(complete).toHaveBeenCalledExactlyOnceWith();
  const game = startSkyGolf(players);
  const state = { ...session(game), pending: [input, "clear" as const, input] };
  const restarted = { ...state, game: startSkyGolf(players) };
  const prepared = { game, input };
  expect(reduceSession(restarted, { type: "process", prepared })).toBe(restarted);
  const fallback = reduceSession(state, { type: "process", prepared });
  expect(fallback.play.flight).toEqual(simulate(hole, start, input));
  expect(fallback.pending).toEqual(["clear", input]);
  const ready = reduceSession(state, {
    type: "process", prepared: { ...prepared, flight: fallback.play.flight },
  });
  expect(ready.play.flight).toBe(fallback.play.flight);
  expect(ready.pending).toEqual(fallback.pending);
});

it("allows synchronous play when workers cannot be created", () => {
  vi.stubGlobal("Worker", undefined);
  expect(flightSolver()).toBeNull();
});

it("prepares the requested course and falls back without dropping a shot on load error", () => {
  const worker = fakeWorker();
  const solver = flightSolver();
  solver.warm(adventure[17]);
  expect(worker.postMessage).toHaveBeenCalledWith({ index: 17 });
  const complete = vi.fn();
  solver.solve(hole, start, input, complete);
  worker.onerror();
  expect(complete).toHaveBeenCalledExactlyOnceWith();
  expect(worker.terminate).toHaveBeenCalledOnce();
  solver.solve(hole, start, input, complete);
  expect(complete).toHaveBeenCalledTimes(2);
  expect(worker.postMessage).toHaveBeenCalledTimes(2);
});

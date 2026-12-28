import { afterEach, describe, expect, it, vi } from "vitest";
import { connectBoard, type BoardEvent } from "./autodarts";

class Socket {
  static all: Socket[] = [];
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (message: { data: string }) => void;
  constructor(readonly url: string) {
    Socket.all.push(this);
  }
  close = vi.fn(() => this.onclose?.());
  state(event: string, throws: unknown[], status = "throw") {
    this.onmessage?.({
      data: JSON.stringify({ type: "state", data: { event, throws, status } }),
    });
  }
}

function listen(
  host = "board.local",
  request: typeof fetch = () => new Promise<Response>(() => {}),
) {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", Socket);
  vi.stubGlobal("fetch", request);
  const events: BoardEvent[] = [];
  const stop = connectBoard(host, (event) => events.push(event));
  const socket = Socket.all[0];
  socket?.onopen?.();
  const darts = () =>
    events.flatMap((event) => (event.type === "dart" ? [event.dart] : []));
  return { socket, events, stop, darts };
}

afterEach(() => {
  Socket.all = [];
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const triple = { segmentNumber: 20, multiplier: 3, coordsX: 0, coordsY: 0.6 };
const single = { segmentNumber: 6, multiplier: 1 };

describe("local board events", () => {
  it("waits while Board Manager is still starting its cameras", () => {
    const { socket, events, stop } = listen();
    socket.state("starting", [], "starting");
    expect(events.at(-1)).toMatchObject({ status: "connecting" });
    socket.state("started", [], "throw");
    expect(events.at(-1)).toMatchObject({ status: "ready" });
    stop();
  });


  it("checks a silent manager once and waits for active detection", async () => {
    const request = vi.fn(async () =>
      Response.json({
        status: "stopped",
        event: "stopped",
        running: false,
        throws: [],
      }),
    );
    const { socket, events, darts } = listen("127.0.0.1:5000", request);
    await vi.advanceTimersByTimeAsync(0);
    expect(request).toHaveBeenCalledExactlyOnceWith(
      "http://127.0.0.1:5000/api/state",
      expect.objectContaining({ cache: "no-store", credentials: "omit" }),
    );
    expect(events).toEqual([
      { type: "status", status: "connecting" },
      { type: "status", status: "stopped" },
    ]);
    socket.state("started", [], "calibrating");
    expect(events.at(-1)).toMatchObject({ status: "calibrating" });
    socket.state("started", []);
    expect(events.at(-1)).toMatchObject({ status: "ready" });
    socket.state("throwDetected", [single]);
    expect(darts()).toHaveLength(1);
  });

  it("requires a fresh board if the initial read already contains throws", async () => {
    const { socket, events, darts } = listen("board.local", async () =>
      Response.json({
        event: "throwDetected",
        status: "throw",
        throws: [single],
      }),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(events.at(-1)).toMatchObject({ status: "takeout" });
    socket.state("throwDetected", [single, triple]);
    socket.state("takeoutStarted", [], "takeoutInProgress");
    expect(darts()).toHaveLength(0);
    expect(events.at(-1)).toMatchObject({ status: "takeout" });
    socket.state("takeoutFinished", []);
    socket.state("takeoutFinished", [triple]);
    socket.state("throwDetected", [triple]);
    expect(darts().map((d) => d.label)).toEqual(["T20"]);
    expect(events.filter((e) => e.type === "clear")).toHaveLength(1);
  });

  it("accepts a takeout without a throws array on an initially occupied board", async () => {
    const { socket, events, darts } = listen("board.local", async () =>
      Response.json({ status: "throw", throws: [single] }),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(events.at(-1)).toMatchObject({ status: "takeout" });
    socket.onmessage?.({
      data: '{"type":"state","data":{"event":"takeoutFinished","status":"throw"}}',
    });
    expect(events.at(-1)).toMatchObject({ status: "ready" });
    socket.state("throwDetected", [triple]);
    expect(darts().map((dart) => dart.label)).toEqual(["T20"]);
    expect(events.filter((event) => event.type === "clear")).toHaveLength(1);
  });

  it("prioritises a live throw over a delayed status and aborts on close", async () => {
    const requests: { signal: AbortSignal; deliver: (r: Response) => void }[] =
      [];
    const { socket, events, darts, stop } = listen(
      "board.local",
      (_, options) =>
        new Promise<Response>((deliver) =>
          requests.push({ signal: options.signal, deliver }),
        ),
    );
    socket.onmessage?.({ data: '{"type":"stats","data":{}}' });
    expect(requests[0].signal.aborted).toBe(false);
    socket.state("throwDetected", [triple]);
    expect(requests[0].signal.aborted).toBe(true);
    requests[0].deliver(Response.json({ running: false }));
    await vi.advanceTimersByTimeAsync(0);
    expect(events.at(-1)).toMatchObject({ status: "ready" });
    expect(darts()).toHaveLength(1);
    socket.close();
    vi.advanceTimersByTime(1000);
    Socket.all[1].onopen?.();
    expect(requests[1].signal.aborted).toBe(false);
    stop();
    expect(requests[1].signal.aborted).toBe(true);
    requests[1].deliver(Response.json({ running: false }));
    await vi.advanceTimersByTimeAsync(3000);
    expect(events.at(-1)).toMatchObject({ status: "connecting" });
  });

  it("uses a reconnect baseline without re-counting the previous dart", async () => {
    const { socket, events, darts } = listen("board.local", async () =>
      Response.json({
        event: "throwDetected",
        status: "throw",
        throws: [single],
      }),
    );
    socket.state("throwDetected", [single]);
    socket.close();
    vi.advanceTimersByTime(1000);
    const second = Socket.all[1];
    second.onopen?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(events.at(-1)).toMatchObject({ status: "ready" });
    second.state("throwDetected", [single, triple]);
    expect(darts().map((d) => d.label)).toEqual(["S6", "T20"]);
    expect(events.some((e) => e.type === "clear")).toBe(false);
  });

  it("counts the very first throw after reconnecting to an empty board", async () => {
    const { socket, events, darts } = listen("board.local", async () =>
      Response.json({ event: "takeoutFinished", status: "throw", throws: [] }),
    );
    socket.state("throwDetected", [single]);
    socket.close();
    vi.advanceTimersByTime(1000);
    Socket.all[1].onopen?.();
    await vi.advanceTimersByTimeAsync(0);
    Socket.all[1].state("throwDetected", [triple]);
    expect(darts().map((d) => d.label)).toEqual(["S6", "T20"]);
    expect(events.filter((e) => e.type === "clear")).toHaveLength(1);
  });

  it.each(["timeout", "unsupported", "blocked"])(
    "keeps the WebSocket working if the state request is %s",
    async (failure) => {
      const { socket, events, darts } = listen("board.local", async () => {
        if (failure === "timeout") return new Promise<Response>(() => {});
        if (failure === "blocked") throw new Error("blocked");
        return new Response(null, { status: 404 });
      });
      await vi.advanceTimersByTimeAsync(2100);
      expect(events.at(-1)).toMatchObject({ status: "ready" });
      socket.state("throwDetected", [triple]);
      expect(darts()).toHaveLength(1);
    },
  );

  it("counts each position once even for identical hits and repeated frames", () => {
    const { socket, darts, events } = listen();
    expect(socket.url).toBe("ws://board.local:3180/api/events");
    socket.state("started", [triple]);
    expect(darts()).toEqual([]);
    socket.state("throwDetected", [triple]);
    socket.state("throwDetected", [triple]);
    socket.state("throwDetected", [triple, triple, single], "takeout");
    expect(darts().map((dart) => dart.label)).toEqual(["T20", "T20", "S6"]);
    expect(darts()[0]).toMatchObject({
      score: 60,
      point: { x: 100, y: 50.2, distance: 102 },
    });
    expect(events.at(-1)).toEqual({ type: "status", status: "takeout" });
  });

  it("baselines an occupied board and reads legacy nested segments and coordinates", () => {
    const { socket, darts } = listen("127.0.0.1:5000");
    expect(socket.url).toBe("ws://127.0.0.1:5000/api/events");
    const outer = { segment: { number: 25, multiplier: 1 } };
    const bull = {
      segment: { number: 25, multiplier: 2 },
      coords: { x: 0, y: 0 },
    };
    socket.state("Started", [single, single]);
    socket.state("Throw detected", [single, single, bull]);
    socket.state("Takeout finished", []);
    socket.state("Throw detected", [outer]);
    expect(darts()).toEqual([
      {
        segment: 25,
        multiplier: 2,
        score: 50,
        label: "BULL",
        isDouble: true,
        point: { x: 100, y: 100, distance: 0 },
      },
      { segment: 25, multiplier: 1, score: 25, label: "25", isDouble: false },
    ]);
  });

  it("waits for removal to finish and ignores stale takeout markers", () => {
    const { socket, events, darts } = listen();
    socket.state("throwDetected", [single]);
    socket.state("Takeout started", [], "Takeout in progress");
    expect(events.some((event) => event.type === "clear")).toBe(false);
    socket.state("takeoutFinished", []);
    socket.state("takeoutFinished", [triple]);
    socket.state("throwDetected", [triple]);
    socket.state("takeoutFinished", [triple]);
    socket.state("throwDetected", [triple]);
    expect(events.filter((event) => event.type === "clear")).toHaveLength(1);
    expect(darts().map((dart) => dart.score)).toEqual([6, 60]);
  });

  it("distinguishes surround misses from failed detections and invalid scores", () => {
    const { socket, events, darts } = listen();
    socket.state("started", [], "Calibrating");
    expect(events.at(-1)).toMatchObject({ status: "calibrating" });
    const miss = { segmentNumber: 14, multiplier: 0, bed: "Outside" };
    socket.state("throwDetected", [miss]);
    socket.state("throwDetected", [
      miss,
      { ...single, failed: true },
      { segmentNumber: 25, multiplier: 3 },
    ]);
    expect(darts()).toEqual([
      {
        score: 0,
        label: "MISS",
        isDouble: false,
        segment: null,
        multiplier: 1,
      },
    ]);
    expect(events.at(-1)).toMatchObject({ status: "unknown" });
    socket.state("Manual reset", []);
    expect(events.at(-1)).toMatchObject({ status: "ready" });
  });

  it("ignores malformed and unrelated frames and re-baselines on reconnect", () => {
    const { socket, events, darts, stop } = listen();
    for (const data of ["{", "null", '{"type":"stats","data":{"throws":[]}}'])
      socket.onmessage?.({ data });
    expect(events).toEqual([{ type: "status", status: "connecting" }]);
    socket.state("throwDetected", [single]);
    socket.close();
    expect(events.at(-1)).toMatchObject({ status: "offline" });
    vi.advanceTimersByTime(1000);
    const next = Socket.all[1];
    next.onopen?.();
    next.state("throwDetected", [single]);
    next.state("throwDetected", [single, triple]);
    stop();
    next.state("throwDetected", [single, triple, single]);
    vi.advanceTimersByTime(60000);
    expect(next.close).toHaveBeenCalledOnce();
    expect(Socket.all).toHaveLength(2);
    expect(darts().map((dart) => dart.score)).toEqual([6, 60]);
  });

  it("clears the previous turn if darts were removed while disconnected", () => {
    const { socket, events } = listen();
    socket.state("throwDetected", [single]);
    socket.close();
    vi.advanceTimersByTime(1000);
    Socket.all[1].onopen?.();
    Socket.all[1].state("started", []);
    Socket.all[1].state("started", []);
    expect(events.filter((event) => event.type === "clear")).toHaveLength(1);
  });

  it("ignores stopped, calibrating and oversize snapshots and never awards a bouncer as bull", () => {
    const { socket, darts, events } = listen();
    socket.state("started", []);
    socket.state("throwDetected", [single], "stopped");
    socket.state("throwDetected", [single], "calibrating");
    socket.state("throwDetected", [single, single, single, single]);
    socket.state("throwDetected", [
      {
        segmentNumber: 25,
        multiplier: 2,
        bouncer: true,
        coordsX: 0,
        coordsY: 0,
      },
    ]);
    expect(darts()).toEqual([]);
    expect(events.slice(-2)).toEqual([
      { type: "status", status: "unknown" },
      { type: "unread" },
    ]);
  });

  it("cancels a pending retry", () => {
    const { socket, stop } = listen();
    socket.close();
    stop();
    vi.advanceTimersByTime(60000);
    expect(Socket.all).toHaveLength(1);
  });

  it.each(["user@board", "board/path", "ws://board", "board?query"])(
    "rejects %s",
    (host) => {
      expect(listen(host).events).toEqual([
        { type: "status", status: "offline" },
      ]);
      expect(Socket.all).toHaveLength(0);
    },
  );
});

it("scores practice snapshots once and starts a new visit after takeout", async () => {
  const { boardReader } = await import("./autodarts");
  const events: BoardEvent[] = [];
  const read = boardReader(event => events.push(event), false, false);
  const dart = { number: 20, multiplier: 3, coordsX: 0, coordsY: 103 / 170 };
  const hit = { event: "throwDetected", throws: [dart] };
  read({ throws: [] }, true);
  read(hit);
  read(hit);
  read({ event: "takeoutFinished", throws: [] });
  read(hit);
  expect(events.map(event => event.type).filter(type => type !== "status")).toEqual(["dart", "clear", "dart"]);
  expect(events[1]).toMatchObject({ dart: { label: "T20", score: 60, point: { distance: expect.closeTo(103) } } });
});

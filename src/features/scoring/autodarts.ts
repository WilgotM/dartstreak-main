export type BoardDart = {
  score: number;
  label: string;
  isDouble: boolean;
  segment: number | null;
  multiplier: 1 | 2 | 3;
  point?: { x: number; y: number; distance: number };
};

type Status =
  | "connecting"
  | "ready"
  | "offline"
  | "stopped"
  | "calibrating"
  | "takeout"
  | "unknown";

export type BoardEvent =
  | { type: "dart"; dart: BoardDart }
  | { type: "unread" }
  | { type: "clear" }
  | { type: "status"; status: Status };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseDart(raw: unknown): BoardDart | null {
  if (!record(raw) || raw.failed === true || raw.bouncer === true) return null;
  const hit = record(raw.segment) ? raw.segment : raw;
  const segment = hit.number ?? hit.segmentNumber;
  const multiplier = hit.multiplier;
  const x = record(raw.coords) ? raw.coords.x : raw.coordsX;
  const y = record(raw.coords) ? raw.coords.y : raw.coordsY;

  // Autodarts uses the double ring as unit radius with positive Y upwards.
  const point =
    typeof x === "number" &&
    typeof y === "number" &&
    Number.isFinite(Math.hypot(x, y) * 170)
      ? { x: 100 + 83 * x, y: 100 - 83 * y, distance: Math.hypot(x, y) * 170 }
      : undefined;

  if (multiplier === 0 || hit.bed === "Outside" || segment === 0) {
    return {
      score: 0,
      label: "MISS",
      isDouble: false,
      segment: null,
      multiplier: 1,
      point,
    };
  }
  if (
    typeof segment !== "number" ||
    !Number.isInteger(segment) ||
    (segment !== 25 && (segment < 1 || segment > 20)) ||
    (multiplier !== 1 && multiplier !== 2 && multiplier !== 3) ||
    (segment === 25 && multiplier === 3)
  )
    return null;

  const prefix = multiplier === 3 ? "T" : multiplier === 2 ? "D" : "S";
  const label =
    segment === 25 ? (multiplier === 2 ? "BULL" : "25") : prefix + segment;
  return {
    score: segment * multiplier,
    label,
    isDouble: multiplier === 2,
    segment,
    multiplier,
    point,
  };
}

function marker(value: unknown) {
  return typeof value === "string"
    ? value.toLowerCase().replace(/\s/g, "")
    : "";
}

function stateFrame(message: unknown) {
  if (typeof message !== "string") return;
  try {
    const frame: unknown = JSON.parse(message);
    if (record(frame) && frame.type === "state" && record(frame.data))
      return frame.data;
  } catch {
    // Board Manager also sends non-state messages.
  }
}

export function boardReader(
  update: (event: BoardEvent) => void,
  reconnect: boolean,
  occupied: boolean,
) {
  let count: number | undefined;
  let removing = false;
  let failed = false;
  let needsEmptyBoard = false;
  return (state: Record<string, unknown>, initial = false) => {
    const event = marker(state.event);
    const status = marker(state.status);
    const darts = Array.isArray(state.throws) ? state.throws : undefined;
    if (status === "starting" || (!status && event === "starting")) {
      update({ type: "status", status: "connecting" });
      return;
    }
    if (status.startsWith("calibrat")) {
      update({ type: "status", status: "calibrating" });
      return;
    }
    if (status === "error") {
      update({ type: "status", status: "offline" });
      return;
    }
    if (
      state.running === false ||
      status === "stopped" ||
      event === "stopped"
    ) {
      update({ type: "status", status: "stopped" });
      return;
    }
    if (darts && darts.length > 3) {
      update({ type: "status", status: "unknown" });
      return;
    }
    const takingOut =
      status === "takeoutinprogress" || event === "takeoutstarted";
    const empty = darts?.length === 0 || (!darts && state.numThrows === 0);
    if (takingOut) removing = true;
    // Board Manager can repeat the last event name on the next visit's
    // first dart. A populated snapshot alone cannot end that visit.
    const finished =
      !initial &&
      event === "takeoutfinished" &&
      (removing || count === undefined || (!darts && state.numThrows == null));
    const cleared = !takingOut && (empty || finished);

    // GET /api/state is a baseline, never a new throw. A fresh game must
    // wait for a clean board. During reconnect, keep the current visit.
    if (initial && darts?.length) {
      count = darts.length;
      needsEmptyBoard = !occupied;
    }
    if (needsEmptyBoard && !cleared) {
      update({ type: "status", status: "takeout" });
      return;
    }
    needsEmptyBoard = false;

    if (cleared) {
      if (count || removing || occupied) update({ type: "clear" });
      occupied = false;
      count = 0;
      removing = false;
      failed = false;
    }

    if (darts && count === undefined) {
      // A reconnect may replay the last detection. On a fresh connection
      // 2.1 can send started with the first hit just before throwDetected.
      const live =
        !reconnect &&
        (event === "throwdetected" ||
          (event === "started" && darts.length === 1));
      count = live ? Math.max(0, darts.length - 1) : darts.length;
    }
    if (!initial && darts && !removing && event === "throwdetected") {
      for (const raw of darts.slice(count)) {
        const dart = parseDart(raw);
        if (dart) update({ type: "dart", dart });
        else {
          failed = true;
          update({ type: "unread" });
        }
      }
      count = Math.max(count ?? 0, darts.length);
    }

    let next: Status = "ready";
    if (failed) next = "unknown";
    else if (removing || status === "takeout") next = "takeout";
    update({ type: "status", status: next });
  };
}

// A stopped board can keep its WebSocket open indefinitely without sending
// an initial state. Older managers may only support the events endpoint.
function readInitialState(
  url: string,
  accept: (state?: Record<string, unknown>) => void,
) {
  const controller = new AbortController();
  const cancel = () => {
    clearTimeout(timeout);
    controller.abort();
  };
  const timeout = setTimeout(() => {
    cancel();
    accept();
  }, 2000);
  const read = async () => {
    let state: unknown;
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
      });
      if (response.ok) state = await response.json();
    } catch {
      // Fall back to the event stream if the HTTP endpoint is unavailable.
    }
    if (controller.signal.aborted) return;
    clearTimeout(timeout);
    accept(record(state) ? state : undefined);
  };
  void read();
  return cancel;
}

function boardUrl(host: string) {
  const value = host.trim();
  const address = /^[\da-f]*:[\da-f:]*:/i.test(value) ? `[${value}]` : value;
  const match = /^(\[[\da-f:.]+\]|[\w.-]+)(?::(\d{1,5}))?$/i.exec(address);
  if (!match || Number(match[2]) === 0 || Number(match[2]) > 65535) return null;
  const addressPort = `${match[1]}:${match[2] ?? "3180"}`;
  return {
    events: `ws://${addressPort}/api/events`,
    state: `http://${addressPort}/api/state`,
  };
}

export function connectBoard(
  host: string,
  update: (event: BoardEvent) => void,
): () => void {
  const url = boardUrl(host);
  if (!url) {
    update({ type: "status", status: "offline" });
    return () => {};
  }

  let socket: WebSocket | undefined;
  let cancelInitial: (() => void) | undefined;
  let retry: ReturnType<typeof setTimeout>;
  let delay = 1000;
  let opened = false;
  let occupied = false;
  let status: Status | undefined;
  function emit(event: BoardEvent) {
    if (event.type === "dart" || event.type === "unread") occupied = true;
    if (event.type === "clear") occupied = false;
    if (event.type === "status") {
      if (status === event.status) return;
      status = event.status;
    }
    update(event);
  }

  const open = () => {
    emit({ type: "status", status: "connecting" });
    let current: WebSocket;
    try {
      current = new WebSocket(url.events);
    } catch {
      emit({ type: "status", status: "offline" });
      return;
    }
    socket = current;
    const read = boardReader(emit, opened, occupied);
    current.onopen = () => {
      if (socket !== current) return;
      opened = true;
      delay = 1000;
      cancelInitial = readInitialState(url.state, (state) => {
        if (socket !== current) return;
        cancelInitial = undefined;
        if (state) read(state, true);
        else emit({ type: "status", status: "ready" });
      });
    };
    current.onmessage = ({ data }) => {
      if (socket !== current) return;
      const state = stateFrame(data);
      if (!state) return;
      cancelInitial?.();
      cancelInitial = undefined;
      read(state);
    };
    current.onclose = () => {
      if (socket !== current) return;
      cancelInitial?.();
      socket = undefined;
      retry = setTimeout(open, delay);
      delay = Math.min(delay * 2, 30000);
      emit({ type: "status", status: "offline" });
    };
  };

  open();
  return () => {
    cancelInitial?.();
    clearTimeout(retry);
    const current = socket;
    socket = undefined;
    current?.close();
  };
}

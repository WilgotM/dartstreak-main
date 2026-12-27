import { useLayoutEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { local } from "@/lib/preferences";
import { connectBoard, type BoardDart, type BoardEvent } from "./autodarts";

export type { BoardDart };
const developmentBoard = import.meta.env.DEV && import.meta.env.MODE !== "test";
export const boardAvailable =
  developmentBoard || import.meta.env.VITE_AUTODARTS === "true";

type Mode = "manual" | "board";
type Status = Extract<BoardEvent, { type: "status" }>["status"];
interface Snapshot {
  manual: boolean;
  mode: Mode;
  host: string;
  status: Status;
  darts: BoardDart[];
  unread: boolean;
}
interface Receiver {
  active?: boolean;
  enabled: boolean;
  onDart: (dart: BoardDart) => void;
  onUnread?: () => void;
  onClear?: () => void;
}

const addressKey = "dartstreak.board.address";
const activeKey = "dartstreak.board.enabled";
export function validAddress(value: string) {
  if (!/^[\w.-]+(:\d{1,5})?$/.test(value)) return false;
  try {
    const { hostname, port } = new URL("ws://" + value);
    return !!hostname && port !== "0";
  } catch {
    return false;
  }
}
const saved = local.get(addressKey) ?? "localhost:3180";
let state: Snapshot = {
  manual: false,
  host: validAddress(saved) ? saved : "localhost:3180",
  mode: boardAvailable && local.get(activeKey) === "true" ? "board" : "manual",
  status: "offline",
  darts: [],
  unread: false,
};
let stop: (() => void) | undefined;
const listeners = new Set<() => void>();
const receivers = new Set<Receiver>();
const snapshot = () => state;
function publish(next: Partial<Snapshot>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function receive(event: BoardEvent) {
  if (event.type === "status") {
    publish({ status: event.status });
    return;
  }
  // Multiple darts can arrive in one snapshot. Commit each before deciding
  // whether the next dart still belongs to this player/turn.
  flushSync(() => {
    const receiver = [...receivers][receivers.size - 1];
    if (event.type === "clear") {
      publish({ darts: [], unread: false });
      receiver?.onClear?.();
    } else if (event.type === "unread") {
      publish({ unread: true });
      if (receiver?.enabled) receiver.onUnread?.();
    } else {
      publish({ darts: [...state.darts, event.dart].slice(-3) });
      if (receiver?.enabled) receiver.onDart(event.dart);
    }
  });
}

function start() {
  if (state.mode !== "board" || stop || !listeners.size) return;
  publish({ status: "connecting" });
  stop = connectBoard(state.host, receive);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
    // Keep the connection through a route change or StrictMode remount.
    queueMicrotask(() => {
      if (!listeners.size && stop) {
        stop();
        stop = undefined;
        publish({ status: "offline", darts: [], unread: false });
      }
    });
  };
}

export function selectBoard(mode: Mode, host = state.host) {
  if (!boardAvailable || !validAddress(host)) return;
  stop?.();
  stop = undefined;
  local.set(addressKey, host);
  local.set(activeKey, mode === "board" ? "true" : null);
  publish({
    mode,
    manual: false,
    host,
    darts: [],
    unread: false,
    status: "offline",
  });
  start();
}

// Manual corrections apply to the current game only. Keep the saved board.
export function setManualOverride(manual: boolean) {
  if (state.manual !== manual) publish({ manual });
}

export function useBoardState() {
  return useSyncExternalStore(subscribe, snapshot);
}

export function useBoard(receiver: Receiver) {
  const { mode, status, manual } = useBoardState();
  useLayoutEffect(() => {
    if (manual || receiver.active === false) return;
    receivers.add(receiver);
    return () => {
      receivers.delete(receiver);
    };
  }, [receiver, manual]);
  const automatic = mode === "board" && !manual;
  return { automatic, ready: automatic && status === "ready" };
}

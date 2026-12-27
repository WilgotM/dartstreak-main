import { useBoard } from "@/features/scoring/useBoard";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  dartbotTurnForm,
  getDartbotLevel,
  simulateDartbotThrow,
  type DartbotThrow,
} from "@/lib/trainingDartbot";
import {
  advanceX01Match,
  bustX01Visit,
  chooseX01DartbotAim,
  createX01Match,
  makeX01Dart,
  throwX01Dart,
  type X01Dart,
  type X01Match,
  type X01Player,
  type X01Settings,
} from "@/lib/x01Match";

export const X01_FLIGHT_MS = 260;
export const X01_HUMAN_ADVANCE_MS = 2200;

export const getX01ThrowDelay = (
  pace: X01Settings["pace"],
  first: boolean,
  checkout: boolean,
  random = Math.random,
) => {
  const base = pace === "quick" ? 750 : pace === "relaxed" ? 2600 : 1700;
  return base + (first ? 700 : 0) + (checkout ? 450 : 0) + random() * 350;
};

interface MatchState {
  match: X01Match | null;
  history: X01Match[];
  takeout?: "waiting" | "cleared";
  botDarts: DartbotThrow[];
}

type MatchAction =
  | { type: "start"; settings: X01Settings; starter: X01Player }
  | { type: "darts"; darts: X01Dart[]; total: boolean; board?: boolean }
  | { type: "clear" }
  | { type: "flight" | "impact"; dart: DartbotThrow; expected: X01Match }
  | { type: "advance"; expected: X01Match }
  | { type: "bust" | "undo" | "reset" };

const initialState: MatchState = { match: null, history: [], botDarts: [] };

const asMatchDart = ({ score, label }: DartbotThrow): X01Dart => ({
  score,
  label,
  kind:
    label === "BULL"
      ? "DB"
      : label === "25"
        ? "SB"
        : score === 0
          ? "M"
          : (label[0] as X01Dart["kind"]),
});

function reducer(state: MatchState, action: MatchAction): MatchState {
  if (action.type === "start")
    return {
      ...initialState,
      match: createX01Match(action.settings, action.starter),
    };
  if (action.type === "reset") return initialState;
  const previous = state.match;
  if (!previous || ("expected" in action && action.expected !== previous))
    return state;

  switch (action.type) {
    case "clear":
      return state.takeout === "waiting"
        ? { ...state, takeout: "cleared" }
        : state;
    case "advance": {
      const match = advanceX01Match(previous);
      if (match === previous) return state;
      const keepDarts =
        previous.phase === "visitEnd" && previous.current === "bot";
      return { match, history: [], botDarts: keepDarts ? state.botDarts : [] };
    }
    case "flight":
      return {
        ...state,
        botDarts: [
          ...state.botDarts.slice(0, previous.darts.length),
          action.dart,
        ],
      };
    case "impact":
      return {
        ...state,
        match: throwX01Dart(previous, asMatchDart(action.dart)),
      };
    case "undo": {
      const match = state.history[state.history.length - 1];
      return match
        ? {
            ...state,
            match,
            takeout: undefined,
            history: state.history.slice(0, -1),
          }
        : state;
    }
  }

  if (previous.current !== "human" || previous.phase !== "throwing")
    return state;
  if (action.type === "bust") {
    return {
      ...state,
      match: bustX01Visit(previous),
      history: [...state.history, previous],
    };
  }
  if (action.type !== "darts" || !action.darts.length) return state;
  const start: X01Match = {
    ...previous,
    visitInput: action.total ? "total" : "darts",
  };
  const match = action.darts.reduce(throwX01Dart, start);
  return {
    ...state,
    match,
    takeout: action.board && match.phase !== "throwing" ? "waiting" : undefined,
    history: [...state.history, previous],
  };
}

export default function useX01Match(onImpact?: (dart: DartbotThrow) => void) {
  const [{ match, history, botDarts, takeout }, dispatch] = useReducer(
    reducer,
    initialState,
  );
  const [manualPause, setPaused] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const paused = manualPause || hidden;
  const { ready, automatic } = useBoard({
    active: !!match,
    enabled:
      !paused && match?.current === "human" && match.phase === "throwing",
    onDart: ({ segment, score, multiplier }) => {
      const dart =
        segment === 25
          ? makeX01Dart(score)
          : makeX01Dart(segment ?? 0, multiplier);
      dispatch({ type: "darts", darts: [dart], total: false, board: true });
    },
    onClear: () => dispatch({ type: "clear" }),
  });
  const waiting = automatic && takeout === "waiting";
  const form = useRef(1);
  const pending = useRef<DartbotThrow | null>(null);
  const impact = useRef(onImpact);

  useEffect(() => {
    impact.current = onImpact;
  }, [onImpact]);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const start = useCallback((settings: X01Settings, starter: X01Player) => {
    pending.current = null;
    form.current = dartbotTurnForm();
    setPaused(false);
    dispatch({ type: "start", settings, starter });
  }, []);
  const reset = useCallback(() => {
    pending.current = null;
    setPaused(false);
    dispatch({ type: "reset" });
  }, []);
  const advance = useCallback(() => {
    if (
      paused ||
      waiting ||
      !match ||
      (match.phase !== "visitEnd" && match.phase !== "legEnd")
    )
      return;
    pending.current = null;
    form.current = dartbotTurnForm();
    dispatch({ type: "advance", expected: match });
  }, [match, paused, waiting]);

  useEffect(() => {
    if (paused || waiting || match?.phase !== "visitEnd") return;
    if (takeout === "cleared") {
      advance();
      return;
    }
    const delay =
      match.current === "human"
        ? X01_HUMAN_ADVANCE_MS
        : match.settings.pace === "quick"
          ? 1100
          : 2300;
    const timer = window.setTimeout(advance, delay);
    return () => window.clearTimeout(timer);
  }, [advance, match, paused, takeout, waiting]);

  useEffect(() => {
    if (paused || match?.current !== "bot" || match.phase !== "throwing")
      return;
    const level = getDartbotLevel(match.settings.levelId);
    const delay = pending.current
      ? 300
      : getX01ThrowDelay(
          match.settings.pace,
          match.darts.length === 0,
          match.players.bot.remaining <= 170,
        );
    let flightTimer: number | undefined;
    const timer = window.setTimeout(() => {
      // Pausing during a flight must never re-roll the throw or count it twice.
      const dart =
        pending.current ??
        simulateDartbotThrow(
          level,
          chooseX01DartbotAim(match, level),
          Math.random,
          form.current,
        );
      pending.current = dart;
      dispatch({ type: "flight", expected: match, dart });
      flightTimer = window.setTimeout(() => {
        pending.current = null;
        impact.current?.(dart);
        dispatch({ type: "impact", expected: match, dart });
      }, X01_FLIGHT_MS);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(flightTimer);
    };
  }, [match, paused]);

  return {
    match,
    botDarts,
    paused,
    boardReady: ready,
    waiting,
    setPaused,
    start,
    reset,
    advance,
    humanDarts: (darts: X01Dart[], total = false) => {
      if (!paused) dispatch({ type: "darts", darts, total });
    },
    bust: () => {
      if (!paused) dispatch({ type: "bust" });
    },
    undo: () => {
      if (!paused) dispatch({ type: "undo" });
    },
    canUndo: history.length > 0,
  };
}

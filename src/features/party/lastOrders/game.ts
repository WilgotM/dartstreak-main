import type { BoardDart } from "@/features/scoring/useBoard";
import { DART_OPTIONS } from "@/lib/trainingCheckout";
import type { DartbotAim } from "@/lib/trainingDartbot";
import type { PartyPlayer } from "../usePartyPlayers";

export const modes = ["classic", "party", "mayhem"] as const;
export type BarMode = (typeof modes)[number];
const frequency: Record<BarMode, number> = {
  classic: 0.1,
  party: 0.4,
  mayhem: 0.85,
};

export const events = [
  "happyHour",
  "frozenGlass",
  "hotPotato",
  "halfMeasure",
  "houseSpecial",
  "oddJob",
  "lowBall",
  "angryBartender",
  "doubleDown",
  "leakyTap",
  "barrelRoll",
  "pickpocket",
  "kegExplosion",
  "refill",
  "backwardsBar",
] as const;
export type EventName = (typeof events)[number];
export type BarEvent =
  | {
      name: Exclude<EventName, "hotPotato" | "angryBartender" | "kegExplosion">;
      remaining: number;
    }
  | { name: "angryBartender"; remaining: number; sectors: number[] }
  | { name: "kegExplosion" }
  | { name: "hotPotato"; holder: number; fuse: number };

export const perfectMin = 170;
export const glassSize = 200;
export const capsToWin = 3;

type Hit = Pick<BoardDart, "score" | "label" | "isDouble" | "segment">;
interface Glass extends PartyPlayer {
  ml: number;
  caps: number;
}
export interface Pour {
  hit: Hit;
  event: EventName | null;
  added: number;
  stolen: number;
  stolenFrom?: number;
  total: number;
  burst?: { player: string; lost: number };
}

export interface LastOrdersGame {
  players: Glass[];
  mode: BarMode;
  current: number;
  round: number;
  darts: Pour[];
  event: BarEvent | null;
  seed: number;
  previous: LastOrdersGame | null;
  // Available until the next throw, including after an automatic takeout.
  previousTurn: LastOrdersGame | null;
}

// Keep the draw in the match snapshot. Undoing or correcting a dart must
// restore the exact same event, including the hidden fuse on a passing keg.
const range = 2 ** 32;
function draw(mode: BarMode, count: number, seed: number): BarEvent | null {
  const roll = seed / range / frequency[mode];
  if (roll >= 1) return null;
  const index = Math.floor(roll * events.length);
  const name = events[index];
  const fraction = roll * events.length - index;
  if (name === "hotPotato") {
    const combination = Math.floor(fraction * count * 5);
    return { name, holder: combination % count, fuse: 2 + Math.floor(combination / count) };
  }
  if (name === "angryBartender") {
    // Select three distinct beds from the same saved draw.
    const pool = Array.from({ length: 20 }, (_, i) => i + 1);
    let pick = Math.floor(fraction * 20 * 19 * 18);
    const sectors = [20, 19, 18].map((size) => {
      const [sector] = pool.splice(pick % size, 1);
      pick = Math.floor(pick / size);
      return sector;
    });
    return { name, sectors: sectors.sort((a, b) => a - b), remaining: 6 };
  }
  if (name === "kegExplosion") return { name };
  return { name, remaining: name === "happyHour" ? 3 : name === "frozenGlass" ? 2 : 1 };
}

function fill(glass: Glass, total: number) {
  if (total > glassSize) {
    glass.ml = 100;
  } else if (total >= perfectMin) {
    glass.caps++;
    glass.ml = glass.caps === capsToWin ? total : 0;
  } else {
    glass.ml = Math.max(0, total);
  }
}

// A keg explosion pours for everyone once, before the next dart is thrown.
function prepare(game: LastOrdersGame): LastOrdersGame {
  if (game.event || turnComplete(game)) return game;
  const event = draw(game.mode, game.players.length, game.seed);
  if (event?.name !== "kegExplosion") return { ...game, event };
  const players = game.players.map((player) => {
    const glass = { ...player };
    fill(glass, glass.ml + 20);
    return glass;
  });
  return { ...game, players, event };
}

export function startLastOrders(
  players: PartyPlayer[],
  mode: BarMode,
  seed = Math.floor(Math.random() * range),
): LastOrdersGame {
  if (players.length < 2 || players.length > 8)
    throw new RangeError("Last Orders requires 2–8 players");
  return prepare({
    players: players.map(({ id, name, color, botLevelId }) => ({
      id,
      name: name.trim(),
      color,
      botLevelId,
      ml: 0,
      caps: 0,
    })),
    mode,
    current: 0,
    round: 1,
    darts: [],
    event: null,
    seed,
    previous: null,
    previousTurn: null,
  });
}

export function winner(game: LastOrdersGame) {
  // Resolve simultaneous third caps from a free round in throwing order.
  for (let i = 0; i < game.players.length; i++) {
    const player = game.players[(game.current + i) % game.players.length];
    if (player.caps === capsToWin) return player;
  }
  return null;
}

export function turnComplete(game: LastOrdersGame) {
  const { darts } = game;
  return !!winner(game) || darts.length === 3 || darts[darts.length - 1]?.total >= perfectMin;
}

function measure(hit: Hit, event: BarEvent | null, ml: number) {
  const { score, isDouble } = hit;
  if (!score) return -20;
  if (event?.name === "angryBartender" && event.sectors.includes(hit.segment)) return -40;
  switch (event?.name) {
    case "happyHour":
      return score === 25 || score === 50 ? score : score * 2;
    case "frozenGlass":
      return isDouble ? score : 0;
    case "halfMeasure":
      return Math.ceil(score / 2);
    case "houseSpecial":
      return 30;
    case "oddJob":
      return score % 2 ? score * 3 : score;
    case "lowBall":
      return score <= 10 ? score + 50 : score;
    case "doubleDown":
      return isDouble ? score + 40 : score;
    case "leakyTap":
      return Math.max(0, score - 10);
    case "refill":
      return ml < 100 ? score * 2 : Math.ceil(score / 2);
    case "backwardsBar":
      return 61 - score;
    default:
      return score;
  }
}

function pour(game: LastOrdersGame, hit: Hit) {
  const { current, event } = game;
  const name = event?.name ?? null;
  const players = game.players.map((player) => ({ ...player }));
  const player = players[current];
  const others = players.filter((other) => other !== player);
  let burst: Pour["burst"];
  let stolen = 0;
  let stolenFrom: number | undefined;

  // Move only the contents of the glasses. Caps always stay with their owners.
  if (name === "barrelRoll" && hit.score) {
    players.forEach((glass, i) => {
      glass.ml = game.players[(i + players.length - 1) % players.length].ml;
    });
  }
  if (event?.name === "hotPotato" && event.fuse === 1) {
    const holder = players[event.holder];
    const lost = Math.min(40, holder.ml);
    holder.ml -= lost;
    burst = { player: holder.name, lost };
  }

  if (hit.score === 50 || (name === "pickpocket" && hit.score)) {
    const fullest = others.reduce((a, b) => (a.ml >= b.ml ? a : b));
    stolen = Math.min(20, fullest.ml);
    if (stolen) stolenFrom = players.indexOf(fullest);
    fullest.ml -= stolen;
  }

  const added = measure(hit, event, player.ml) + stolen;
  const total = Math.max(0, player.ml + added);
  fill(player, total);
  const dart: Pour = { hit, event: name, added, stolen, stolenFrom, total, burst };
  return { players, dart };
}

export function throwDart(game: LastOrdersGame, hit: Hit): LastOrdersGame {
  if (turnComplete(game)) return game;
  const { players, dart } = pour(game, hit);
  const { event, current } = game;
  const seed = (Math.imul(game.seed, 1664525) + 1013904223) >>> 0;
  let nextEvent: BarEvent | null = null;
  if (event?.name === "hotPotato" && event.fuse > 1) {
    nextEvent = { ...event, holder: (event.holder + 1) % players.length, fuse: event.fuse - 1 };
  } else if (event && "remaining" in event && event.remaining > 1) {
    nextEvent = { ...event, remaining: event.remaining - 1 };
  }
  return prepare({
    ...game,
    players,
    darts: [...game.darts, dart],
    event: players[current].caps === capsToWin ? null : nextEvent,
    seed,
    // A bot reply is undone together with the preceding human dart.
    previous: players[current].botLevelId ? game.previous : game,
    previousTurn: null,
  });
}

export function nextTurn(game: LastOrdersGame): LastOrdersGame {
  if (!game.darts.length || winner(game)) return game;
  const current = (game.current + 1) % game.players.length;
  return prepare({
    ...game,
    current,
    round: game.round + (current === 0 ? 1 : 0),
    darts: [],
    previousTurn: game.players[game.current].botLevelId ? null : game,
  });
}

export function beforeDart(game: LastOrdersGame, index: number) {
  if (!game.darts[index] || game.players[game.current].botLevelId) return game;
  let before = game;
  while (before.darts.length > index) before = before.previous;
  return before;
}

export function correctDart(game: LastOrdersGame, index: number, hit: Hit) {
  const before = beforeDart(game, index);
  if (before === game) return game;
  return game.darts
    .slice(index + 1)
    .reduce((state, dart) => throwDart(state, dart.hit), throwDart(before, hit));
}

export function chooseLastOrdersAim(game: LastOrdersGame): DartbotAim {
  // Judge the visible rules only. The bot doesn't know when the keg will blow.
  const visible = game.event?.name === "hotPotato" ? { ...game, event: null } : game;
  let best = -Infinity;
  let aim = DART_OPTIONS[0];
  for (const candidate of DART_OPTIONS) {
    const { dart } = pour(visible, {
      ...candidate,
      segment: candidate.value > 20 ? 25 : candidate.value,
    });
    const perfect = dart.total >= perfectMin && dart.total <= glassSize;
    // Prefer a wide single when several beds can finish the glass.
    const value = perfect
      ? 500 + (candidate.kind === "S" ? 50 : 0) - Math.abs(185 - dart.total)
      : dart.total > glassSize
        ? -100
        : dart.total + dart.stolen * 0.25;
    if (value > best) {
      best = value;
      aim = candidate;
    }
  }
  return { kind: aim.kind, value: aim.value };
}

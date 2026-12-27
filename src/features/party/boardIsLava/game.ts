import type { BoardDart } from "@/features/scoring/autodarts";
import { DARTBOARD_NUMBERS, scoreDartbotPoint } from "@/lib/trainingDartbot";
import type { X01Dart } from "@/lib/x01Match";
import type { PartyPlayer } from "../usePartyPlayers";

export const levels = { novice: 3, intermediate: 2, expert: 1 } as const;
export type Level = keyof typeof levels;
export const difficulties = Object.keys(levels) as Level[];
export const colours = [
  "#dc405a",
  "#3685de",
  "#14946c",
  "#aa56e2",
  "#db671c",
  "#198ca1",
  "#d34c9a",
  "#9d8123",
];

export function lavaOrder(recentStarts: number[] = [], random = Math.random) {
  // Two three-sector gaps overlap if their starts are at most two steps
  // apart. The last three openings rule out at most 15 of the 20 starts.
  const recent = recentStarts.slice(0, 3);
  const choices = DARTBOARD_NUMBERS.filter((_, i) =>
    [-2, -1, 0, 1, 2].every(
      (step) => !recent.includes(DARTBOARD_NUMBERS[(i + step + 20) % 20]),
    ),
  );
  const start = DARTBOARD_NUMBERS.indexOf(choices[Math.floor(random() * choices.length)]);
  const ring = DARTBOARD_NUMBERS.slice(start).concat(DARTBOARD_NUMBERS.slice(0, start));
  const opening = ring.splice(0, 3);
  for (let i = ring.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ring[i], ring[j]] = [ring[j], ring[i]];
  }

  // Both of the last two targets should earn the two-sided lava bonus.
  const last = ring.pop();
  const adjacent = neighbours(last, ring);
  const [other] = ring.splice(
    ring.findIndex((n) => !adjacent.includes(n)),
    1,
  );
  return [...opening, ...ring, other, last];
}

// The double ring has unit radius. X points right, Y down, 25 denotes both bulls.
export type Point = { x: number; y: number };
export interface Dart extends Point {
  sector: number;
  multiplier: 1 | 2 | 3;
}
export interface Hit extends Dart {
  points: number;
  near: number;
  bonus: number;
  hatTrick: boolean;
}
interface Player extends PartyPlayer {
  lives: number;
  score: number;
  thrown: number;
  bulls: number;
}
interface Visit {
  current: number;
  round: number;
  players: Player[];
  darts: Hit[];
}
export interface Game extends Visit {
  level: Level;
  order: number[];
  previous: Visit | null;
  complete: boolean;
}

export const currentPlayer = (visit: Visit) => visit.players[visit.current];
export const danger = (game: Game) => game.order.slice(0, game.round * 3);
export const visitOver = (game: Game) =>
  game.complete || game.darts.length === 3 || !currentPlayer(game).lives;

export function startGame(players: PartyPlayer[], level: Level, order = lavaOrder()): Game {
  if (!players.length || players.length > 8) throw new RangeError("Expected 1–8 players");
  return {
    level,
    order,
    current: 0,
    round: 1,
    darts: [],
    previous: null,
    complete: false,
    players: players.map((player, index) => ({
      ...player,
      name: player.name.trim(),
      color: colours[index],
      lives: levels[level],
      score: 0,
      thrown: 0,
      bulls: 0,
    })),
  };
}

export function dartLabel(dart: Dart, miss: string) {
  const { sector, multiplier } = dart;
  if (!sector) return miss;
  if (sector === 25) return String(25 * multiplier);
  return ["", "S", "D", "T"][multiplier] + sector;
}

export function target(sector: number, multiplier: Dart["multiplier"] = 1): Dart {
  const angle = (DARTBOARD_NUMBERS.indexOf(sector) * Math.PI) / 10;
  const r = !sector
    ? 1.15
    : sector === 25
      ? multiplier === 2
        ? 0
        : 11 / 170
      : (multiplier === 3 ? 103.4 : multiplier === 2 ? 166 : 133) / 170;
  return { sector, multiplier, x: Math.sin(angle) * r, y: -Math.cos(angle) * r };
}

export function pointDart({ x, y }: Point): Dart {
  const hit = scoreDartbotPoint(x * 170, y * 170);
  const sector = hit.segment ?? (hit.score ? 25 : 0);
  return { x, y, sector, multiplier: hit.isDouble ? 2 : hit.label.startsWith("T") ? 3 : 1 };
}

export function boardDart({ segment, multiplier, point }: BoardDart): Dart {
  const dart = target(segment ?? 0, multiplier);
  // Board Manager's bed is authoritative, even close to a wire.
  if (!point) return dart;
  const measured = pointDart({ x: (point.x - 100) / 83, y: (point.y - 100) / 83 });
  return measured.sector === dart.sector && measured.multiplier === multiplier
    ? measured
    : dart;
}

export function padDart({ kind, score }: X01Dart): Dart {
  const multiplier = kind === "T" ? 3 : kind === "D" || kind === "DB" ? 2 : 1;
  return target(score / multiplier, multiplier);
}

export function neighbours(sector: number, lava: number[]) {
  if (sector === 25) return lava;
  const i = DARTBOARD_NUMBERS.indexOf(sector);
  return [DARTBOARD_NUMBERS[(i + 19) % 20], DARTBOARD_NUMBERS[(i + 1) % 20]].filter((number) =>
    lava.includes(number),
  );
}

export function scoreDart(dart: Dart, lava: number[], darts: Hit[]): Hit {
  const { sector, multiplier } = dart;
  if (!sector || lava.includes(sector))
    return { ...dart, points: 0, near: 0, bonus: 0, hatTrick: false };
  const near = neighbours(sector, lava).length;
  const bonus = sector === 25 || multiplier === 3 ? 10 : multiplier === 2 ? 5 : 0;
  const hatTrick = darts.length === 2 && darts.every((d) => d.sector === sector);
  const points = 5 + near * 5 + bonus + (hatTrick ? 5 : 0);
  return { ...dart, near, bonus, hatTrick, points };
}

function update(player: Player, hit: Hit, direction: 1 | -1): Player {
  return {
    ...player,
    lives: player.lives - (hit.points ? 0 : direction),
    score: player.score + direction * hit.points,
    thrown: player.thrown + direction,
    bulls: player.bulls + (hit.sector === 25 ? direction : 0),
  };
}

export function throwDart(game: Game, dart: Dart): Game {
  if (visitOver(game)) return game;
  const hit = scoreDart(dart, danger(game), game.darts);
  const players = game.players.slice();
  players[game.current] = update(currentPlayer(game), hit, 1);
  return { ...game, players, darts: [...game.darts, hit], previous: null };
}

export function takeout(game: Game): Game {
  if (game.complete || !game.darts.length) return game;
  const { current, round, players, darts } = game;
  const previous = currentPlayer(game).botLevelId ? null : { current, round, players, darts };
  const cleared = { ...game, darts: [], previous };
  const remaining = players.filter((p) => p.lives);
  // A lone player can still catch up to an eliminated leader. End a
  // multiplayer game as soon as nobody can change the winner.
  if (
    !remaining.length ||
    (players.length > 1 &&
      remaining.length === 1 &&
      players.every((p) => p.lives || p.score < remaining[0].score))
  )
    return { ...cleared, complete: true };
  const next = players.findIndex((p, i) => i > current && p.lives > 0);
  return next < 0
    ? { ...cleared, current: players.indexOf(remaining[0]), round: round + 1 }
    : { ...cleared, current: next };
}

export function editableTurn(game: Game) {
  if (game.darts.length) return currentPlayer(game).botLevelId ? null : game;
  return game.previous;
}

function rewind(game: Game, turn: Visit, index: number): Game {
  const players = turn.players.slice();
  for (const hit of turn.darts.slice(index))
    players[turn.current] = update(players[turn.current], hit, -1);
  return {
    ...game,
    ...turn,
    players,
    darts: turn.darts.slice(0, index),
    complete: false,
    previous: null,
  };
}

export function undo(game: Game) {
  const turn = editableTurn(game);
  return turn ? rewind(game, turn, turn.darts.length - 1) : game;
}

// A changed hit can invalidate a bonus or end the visit before dart three.
export function correct(game: Game, index: number, dart: Dart) {
  const turn = editableTurn(game);
  if (!turn?.darts[index]) return game;
  let next = throwDart(rewind(game, turn, index), dart);
  for (const later of turn.darts.slice(index + 1)) next = throwDart(next, later);
  return turn === game ? next : takeout(next);
}

export function standings(game: Game) {
  const sorted = [...game.players].sort((a, b) => b.score - a.score);
  return sorted.map((player) => ({
    player,
    rank: sorted.findIndex((other) => player.score === other.score) + 1,
  }));
}

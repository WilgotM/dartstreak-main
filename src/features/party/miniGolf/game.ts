import type { PartyPlayer } from "../usePartyPlayers";
import type { Course, Difficulty, Length, Point } from "./courses";
import { buildRound, type Stage } from "./worlds";
import { botStroke, defaultAim } from "./aim";
import { direction, simulate, type Flight, type Stroke } from "./physics";

export const strokeLimit = (hole: Hole) =>
  hole.world === "jurassic" || hole.world === "toybox" || hole.world === "carnival"
    ? 12
    : 9;
export const visitLimit = 3;
export const colours = [
  "#ff715b",
  "#44bfff",
  "#facd38",
  "#d184ff",
  "#34dcad",
  "#ff8ac5",
  "#a6eb53",
  "#ff9949",
];

export type RoundOptions = {
  length: Length;
  difficulty: Difficulty;
  tour?: readonly Stage[];
};
// Both games share darts, visits, corrections and standings. Only the
// course, the lie and the simulation that advances it depend on the field.
export type Hole = Pick<Course, "name" | "path" | "cup"> & {
  world: Course["world"] | "pirate" | "jurassic" | "toybox" | "carnival";
  table?: Course["table"] | "kraken" | "extinction" | "arcade" | "circus";
};
export type Lie<H extends Hole> = H["path"][number];
export interface Solver<H extends Hole> {
  warm(hole: H): void;
  solve(
    hole: H,
    start: Lie<H>,
    stroke: Stroke,
    complete: (flight?: Flight<Lie<H>>) => void,
  ): (() => void) | void;
  dispose(): void;
}
interface GolfEngine<H extends Hole> {
  createSolver?: () => Solver<H> | null;
  simulate(hole: H, position: Lie<H>, shot: Stroke, record?: boolean): Flight<Lie<H>>;
  bearing(hole: H, position: Lie<H>): number;
  defaultAim(hole: H, position: Lie<H>): Stroke;
  botStroke(hole: H, position: Lie<H>, level: number): Stroke;
  speed: number;
}
export interface Golfer<P extends Point = Point> extends PartyPlayer {
  scores: number[];
  pos: P;
  sunk: boolean;
}
export interface Game<H extends Hole = Course> {
  courses: H[];
  engine: GolfEngine<H>;
  players: Golfer<Lie<H>>[];
  hole: number;
  current: number;
  darts: Stroke[];
  complete: boolean;
  previous: Game<H> | null;
  previousTurn: Game<H> | null;
}

export const courseOf = <H extends Hole>(game: Game<H>) => game.courses[game.hole];
export const playerOf = <H extends Hole>(game: Game<H>) => game.players[game.current];
export const total = (p: Golfer) => p.scores.reduce((a, b) => a + b, 0);
export const finishedHole = <H extends Hole>(p: Golfer, game: Game<H>) =>
  p.sunk || p.scores[game.hole] >= strokeLimit(courseOf(game));
export const visitOver = <H extends Hole>(game: Game<H>) =>
  game.complete || game.darts.length >= visitLimit || finishedHole(playerOf(game), game);

export function startGolf(
  players: PartyPlayer[],
  { length, difficulty, tour }: RoundOptions,
): Game {
  return createRound(players, buildRound(length, difficulty, tour), {
    simulate,
    defaultAim,
    botStroke,
    bearing: (hole, p) => direction(p, hole.cup),
    speed: 1.12,
  });
}

export function createRound<H extends Hole>(
  players: PartyPlayer[],
  courses: H[],
  engine: GolfEngine<H>,
): Game<H> {
  if (!players.length || players.length > 8)
    throw new RangeError("Mini Golf requires 1–8 players");

  return {
    courses,
    engine,
    hole: 0,
    current: 0,
    darts: [],
    complete: false,
    previous: null,
    previousTurn: null,
    players: players.map((p, i) => ({
      ...p,
      name: p.name.trim(),
      color: colours[i],
      scores: Array(courses.length).fill(0),
      sunk: false,
      pos: courses[0].path[0],
    })),
  };
}

// Only retain outcomes in the undo history, never animation frames.
export function playStroke<H extends Hole>(
  game: Game<H>,
  stroke: Stroke,
  flight?: Flight<Lie<H>>,
): Game<H> {
  if (visitOver(game)) return game;
  const player = playerOf(game);
  const { end, sunk } =
    flight ?? game.engine.simulate(courseOf(game), player.pos, stroke, false);
  const scores = player.scores.slice();
  scores[game.hole]++;
  const players = game.players.slice();
  players[game.current] = { ...player, pos: end, sunk, scores };
  return {
    ...game,
    players,
    darts: [...game.darts, stroke],
    previous: player.botLevelId ? game.previous : game,
    previousTurn: null,
  };
}

// A physical takeout also ends an incomplete visit. Golfers who have
// already sunk the ball wait for everyone else before the next tee.
export function takeout<H extends Hole>(game: Game<H>): Game<H> {
  if (game.complete || !game.darts.length) return game;
  const reset = {
    ...game,
    darts: [],
    previousTurn: playerOf(game).botLevelId ? null : game,
  };
  for (let i = 1; i <= game.players.length; i++) {
    const current = (game.current + i) % game.players.length;
    if (!finishedHole(game.players[current], game)) return { ...reset, current };
  }
  const hole = game.hole + 1;
  if (hole === game.courses.length) return { ...reset, complete: true };
  const pos = game.courses[hole].path[0];
  return {
    ...reset,
    hole,
    current: 0,
    players: game.players.map((p) => ({ ...p, pos, sunk: false })),
  };
}

export function correctableTurn<H extends Hole>(game: Game<H>) {
  if (!playerOf(game).botLevelId && game.darts.length) return game;
  return game.previousTurn;
}

export function beforeStroke<H extends Hole>(turn: Game<H>, index: number) {
  if (!turn?.darts[index] || playerOf(turn).botLevelId) return turn;
  let before = turn;
  while (before.darts.length > index) before = before.previous;
  return before;
}

// Re-run the remaining shots with their original directions and radii,
// from the corrected lie. An early hole-out annuls any extra darts.
export function correctStroke<H extends Hole>(game: Game<H>, index: number, shot: Stroke) {
  const turn = correctableTurn(game);
  if (!turn?.darts[index]) return game;
  let next = playStroke(beforeStroke(turn, index), shot);
  for (const other of turn.darts.slice(index + 1)) next = playStroke(next, other);
  return turn === game ? next : takeout(next);
}

export function standings<H extends Hole>(game: Game<H>) {
  const ordered = [...game.players].sort((a, b) => total(a) - total(b));
  return ordered.map((player) => ({
    player,
    strokes: total(player),
    rank: ordered.findIndex((p) => total(p) === total(player)) + 1,
  }));
}

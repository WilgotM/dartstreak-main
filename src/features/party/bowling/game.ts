import type { PartyPlayer } from "../usePartyPlayers";
import { count, fullRack, type Lane, type Shot } from "./lane";
import { simulate } from "./physics";

export const colours = [
  "#4ae3d8",
  "#ff9b72",
  "#ffe192",
  "#b69dfc",
  "#a2e77a",
  "#78bcff",
  "#ff84a9",
  "#f7bd4c",
];

export interface Roll {
  shot: Shot;
  before: number;
  after: number;
  fallen: number;
  mark: string;
}

export type Frame = Roll[];
export interface Bowler extends PartyPlayer {
  frames: Frame[];
}
interface Seat {
  current: number;
  frame: number;
}
export interface Game extends Seat {
  players: Bowler[];
  lanes: Lane[];
  previous: Seat | null;
  complete: boolean;
}

export const playerOf = (game: Game) => game.players[game.current];
export const laneOf = (game: Game) => game.lanes[game.frame];
export const frameOf = (game: Game) => playerOf(game).frames[game.frame];
export const finalFrame = (game: Game) => game.frame === game.lanes.length - 1;
export const rackOf = (frame: Frame) => frame[frame.length - 1]?.after || fullRack;

export function startGame(players: PartyPlayer[], lanes: Lane[]): Game {
  if (players.length < 1 || players.length > 8) throw new RangeError("Expected 1–8 bowlers");
  return {
    players: players.map((player, index) => ({
      ...player,
      name: player.name.trim(),
      color: colours[index],
      frames: lanes.map(() => []),
    })),
    lanes,
    current: 0,
    frame: 0,
    previous: null,
    complete: false,
  };
}

export function frameDone(frame: Frame, final: boolean) {
  if (!frame.length) return false;
  const strike = frame[0].mark === "X";
  if (!final) return strike || frame.length >= 2;
  if (frame.length < 2) return false;
  return frame.length >= 3 || (!strike && frame[1].mark !== "/");
}

export const visitOver = (game: Game) =>
  game.complete || frameDone(frameOf(game), finalFrame(game));

export function makeRoll(frame: Frame, shot: Shot, after: number): Roll {
  const before = rackOf(frame);
  const fallen = count(before) - count(after);
  // A full rack after a gutter is still the second ball. Clearing it earns
  // a spare, including the third ball of a final X – /.
  const fresh = !frame.length || !frame[frame.length - 1].after;
  const mark = !after ? (fresh ? "X" : "/") : fallen ? String(fallen) : "–";
  return { before, after, fallen, shot, mark };
}

function withFrame(game: Game, frame: Frame): Game {
  const players = game.players.slice();
  const player = playerOf(game);
  const frames = player.frames.slice();
  frames[game.frame] = frame;
  players[game.current] = { ...player, frames };
  return { ...game, previous: null, complete: false, players };
}

export function bowl(game: Game, roll: Roll): Game {
  if (visitOver(game)) return game;
  return withFrame(game, [...frameOf(game), roll]);
}

// Removing a single dart early simply clears the board. A player always
// keeps the right to a spare or to their bonus balls in the last frame.
export function takeout(game: Game): Game {
  if (game.complete || !visitOver(game)) return game;
  const previous = playerOf(game).botLevelId
    ? null
    : { current: game.current, frame: game.frame };
  const current = (game.current + 1) % game.players.length;
  if (!current && finalFrame(game)) return { ...game, previous, complete: true };
  return { ...game, previous, current, frame: game.frame + (current ? 0 : 1) };
}

export function editableSeat(game: Game): Seat | null {
  if (game.previous) return game.previous;
  if (!frameOf(game).length || playerOf(game).botLevelId) return null;
  return { current: game.current, frame: game.frame };
}

export function edit(game: Game, index: number, shot?: Shot): Game {
  const seat = editableSeat(game);
  if (!seat) return game;
  const rolls = game.players[seat.current].frames[seat.frame];
  if (!rolls[index]) return game;
  let next = withFrame({ ...game, ...seat }, rolls.slice(0, index));
  if (!shot) return next;
  for (const input of [shot, ...rolls.slice(index + 1).map((roll) => roll.shot)]) {
    if (visitOver(next)) break;
    const frame = frameOf(next);
    const { after } = simulate(laneOf(next), input, rackOf(frame), false);
    next = bowl(next, makeRoll(frame, input, after));
  }
  return game.previous ? takeout(next) : next;
}

export function undo(game: Game) {
  const seat = editableSeat(game);
  return seat ? edit(game, game.players[seat.current].frames[seat.frame].length - 1) : game;
}

// Include earned bonuses in the live score. Leave a frame's total blank on
// the scorecard until the next one or two deliveries settle its final value.
export function scorecard(frames: Frame[]) {
  const all = frames.flat();
  let total = 0,
    cursor = 0,
    strikes = 0,
    spares = 0;
  const totals = frames.map((frame, i) => {
    const final = i === frames.length - 1;
    const extra = final ? 0 : frame[0]?.mark === "X" ? 2 : frame[1]?.mark === "/" ? 1 : 0;
    for (const roll of frame) {
      total += roll.fallen;
      if (roll.mark === "X") strikes++;
      if (roll.mark === "/") spares++;
    }
    cursor += frame.length;
    for (let j = 0; j < extra; j++) total += all[cursor + j]?.fallen ?? 0;
    return frameDone(frame, final) && cursor + extra <= all.length ? total : null;
  });
  return { total, totals, strikes, spares };
}

export function standings(game: Game) {
  const sorted = game.players
    .map((player, index) => ({ player, index, ...scorecard(player.frames) }))
    .sort((a, b) => b.total - a.total);
  return sorted.map((p) => ({
    ...p,
    rank: sorted.findIndex((other) => p.total === other.total) + 1,
  }));
}

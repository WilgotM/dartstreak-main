import { getDartbotLevel } from "@/lib/trainingDartbot";
import type { PartyPlayer } from "../usePartyPlayers";
import { shotAt, type Shot } from "../dartPosition";
import { distance, radius, reach, rings, slide, type Stone } from "./physics";
import { colours } from "./view";

export const lengths = [1, 3, 5] as const;
export type Length = typeof lengths[number];
export const modes = ["party", "classic"] as const;
export type Mode = typeof modes[number];
export interface Game {
  players: PartyPlayer[];
  length: Length;
  mode: Mode;
  history: number[][];
  end: number;
  visit: number;
  count: number;
  stones: Stone[];
  complete: boolean;
}

export function startGame(players: PartyPlayer[], length: Length, mode: Mode): Game {
  if (players.length < 1 || players.length > colours.length) throw new RangeError("Expected 1–8 players");
  return {
    players: players.map((player, index) => ({ ...player, name: player.name.trim(), color: colours[index] })),
    length, mode, history: [], end: 0, visit: 0, count: 0, stones: [], complete: false,
  };
}

// Each visit uses three darts together. Rotate first throw and last stone each end.
export const current = (game: Game) => (game.end + game.visit) % game.players.length;
export const playerOf = (game: Game) => game.players[current(game)];
export const ringPoints = (s: Stone) => [5, 3, 2, 1][rings.findIndex((r) => distance(s) <= r)] ?? 0;

export function scoreEnd(mode: Mode, players: number, stones: Stone[]) {
  const scores = Array<number>(players).fill(0);
  if (mode === "party") {
    for (const s of stones) scores[s.player] += ringPoints(s);
  } else {
    // In classic curling a biter counts. No point for equally close opponents.
    const ordered = stones.filter((s) => distance(s) <= rings[3] + radius)
      .sort((a, b) => distance(a) - distance(b));
    const winner = ordered[0]?.player;
    const opponent = ordered.find((s) => s.player !== winner);
    for (const s of ordered) {
      if (opponent && distance(s) + 1e-6 >= distance(opponent)) break;
      scores[winner]++;
    }
  }
  return scores;
}

export const liveScores = (g: Game) => scoreEnd(g.mode, g.players.length, g.stones);

export function standings(game: Game) {
  const live = liveScores(game);
  const rows = game.players.map((player, i) => {
    const total = game.history.reduce((sum, end) => sum + end[i], 0);
    return { player, index: i, live: live[i], total: total + (game.complete ? 0 : live[i]) };
  }).sort((a, b) => b.total - a.total);
  return rows.map((row) => ({ ...row, rank: rows.findIndex((r) => r.total === row.total) + 1 }));
}

export function takeout(game: Game): Game {
  if (game.complete || game.count < 3) return game;
  if (game.visit + 1 < game.players.length)
    return { ...game, visit: game.visit + 1, count: 0 };
  const history = [...game.history, liveScores(game)];
  if (game.end + 1 === game.length) return { ...game, history, complete: true };
  return { ...game, history, end: game.end + 1, visit: 0, count: 0, stones: [] };
}

export function botShot(game: Game, random = Math.random) {
  const me = current(game), level = playerOf(game).botLevelId;
  const closest = game.stones.filter((s) => s.player !== me)
    .sort((a, b) => distance(a) - distance(b))[0];
  const options = [shotAt(0, 0), shotAt(-0.177, -0.02), shotAt(0.177, -0.02),
    shotAt(-0.087, 0.177), shotAt(0.087, 0.177)];
  if (closest && distance(closest) < rings[3]) {
    const x = closest.x / reach;
    options.push(shotAt(x, -0.79), shotAt(x - 0.096, -0.66), shotAt(x + 0.096, -0.66));
  }
  let best = options[0], value = -Infinity;
  for (const option of options) {
    const { stones, delivered } = slide(game.stones, me, option);
    const scores = scoreEnd(game.mode, game.players.length, stones);
    const merit = scores[me] * 2 - scores.reduce((sum, score) => sum + score, 0)
      - (delivered ? distance(delivered) * 0.08 : 0.3);
    if (merit > value) {
      best = option;
      value = merit;
    }
  }
  const spread = getDartbotLevel(level).spreadMm / 170;
  const r = spread * Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, 1 - random())));
  const theta = random() * Math.PI * 2;
  return shotAt(best.x + Math.cos(theta) * r, best.y + Math.sin(theta) * r);
}

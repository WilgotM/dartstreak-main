export type Hit = { score: number; segment: number | null; label: string };
export type Move = {
  player: number;
  before: number;
  height: number;
  label: string;
};
export type Game = {
  targets: number[];
  heights: number[];
  moves: Move[];
  visit: number;
  darts: number;
  finished: boolean;
};
export function start(count: number, rounds: number): Game {
  const pool = Array.from({ length: 20 }, (_, i) => i + 1);
  const targets = Array.from(
    { length: rounds },
    () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0],
  );
  return {
    targets,
    heights: Array(count).fill(0),
    moves: [],
    visit: 0,
    darts: 0,
    finished: false,
  };
}
export function floors({ score, segment }: Hit, target: number) {
  if (!score) return -1;
  if (score === 25 || score === 50) return score === 25 ? 4 : 5;
  return score / segment + (segment === target ? 2 : 0);
}
export function advance(g: Game): Game {
  if (g.finished || !g.darts) return g;
  const visit = g.visit + 1;
  return visit === g.targets.length * g.heights.length
    ? { ...g, finished: true }
    : { ...g, visit, darts: 0 };
}
export function place(g: Game, hit: Hit): Game {
  if (g.finished || g.darts === 3) return g;
  const player = g.visit % g.heights.length,
    before = g.heights[player];
  const height = Math.max(
    0,
    before + floors(hit, g.targets[Math.floor(g.visit / g.heights.length)]),
  );
  const heights = g.heights.slice();
  heights[player] = height;
  return {
    ...g,
    heights,
    darts: g.darts + 1,
    moves: [...g.moves, { player, before, height, label: hit.label }],
  };
}

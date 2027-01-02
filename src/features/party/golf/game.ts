import type { BoardDart } from "@/features/scoring/autodarts";

export type Stroke = 1 | 2 | 3 | 4 | 7;
export const beds = [1, 2, 3, 4, 7] as const;
export function stroke(
  hole: number,
  dart: Pick<BoardDart, "segment" | "multiplier">,
  distance?: number,
): Stroke {
  if (dart.segment !== hole) return 7;
  if (dart.multiplier === 3) return 1;
  if (dart.multiplier === 2) return 2;
  return distance !== undefined && distance < 99.4 ? 3 : 4;
}
export function best(darts: Stroke[]) {
  return darts.length === 3 && darts.every((d) => d === 4)
    ? 3
    : (Math.min(...darts) as Stroke);
}
export interface Round {
  hole: number;
  end: number;
  order: number[];
  turn: number;
  cards: Stroke[][];
  winner?: number;
  playoff?: boolean;
}
export function start(count: number, first = 1, end = 18): Round {
  return {
    hole: first,
    end,
    turn: 0,
    order: Array.from({ length: count }, (_, i) => i),
    cards: Array.from({ length: count }, () => []),
  };
}
export function total(card: Stroke[]) {
  return card.reduce<number>((sum, n) => sum + n, 0);
}
export function finishTurn(round: Round, darts: Stroke[]): Round {
  if (darts.length !== 3 || round.playoff || round.winner !== undefined)
    return round;
  const { hole, order, turn, end } = round;
  const cards = round.cards.map((card, i) =>
    i === order[turn] ? [...card, best(darts)] : card,
  );
  if (turn + 1 < order.length) return { ...round, cards, turn: turn + 1 };
  const next = { ...round, cards, turn: 0 };
  if (hole < end) return { ...next, hole: hole + 1 };
  const low = Math.min(...order.map((i) => total(cards[i])));
  const leaders = order.filter((i) => total(cards[i]) === low);
  if (leaders.length === 1) return { ...next, winner: leaders[0] };
  return hole === 20
    ? { ...next, order: leaders, playoff: true }
    : { ...next, order: leaders, hole: hole === end ? 19 : 20 };
}

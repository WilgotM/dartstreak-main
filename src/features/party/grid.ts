export type Player = "A" | "B";
export type Difficulty =
  | "pro_checkouts"
  | "pro_trebles"
  | "expert_checkouts"
  | "beginner_numbers"
  | "easy_scores"
  | "intermediate_doubles"
  | "advanced_scores";

export interface BoardCell {
  id: number;
  target: number;
  owner: Player | null;
}

export interface ThrowInputEntry {
  score: number;
  label: string;
  isDouble: boolean;
}

export interface RoundResult {
  winner: Player | null;
  isDraw: boolean;
  winningLine: number[];
}

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const difficultyOrder: Difficulty[] = [
  "pro_checkouts",
  "pro_trebles",
  "expert_checkouts",
  "advanced_scores",
  "intermediate_doubles",
  "easy_scores",
  "beginner_numbers",
];

const difficultyPools: Record<Difficulty, number[]> = {
  pro_checkouts: Array.from({ length: 40 }, (_, index) => index + 81),
  pro_trebles: Array.from({ length: 20 }, (_, index) => (index + 1) * 3),
  expert_checkouts: Array.from({ length: 40 }, (_, index) => index + 41),
  beginner_numbers: Array.from({ length: 20 }, (_, index) => index + 1),
  easy_scores: Array.from({ length: 40 }, (_, index) => index + 21),
  intermediate_doubles: [
    ...Array.from({ length: 20 }, (_, index) => (index + 1) * 2),
    50,
  ],
  advanced_scores: Array.from({ length: 60 }, (_, index) => index + 61),
};

const randomUniqueFromPool = (pool: number[], count: number): number[] => {
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
};

export const buildBoard = (difficulty: Difficulty): BoardCell[] => {
  const targets = randomUniqueFromPool(difficultyPools[difficulty], 9);
  return targets.map((target, id) => ({ id, target, owner: null }));
};

export const isCheckoutDifficulty = (difficulty: Difficulty): boolean =>
  difficulty === "pro_checkouts" || difficulty === "expert_checkouts";

export const findTurnClaims = (
  board: BoardCell[],
  turnThrows: ThrowInputEntry[],
  finishOnDouble: boolean,
): number[] => {
  const claims: number[] = [];
  let runningTotal = 0;

  turnThrows.forEach((throwEntry) => {
    runningTotal += throwEntry.score;
    const hit = board.find(
      (cell) =>
        cell.owner === null &&
        cell.target === runningTotal &&
        !claims.includes(cell.id),
    );
    const validHit = Boolean(hit) && (!finishOnDouble || throwEntry.isDouble);
    if (validHit) claims.push(hit!.id);
  });

  return claims;
};

export const evaluateBoard = (board: BoardCell[]): RoundResult | null => {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    const firstOwner = board[a].owner;
    if (
      firstOwner &&
      firstOwner === board[b].owner &&
      firstOwner === board[c].owner
    ) {
      return { winner: firstOwner, isDraw: false, winningLine: line };
    }
  }

  const isDraw = board.every((cell) => cell.owner !== null);
  if (isDraw) {
    return { winner: null, isDraw: true, winningLine: [] };
  }

  return null;
};

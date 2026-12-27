import type { BoardDart } from "@/features/scoring/useBoard";
import { DARTBOARD_NUMBERS, type DartbotThrow } from "@/lib/trainingDartbot";
import type { PartyPlayer } from "@/features/party/usePartyPlayers";

export const livesOptions = [1, 3, 5] as const;
export type Lives = (typeof livesOptions)[number];
export type ZoneMode = "expanding" | "random";
export type DangerDart = 1 | 2 | 3 | null;

interface RedPlayer extends PartyPlayer {
  lives: number;
  outIn: number | null;
}

interface Round {
  round: number;
  danger: number[];
  entries: { playerId: string; hit: DangerDart; darts?: DartbotThrow[] }[];
}

export interface RedZoneGame extends Round {
  mode: ZoneMode;
  startingLives: Lives;
  players: RedPlayer[];
  history: Round[];
  winners: string[] | null;
  boardDarts: BoardDart[];
  botTurn: { darts: DartbotThrow[]; form: number } | null;
}

const sectorCount = DARTBOARD_NUMBERS.length;
const numberAt = (offset: number) =>
  DARTBOARD_NUMBERS[(sectorCount + offset) % sectorCount];

export function nextExpansion(round: number) {
  if (round > sectorCount / 2) return [];
  return [...new Set([numberAt(-round), numberAt(round)])];
}

function expand(game: RedZoneGame, random: () => number) {
  const available = DARTBOARD_NUMBERS.filter(
    (number) => !game.danger.includes(number),
  );
  if (!available.length) return game.danger;
  const added =
    game.mode === "expanding"
      ? nextExpansion(game.round)
      : [available[Math.floor(random() * available.length)]];
  return DARTBOARD_NUMBERS.filter(
    (number) => game.danger.includes(number) || added.includes(number),
  );
}

export function startRedZone(
  players: PartyPlayer[],
  mode: ZoneMode,
  lives: Lives,
  random = Math.random,
): RedZoneGame {
  // A uniform bearing relative to 20, from half a turn left to half a turn right.
  const offset =
    mode === "random" ? Math.round((random() - 0.5) * sectorCount) : 0;
  return {
    mode,
    startingLives: lives,
    players: players.map((player) => ({
      ...player,
      name: player.name.trim(),
      lives,
      outIn: null,
    })),
    round: 1,
    danger: [numberAt(offset)],
    entries: [],
    history: [],
    winners: null,
    boardDarts: [],
    botTurn: null,
  };
}

export function nextPlayer(game: RedZoneGame) {
  return game.players.find(
    (player) =>
      player.lives > 0 &&
      !game.entries.some((entry) => entry.playerId === player.id),
  );
}

export function recordVisit(
  game: RedZoneGame,
  hit: DangerDart,
  random = Math.random,
): RedZoneGame {
  const current = nextPlayer(game);
  if (!current || game.winners) return game;

  const players = game.players.map((player) => {
    if (player !== current || hit === null) return player;
    const lives = player.lives - 1;
    return lives > 0
      ? { ...player, lives }
      : { ...player, lives: 0, outIn: game.round };
  });
  const entries = [
    ...game.entries,
    { playerId: current.id, hit, darts: game.botTurn?.darts },
  ];
  const updated = { ...game, players, entries, boardDarts: [], botTurn: null };
  // Everyone who started this round gets a turn, even if only one is left.
  if (nextPlayer(updated)) return updated;

  const alive = players.filter((player) => player.lives > 0);
  if (alive.length === 1) return { ...updated, winners: [alive[0].id] };
  if (!alive.length) {
    const latest = Math.max(...entries.map((entry) => entry.hit));
    return {
      ...updated,
      winners: entries
        .filter((entry) => entry.hit === latest)
        .map((entry) => entry.playerId),
    };
  }

  return {
    ...updated,
    round: game.round + 1,
    danger: expand(game, random),
    entries: [],
    history: [
      { round: game.round, danger: game.danger, entries },
      ...game.history,
    ],
  };
}

export function undoVisit(game: RedZoneGame): RedZoneGame {
  // Unwind any bot reply with the last human entry, including a round change.
  let previous = game;
  while (previous.entries.length || previous.history.length) {
    if (!previous.entries.length) {
      previous = {
        ...previous,
        ...previous.history[0],
        history: previous.history.slice(1),
      };
    }
    const last = previous.entries[previous.entries.length - 1];
    const changed = previous.players.find(
      (player) => player.id === last.playerId,
    );
    const players = previous.players.map((player) => {
      if (player !== changed || last.hit === null) return player;
      return { ...player, lives: player.lives + 1, outIn: null };
    });
    previous = {
      ...previous,
      players,
      entries: previous.entries.slice(0, -1),
      winners: null,
      boardDarts: [],
      botTurn: null,
    };
    if (!changed.botLevelId) return previous;
  }
  return game;
}

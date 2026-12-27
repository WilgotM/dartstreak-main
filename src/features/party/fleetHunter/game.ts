import type { PartyPlayer } from "../usePartyPlayers";
import {
  afloat,
  colours,
  deploy,
  distance,
  target,
  type Dart,
  type Options,
  type Ship,
} from "./fleet";

export interface Captain extends PartyPlayer {
  points: number;
  ships: number;
  throws: number;
  eliminatedAt: number | null;
}
export interface Strike extends Dart {
  id: number;
  ship?: Ship;
  friendly: boolean;
  nearby: boolean;
  eliminated: boolean;
}
export interface Battle {
  players: Captain[];
  ships: Ship[];
  options: Options;
  current: number;
  round: number;
  visit: number;
  count: number;
  darts: Strike[];
  previous: Battle | null;
  lastVisit: Battle | null;
}
export const perTurn = 3;
export const active = (game: Battle) => game.players[game.current];
export const solo = (game: Battle) => game.players.length === 1;
export const lastShot = (game: Battle) => game.darts.at(-1);
export function winner(game: Battle) {
  if (solo(game)) return active(game).ships === 0 ? active(game) : undefined;
  const remaining = game.players.filter((p) => p.ships > 0);
  return remaining.length === 1 ? remaining[0] : undefined;
}
export const turnOver = (game: Battle) =>
  game.darts.length >= perTurn || !active(game).ships || !!winner(game);
export function standings(game: Battle) {
  return [...game.players].sort(
    (a, b) =>
      (b.eliminatedAt ?? Infinity) - (a.eliminatedAt ?? Infinity) ||
      b.ships - a.ships ||
      b.points - a.points,
  );
}
export function startBattle(players: PartyPlayer[], options: Options, seed: number): Battle {
  if (!players.length || players.length > colours.length)
    throw new RangeError("Fleet Hunter supports 1–8 players");
  return {
    options,
    ships: deploy(players.length, options.size, seed),
    players: players.map((p, i) => ({
      ...p,
      name: p.name.trim(),
      color: colours[i],
      points: 0,
      ships: options.size,
      throws: 0,
      eliminatedAt: null,
    })),
    current: 0,
    round: 1,
    visit: 1,
    count: 0,
    darts: [],
    previous: null,
    lastVisit: null,
  };
}

export function fire(game: Battle, dart: Dart): Battle {
  if (turnOver(game)) return game;
  const { current, options } = game;
  const hit = dart.point && target(game.ships, options.level, dart.point);
  const ship = hit ? { ...hit, damage: hit.damage + 1 } : undefined;
  const sunk = ship && !afloat(ship);
  const ships = ship ? game.ships.map((s) => (s.id === ship.id ? ship : s)) : game.ships;
  const id = game.count + 1;
  const players = game.players.map((p, i) => {
    const shooter = i === current,
      losesShip = sunk && i === ship.owner;
    if (!shooter && !losesShip) return p;
    return {
      ...p,
      throws: p.throws + Number(shooter),
      points: p.points + Number(shooter && !!hit),
      ships: p.ships - Number(!!losesShip),
      eliminatedAt: losesShip && p.ships === 1 ? id : p.eliminatedAt,
    };
  });
  const strike: Strike = {
    ...dart,
    id,
    ship,
    friendly: !!ship && !solo(game) && ship.owner === current,
    eliminated: !!sunk && players[ship.owner].ships === 0,
    nearby:
      !!dart.point && !hit && ships.some((s) => afloat(s) && distance(dart.point, s) <= 36),
  };
  return {
    ...game,
    players,
    ships,
    count: id,
    darts: [...game.darts, strike],
    previous: active(game).botLevelId ? game.previous : game,
    lastVisit: null,
  };
}

// Removal can end a visit early. Skip eliminated captains, even if they
// sank their own last ship on the first dart.
export function takeout(game: Battle): Battle {
  if (!game.darts.length || winner(game)) return game;
  let current = game.current;
  do {
    current = (current + 1) % game.players.length;
  } while (!game.players[current].ships);
  return {
    ...game,
    current,
    darts: [],
    visit: game.visit + 1,
    round: game.round + Number(current <= game.current),
    lastVisit: active(game).botLevelId ? null : game,
  };
}

export function editableVisit(game: Battle) {
  return game.darts.length && !active(game).botLevelId ? game : game.lastVisit;
}
export function beforeDart(visit: Battle, index: number) {
  let state = visit;
  while (state.previous && state.darts.length > index) state = state.previous;
  return state;
}
export function correct(game: Battle, index: number, dart: Dart) {
  const visit = editableVisit(game);
  if (!visit?.darts[index]) return game;
  let state = fire(beforeDart(visit, index), dart);
  for (const { point, label, approximate } of visit.darts.slice(index + 1)) {
    state = fire(state, { point, label, approximate });
  }
  return visit === game ? state : takeout(state);
}

import { isTV } from "@/tv";
import { flightSolver } from "./flightSolver";
import type { Vector3 } from "three/webgpu";
import { createRound } from "../miniGolf/game";
import { scatterStroke } from "../miniGolf/aim";
import { strokeAt } from "../miniGolf/physics";
import type { PartyPlayer } from "../usePartyPlayers";
import { closestSection, skyIslands, type SkyHole } from "./courses";
import { simulate } from "./physics";
import { defaultAim, puttPower } from "./aim";
export { defaultAim } from "./aim";

export function chooseAim(hole: SkyHole, p: Vector3) {
  const aim = defaultAim(hole, p);
  let best = aim,
    cost = Infinity;
  function consider(angle: number, power: number) {
    const shot = strokeAt(angle, power);
    const flight = simulate(hole, p, shot, false);
    if (flight.lost) return false;
    const s = closestSection(hole, flight.end);
    const remaining = hole.route.at(-1).s - s.s;
    const distance = flight.end.distanceTo(hole.cup);
    // Compare progress around the actual course. Euclidean distance alone
    // would send a bot skipping the loop or aiming down through a bridge.
    const value = flight.sunk ? -1 : remaining < 10 ? distance : remaining + distance * 0.1;
    if (value < cost) {
      cost = value;
      best = shot;
    }
    return flight.sunk;
  }
  if (consider(aim.angle, aim.power)) return best;
  const pin = Math.atan2(hole.cup.z - p.z, hole.cup.x - p.x) - hole.heading;
  if (consider(pin, puttPower(hole, p))) return best;
  for (const delta of [0, -0.15, 0.15, -0.38, 0.38, -0.8, 0.8, -1.35, 1.35]) {
    for (const power of [0.83, 0.62, 0.43, 0.28]) {
      if (consider(aim.angle + delta, power)) return best;
    }
    if (cost < 2) break;
  }
  return best;
}

export function startSkyGolf(players: PartyPlayer[], courses: SkyHole[] = skyIslands) {
  return createRound(players, courses, {
    simulate,
    createSolver: isTV ? flightSolver : undefined,
    defaultAim,
    speed: 1.36,
    bearing: (hole, p) => defaultAim(hole, p).angle,
    botStroke: (hole, p, level) => scatterStroke(chooseAim(hole, p), level),
  });
}

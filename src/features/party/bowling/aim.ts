import { getDartbotLevel } from "@/lib/trainingDartbot";
import {
  count,
  fullRack,
  lineFor,
  pins,
  recommended,
  shotAt,
  shotFor,
  type Lane,
  type Shot,
} from "./lane";
import { simulate } from "./physics";

// Try the head of the remaining group first. On a split, compare both
// edges of each front pin so a glancing blow can carry a second pin.
export function suggest(lane: Lane, mask: number): Shot {
  const centre = recommended(lane, mask);
  if (mask === fullRack || count(mask) < 2) return centre;
  let best = centre;
  let left = count(simulate(lane, centre, mask, false).after);
  if (!left) return best;
  const tried = new Set<number>();
  for (const pin of pins) {
    if (!(pin.bit & mask)) continue;
    const entry = lineFor(lane, recommended(lane, pin.bit)).entry;
    for (const dx of [-0.08, 0.08, 0]) {
      const shot = shotFor(lane, entry + dx);
      if (tried.has(shot.x)) continue;
      tried.add(shot.x);
      const n = count(simulate(lane, shot, mask, false).after);
      if (n < left) {
        best = shot;
        left = n;
        if (!left) return best;
      }
    }
    if (tried.size >= 8) break;
  }
  return best;
}

export function scattered(aim: Shot, spreadMm: number, random = Math.random) {
  const r = (spreadMm * Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, 1 - random())))) / 170;
  const theta = random() * Math.PI * 2;
  return shotAt(aim.x + Math.cos(theta) * r, aim.y + Math.sin(theta) * r);
}

export function botShot(guide: Shot, level: number, random = Math.random) {
  return scattered(guide, getDartbotLevel(level).spreadMm, random);
}

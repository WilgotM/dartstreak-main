import { getDartbotLevel } from "@/lib/trainingDartbot";
import { clamp, distance, nearestSegment, type Course, type Point } from "./courses";
import {
  direction,
  miss,
  powerFor,
  puttRadius,
  sectorAngle,
  simulate,
  strokeAt,
  type Stroke,
} from "./physics";

export function nextTarget(course: Course, pos: Point) {
  const { index, u } = nearestSegment(pos, course.path);
  const corner = course.path[index + 1];
  if (index + 2 >= course.path.length) return course.cup;
  if (u > 0.84 || distance(corner, pos) < course.radius * 0.55) return course.path[index + 2];
  return corner;
}

// Search only over shots that a player can actually throw. The cost follows
// the fairway, so a bot will travel away from the cup to clear a hairpin.
export function chooseAim(course: Course, pos: Point): Stroke {
  const path = course.path;
  const board = puttRadius(course, pos);
  const remaining = path.map(() => 0);
  for (let i = path.length - 2; i >= 0; i--)
    remaining[i] = remaining[i + 1] + distance(path[i], path[i + 1]);
  let best: Stroke = miss;
  let cost = Infinity;
  function tryShot(angle: number, power: number) {
    const shot = strokeAt(angle, power);
    const { end, sunk } = simulate(course, pos, shot, false);
    if (sunk) {
      best = shot;
      cost = -1;
      return true;
    }
    const { index } = nearestSegment(end, path);
    const toGo = distance(end, path[index + 1]) + remaining[index + 1];
    if (toGo < cost) {
      best = shot;
      cost = toGo;
    }
    return false;
  }
  for (const target of [course.cup, nextTarget(course, pos)]) {
    const angle = direction(pos, target),
      power = board ? distance(pos, target) / board : powerFor(distance(pos, target));
    if (tryShot(angle, power)) return best;
    for (const offset of [-0.24, -0.12, -0.06, 0.06, 0.12, 0.24]) {
      if (tryShot(angle + offset, power)) return best;
    }
  }
  for (let i = 0; i < 40; i++) {
    for (const power of [0.97, 0.84, 0.72, 0.61, 0.48, 0.35, 0.21, 0.11]) {
      if (tryShot(sectorAngle(i / 2), power)) return best;
    }
  }
  return best;
}

export function botStroke(course: Course, pos: Point, level: number, random = Math.random) {
  return scatterStroke(chooseAim(course, pos), level, random);
}

export function scatterStroke(aim: Stroke, level: number, random = Math.random) {
  // Apply the same physical dispersion as in the other Dartbot games.
  const scatter =
    (getDartbotLevel(level).spreadMm *
      Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, random())))) /
    170;
  const theta = random() * Math.PI * 2;
  const x = aim.power * Math.cos(aim.angle) + scatter * Math.cos(theta);
  const y = aim.power * Math.sin(aim.angle) + scatter * Math.sin(theta);
  const radius = Math.hypot(x, y);
  return radius > 1 ? miss : strokeAt(Math.atan2(y, x), radius);
}

function bearing(course: Course, pos: Point) {
  return direction(
    pos,
    distance(pos, course.cup) < course.radius * 2.3 ? course.cup : nextTarget(course, pos),
  );
}

export function defaultAim(course: Course, pos: Point) {
  const board = puttRadius(course, pos);
  if (board)
    return strokeAt(direction(pos, course.cup), distance(pos, course.cup) / board);
  const theta = bearing(course, pos);
  return strokeAt(theta, clamp(powerFor(distance(pos, course.cup)), 0.08, 0.75));
}

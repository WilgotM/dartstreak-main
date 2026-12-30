import type { BoardDart } from "@/features/scoring/autodarts";
import { DARTBOARD_NUMBERS } from "@/lib/trainingDartbot";
import {
  ballRadius,
  clamp,
  depth,
  distance,
  nearestSegment,
  type Course,
  type Feature,
  type Point,
} from "./courses";
import {
  blocksPutt,
  launchSpeed,
  puttingRadius,
  rollStep as dt,
  stopsInCup,
} from "./putting";

export type Stroke = { angle: number; power: number; label: string };
export const miss: Stroke = { angle: 0, power: 0, label: "MISS" };
export type Impact = Point & {
  kind: Feature["kind"] | "bell" | "domino" | "train" | "cannon" | "rail" | "skip" | "cup";
  at: number;
  feature?: number;
};
export interface Flight<P extends Point = Point> {
  frames: P[];
  impacts: Impact[];
  end: P;
  lost?: boolean;
  duration: number;
  sunk: boolean;
}

export const turn = Math.PI * 2;
export const sectorAngle = (i: number) => (i * turn) / 20 - Math.PI / 2;
export const direction = (from: Point, to: Point) =>
  Math.atan2(to.y - from.y, to.x - from.x);
export const sectorAt = (angle: number) =>
  DARTBOARD_NUMBERS[((Math.round(((angle + Math.PI / 2) * 20) / turn) % 20) + 20) % 20];

// Keep the measured radius even on a double. Only drives saturate at 162 mm.
export const powerPercent = ({ power }: Stroke, putting = false) =>
  Math.min(100, Math.round((putting ? power : (power * 170) / 162) * 100));

const beltHalfWidth = 21;
const slingReach = ballRadius + 6;

function stripBlocksPutt(
  course: Course,
  pos: Point,
  strip: Extract<Feature, { length: number }>,
) {
  // Work in strip coordinates. Enclosing a long flipper in a single
  // circle would cover the entire cup on Gravity and Orbit.
  const { cup, cupRadius } = course;
  const c = Math.cos(strip.angle),
    s = Math.sin(strip.angle);
  const along = (p: Point) => (p.x - strip.x) * c + (p.y - strip.y) * s;
  const across = (p: Point) => (p.y - strip.y) * c - (p.x - strip.x) * s;
  const px = along(pos),
    py = across(pos);
  const cx = along(cup),
    cy = across(cup);
  const half = strip.length / 2;
  const reach = strip.kind === "belt" ? beltHalfWidth : slingReach;
  // For the straight part, the closest approach is at one end of the
  // roll, a crossing of the strip, or where the nearest end cap takes over.
  if (Math.abs(px) <= half && Math.abs(py) <= reach) return true;
  if (Math.abs(cx) <= half && Math.abs(cy) <= reach + cupRadius) return true;
  if (py * cy < 0 && Math.abs(cx + ((px - cx) * cy) / (cy - py)) <= half) return true;
  return (
    blocksPutt(px - cx, py - cy, -half - cx, -cy, reach, cupRadius) ||
    blocksPutt(px - cx, py - cy, half - cx, -cy, reach, cupRadius)
  );
}

export function puttRadius(course: Course, pos: Point) {
  const { cup, path } = course;
  const board = puttingRadius(distance(pos, cup), 220);
  if (!board) return null;
  // A parallel return lane can be near the cup but separated by a rail.
  if (nearestSegment(pos, [path.at(-2), cup]).distance > course.radius - ballRadius)
    return null;
  for (const f of course.features) {
    if ("length" in f) {
      if (stripBlocksPutt(course, pos, f)) return null;
      continue;
    }
    const r = f.radius + (f.kind === "rock" || f.kind === "bumper" ? ballRadius : 0);
    if (
      blocksPutt(
        pos.x - cup.x,
        (pos.y - cup.y) / depth,
        f.x - cup.x,
        (f.y - cup.y) / depth,
        r,
        course.cupRadius,
      )
    )
      return null;
  }
  return board;
}

export function rangeFor(power: number) {
  const ratio = clamp((power * 170) / 162, 0, 1);
  return 320 * ratio + 410 * ratio * ratio;
}

export function powerFor(length: number) {
  return clamp(
    (((Math.sqrt(320 * 320 + 4 * 410 * length) - 320) / 820) * 162) / 170,
    0.02,
    1,
  );
}

export function strokeAt(angle: number, radius: number): Stroke {
  const power = clamp(radius, 0, 1);
  const mm = power * 170;
  const bed = mm >= 162 ? "D" : mm >= 99.4 && mm <= 107.4 ? "T" : "S";
  return {
    angle,
    power,
    label: mm <= 6.35 ? "BULL" : mm <= 15.9 ? "25" : bed + sectorAt(angle),
  };
}

export const neutralPutt = strokeAt(sectorAngle(0), 0.5);

export function boardStroke(dart: BoardDart): Stroke {
  if (dart.score === 0) return miss;
  // Even within the bull, preserve the measured offset from the centre.
  // A dead-centre bull counts as a dart but has no roll in any direction.
  if (dart.point) {
    const { x, y, distance: mm } = dart.point;
    return {
      angle: Math.atan2(y - 100, x - 100),
      power: clamp(mm / 170, 0, 1),
      label: dart.label,
    };
  }
  // Old managers only report a bed. Use its centre, with 20 as the
  // neutral direction when the bull has no recorded bearing.
  const sector = DARTBOARD_NUMBERS.indexOf(dart.segment);
  const mm =
    sector < 0
      ? dart.score === 50
        ? 5
        : 11
      : dart.multiplier === 2
        ? 166
        : dart.multiplier === 3
          ? 103.4
          : 133;
  return { angle: sectorAngle(Math.max(0, sector)), power: mm / 170, label: dart.label };
}

const friction = 610;
const capture = { easy: 112, medium: 65, hard: 40 };

// Fixed simulation steps are much smaller than the ball. Render frames are
// sampled independently at 60 Hz. A correction can replay the exact shot at
// any display refresh rate, including if a browser tab was in the background.
export function simulate(
  course: Course,
  start: Point,
  stroke: Stroke,
  record = true,
): Flight {
  const p = { ...start };
  const frames: Point[] = record ? [start] : [];
  const impacts: Impact[] = [];
  if (!stroke.power) return { frames, impacts, end: p, sunk: false, duration: 320 };

  const board = puttRadius(course, start);
  const range = board ? board * stroke.power : rangeFor(stroke.power);
  let speed = launchSpeed(range, friction, !!board);
  let vx = Math.cos(stroke.angle) * speed,
    vy = Math.sin(stroke.angle) * speed;
  let time = 0,
    step = 0,
    sunk = false,
    inCup = false;
  // Shared kick energy prevents a ball trapped between two live bumpers from
  // gaining speed forever. All tables are longer than a boosted drive.
  let boost = 115;
  const active = new Set<number>();
  const railRadius = course.radius - ballRadius;
  const hit = (kind: Impact["kind"], feature?: number) => {
    if (record) impacts.push({ ...p, kind, feature, at: time * 1000 });
  };
  const push = (extra: number) => {
    const added = Math.min(extra, boost);
    boost -= added;
    speed = Math.sqrt(speed * speed + 2 * friction * added);
  };
  const rotate = (radians: number) => {
    const c = Math.cos(radians),
      s = Math.sin(radians);
    const x = vx * c - vy * s;
    vy = vx * s + vy * c;
    vx = x;
  };
  // Correct the overlap first. Only the normal component loses energy.
  const bounce = (nx: number, ny: number, overlap: number, restitution: number) => {
    const norm = Math.hypot(nx, ny) || 1;
    nx /= norm;
    ny /= norm;
    p.x += nx * (overlap / norm + 0.015);
    p.y += ny * (overlap / norm + 0.015);
    const dot = vx * nx + vy * ny;
    if (dot >= 0) return false;
    vx -= (1 + restitution) * dot * nx;
    vy -= (1 + restitution) * dot * ny;
    speed = Math.hypot(vx, vy);
    return true;
  };

  while (speed > (board ? 0 : 5) && step < 1200) {
    step++;
    time += dt;
    p.x += vx * dt;
    p.y += vy * dt;
    let drag = 1;

    const edge = nearestSegment(p, course.path);
    if (edge.distance > railRadius) {
      if (
        bounce(
          -edge.dx / edge.distance,
          -edge.dy / edge.distance / depth,
          edge.distance - railRadius,
          course.table ? 0.85 : 0.68,
        )
      )
        hit("rail");
    }
    for (let i = 0; i < course.features.length; i++) {
      const f = course.features[i];
      const x = p.x - f.x,
        y = p.y - f.y;
      const entering = !active.has(i);
      if ("length" in f) {
        const c = Math.cos(f.angle),
          s = Math.sin(f.angle);
        const along = x * c + y * s,
          across = -x * s + y * c;
        if (f.kind === "belt") {
          if (Math.abs(along) > f.length / 2 || Math.abs(across) > beltHalfWidth) {
            active.delete(i);
            continue;
          }
          if (entering) {
            hit("belt", i);
            push(74);
          }
          // The moving belt gradually pulls the velocity into its direction.
          const k = Math.min(1, dt * 11);
          vx = vx * (1 - k) + speed * c * k;
          vy = vy * (1 - k) + speed * s * k;
        } else {
          const d = along - clamp(along, -f.length / 2, f.length / 2);
          const r = Math.hypot(d, across);
          if (r > slingReach) {
            active.delete(i);
            continue;
          }
          if (
            bounce(
              (c * d - s * across) / (r || 1),
              (s * d + c * across) / (r || 1),
              slingReach - r,
              0.99,
            )
          ) {
            hit("sling", i);
            push(91);
          }
        }
      } else {
        const solid = f.kind === "rock" || f.kind === "bumper";
        const r = Math.hypot(x, y / depth);
        const radius = f.radius + (solid ? ballRadius : 0);
        if (r > radius) {
          active.delete(i);
          continue;
        }
        if (solid) {
          if (
            bounce(
              x / (r || 1),
              y / (depth * depth * (r || 1)),
              radius - r,
              f.kind === "rock" ? 0.74 : 0.99,
            )
          ) {
            hit(f.kind, i);
            if (f.kind === "bumper") push(60);
          }
        } else {
          if (entering) hit(f.kind, i);
          if (f.kind === "sand") drag = 3.25;
          else if (f.kind === "vortex") rotate(2.4 * dt * (1 - r / radius));
          else {
            if (entering) push(28);
            rotate((i % 2 ? 1 : -1) * dt * 6.4);
          }
        }
      }
      active.add(i);
    }

    // The opening has the same elliptical footprint as the painted cup.
    const dx = course.cup.x - p.x,
      dy = course.cup.y - p.y;
    const d = Math.hypot(dx, dy / depth);
    if (
      !inCup &&
      d <= course.cupRadius &&
      (board
        ? stopsInCup(dx, dy, vx, vy, friction, course.cupRadius, depth)
        : (speed * speed) / (2 * friction) <= capture[course.difficulty])
    ) {
      sunk = true;
      const steps = Math.max(5, Math.round(d / 3.5));
      for (let i = 1; i <= steps; i++) {
        time += 1 / 60;
        if (record)
          frames.push({
            x: p.x + ((course.cup.x - p.x) * i) / steps,
            y: p.y + ((course.cup.y - p.y) * i) / steps,
          });
      }
      p.x = course.cup.x;
      p.y = course.cup.y;
      hit("cup");
      break;
    }
    if (d <= course.cupRadius) {
      if (!inCup) hit("skip");
      inCup = true;
    } else inCup = false;

    speed = Math.max(0, speed - friction * drag * dt);
    const len = Math.hypot(vx, vy);
    if (len < 0.001) break;
    vx *= speed / len;
    vy *= speed / len;
    if (record && step % 4 === 0) frames.push({ ...p });
  }
  if (record && !sunk) frames.push(p);
  return { frames, impacts, sunk, end: p, duration: Math.max(160, time * 1000) };
}

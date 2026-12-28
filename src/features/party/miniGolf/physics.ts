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

// Power is the radius on a regulation board. The entire double bed drives
// at maximum power. The inner single is useful for short, controlled putts.
export const powerPercent = ({ power }: Stroke) =>
  Math.min(100, Math.round(((power * 170) / 162) * 100));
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
  const power = clamp(radius, 0.02, 1);
  const mm = power * 170;
  const bed = mm >= 162 ? "D" : mm >= 99.4 && mm <= 107.4 ? "T" : "S";
  return {
    angle,
    power,
    label: mm <= 6.35 ? "BULL" : mm <= 15.9 ? "25" : bed + sectorAt(angle),
  };
}

export function boardStroke(dart: BoardDart, bearing: number): Stroke {
  if (dart.score === 0) return miss;
  const sector = DARTBOARD_NUMBERS.indexOf(dart.segment);
  const fallback = sector < 0 ? bearing : sectorAngle(sector);
  // Board Manager supplies positions on the same 200 × 200 board as Dartbot.
  // Very old managers can only report a bed, so use its centre.
  if (dart.point) {
    const { x, y, distance: mm } = dart.point;
    const angle = mm < 1 ? fallback : Math.atan2(y - 100, x - 100);
    return {
      angle,
      power: dart.multiplier === 2 && sector >= 0 ? 1 : clamp(mm / 170, 0.02, 1),
      label: dart.label,
    };
  }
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
  return { angle: fallback, power: mm / 170, label: dart.label };
}

const friction = 610;
const dt = 1 / 240;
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

  const tolerance =
    course.difficulty === "easy" ? 29 : course.difficulty === "medium" ? 8 : 0;
  let speed = Math.sqrt(2 * friction * rangeFor(stroke.power));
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

  while (speed > 5 && step < 1200) {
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
          if (Math.abs(along) > f.length / 2 || Math.abs(across) > 21) {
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
          if (r > ballRadius + 6) {
            active.delete(i);
            continue;
          }
          if (
            bounce(
              (c * d - s * across) / (r || 1),
              (s * d + c * across) / (r || 1),
              ballRadius + 6 - r,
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

    const d = distance(p, course.cup);
    const braking = (speed * speed) / (2 * friction);
    const slow = braking <= capture[course.difficulty];
    // On the gentler greens a shallow slope guides a dying putt into the cup.
    // It only helps a ball approaching the flag. A fast pass still hops over.
    const approaching = (course.cup.x - p.x) * vx + (course.cup.y - p.y) * vy > 0;
    const lip = approaching ? tolerance * clamp(1 - braking / 96, 0, 1) : 0;
    if (!inCup && slow && d <= course.cupRadius + lip) {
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

import { Quaternion, Vector3 } from "three/webgpu";
import {
  approachMs,
  centre,
  clamp,
  deck,
  halfLane,
  head,
  lineFor,
  pathX,
  pins,
  radius,
  release,
  type Lane,
  type Line,
  type Shot,
} from "./lane";

export interface Pose {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}
export interface Contact {
  at: number;
  x: number;
  force: number;
  kind: "ball" | "pin" | "wall" | "floor";
}
export interface Flight {
  line: Line;
  before: number;
  after: number;
  approach: number;
  duration: number;
  frames: (Pose | null)[][];
  contacts: Contact[];
}

const dt = 1 / 240;
const up = new Vector3(0, 1, 0);
const inwardLeft = new Vector3(1, 0, 0);
const inwardRight = new Vector3(-1, 0, 0);
const around = new Vector3(1, 0, 0);
const origin = new Vector3();
const extent = 0.381 - centre;

// Axisymmetric profiles in metres. The wider belly transfers momentum below
// the centre of mass while the neck lets a falling pin sweep across the deck.
const shape = [
  [0.038, 0.038],
  [0.068, 0.053],
  [0.103, 0.0605],
  [0.136, 0.058],
  [0.17, 0.048],
  [0.2, 0.035],
  [0.235, 0.0265],
  [0.268, 0.023],
  [0.3, 0.026],
  [0.326, 0.031],
  [0.348, 0.033],
];
const sole = Array.from(
  { length: 8 },
  (_, i) =>
    new Vector3(
      0.026 * Math.cos((i * Math.PI) / 4),
      0.003 - centre,
      0.026 * Math.sin((i * Math.PI) / 4),
    ),
);

class Body {
  p: Vector3;
  q = new Quaternion();
  v = new Vector3();
  w = new Vector3();
  axis = up.clone();
  invMass: number;
  invInertia: number;
  active: boolean;
  parts: { p: Vector3; h: number; r: number }[];
  constructor(
    public index: number,
    x: number,
    z: number,
  ) {
    const ball = index === 10;
    this.active = ball;
    this.p = new Vector3(x, ball ? radius : centre, z);
    this.invMass = 1 / (ball ? 6.85 : 1.55);
    this.invInertia = 1 / (ball ? 0.4 * 6.85 * radius ** 2 : 0.0146);
    this.parts = (ball ? [[radius, radius]] : shape).map(([h, r]) => ({
      p: new Vector3(),
      r,
      h: ball ? 0 : h - centre,
    }));
    this.align();
  }
  align() {
    this.axis.copy(up).applyQuaternion(this.q);
    for (const part of this.parts) part.p.copy(this.p).addScaledVector(this.axis, part.h);
  }
  pose(): Pose {
    const { x, y, z } = this.p;
    return { x, y, z, qx: this.q.x, qy: this.q.y, qz: this.q.z, qw: this.q.w };
  }
}

// Work vectors stay outside the inner collision loops. The solver is strictly
// synchronous and all persistent state belongs to this roll.
const ra = new Vector3(),
  rb = new Vector3(),
  normal = new Vector3();
const tmp = new Vector3(),
  point = new Vector3(),
  va = new Vector3(),
  vb = new Vector3();
const relative = new Vector3(),
  tangent = new Vector3();
const spin = new Quaternion();

function impulse(
  a: Body,
  b: Body | null,
  n: Vector3,
  depth: number,
  bounce: number,
  friction: number,
) {
  const sum = a.invMass + (b?.invMass ?? 0);
  ra.subVectors(point, a.p);
  if (b) rb.subVectors(point, b.p);
  const correction = (Math.max(0, depth - 0.00015) * 0.84) / sum;
  a.p.addScaledVector(n, a.invMass * correction);
  if (b) b.p.addScaledVector(n, -b.invMass * correction);
  va.crossVectors(a.w, ra).add(a.v);
  if (b) vb.crossVectors(b.w, rb).add(b.v);
  relative.subVectors(va, b ? vb : origin);
  const closing = relative.dot(n);
  if (closing >= 0) return 0;
  a.active = true;
  if (b) b.active = true;
  const divisor =
    sum +
    a.invInertia * tmp.crossVectors(ra, n).lengthSq() +
    (b ? b.invInertia * tmp.crossVectors(rb, n).lengthSq() : 0);
  const strength = (-(1 + (closing < -0.5 ? bounce : 0)) * closing) / divisor;
  tangent.copy(relative).addScaledVector(n, -closing);
  const slide = tangent.length();
  if (slide > 0.0001) {
    tangent.multiplyScalar(1 / slide);
    const resist =
      sum +
      a.invInertia * tmp.crossVectors(ra, tangent).lengthSq() +
      (b ? b.invInertia * tmp.crossVectors(rb, tangent).lengthSq() : 0);
    tangent.multiplyScalar(-Math.min(strength * friction, slide / resist));
  } else tangent.setScalar(0);
  tangent.addScaledVector(n, strength);
  a.v.addScaledVector(tangent, a.invMass);
  a.w.addScaledVector(tmp.crossVectors(ra, tangent), a.invInertia);
  if (b) {
    b.v.addScaledVector(tangent, -b.invMass);
    b.w.addScaledVector(tmp.crossVectors(rb, tangent), -b.invInertia);
  }
  return strength;
}

function collide(a: Body, b: Body) {
  if (!a.active && !b.active) return 0;
  const ball = b.index === 10;
  if (a.p.distanceToSquared(b.p) > (ball ? (extent + radius) ** 2 : (2 * extent) ** 2))
    return 0;
  let depth = 0;
  for (const s of a.parts) {
    for (const t of b.parts) {
      const r = s.r + t.r;
      const d2 = s.p.distanceToSquared(t.p);
      if (d2 >= r * r) continue;
      const distance = Math.sqrt(d2);
      if (r - distance <= depth || distance === 0) continue;
      depth = r - distance;
      normal.subVectors(s.p, t.p).multiplyScalar(1 / distance);
      point.copy(s.p).addScaledVector(normal, -s.r + depth / 2);
    }
  }
  if (!depth) return 0;
  return impulse(a, b, normal, depth, ball ? 0.49 : 0.62, ball ? 0.12 : 0.18);
}

function ground(body: Body) {
  if (body.p.z < -0.995 || Math.abs(body.p.x) > halfLane + 0.012) return 0;
  let depth = 0;
  for (const part of body.parts) {
    if (part.r - part.p.y > depth) {
      depth = part.r - part.p.y;
      point.copy(part.p);
      point.y -= part.r;
    }
  }
  if (body.index !== 10 && body.axis.y > 0.46) {
    for (const foot of sole) {
      tmp.copy(foot).applyQuaternion(body.q).add(body.p);
      if (0.003 - tmp.y > depth) {
        depth = 0.003 - tmp.y;
        point.copy(tmp);
        point.y -= 0.003;
      }
    }
  }
  return depth > 0 ? impulse(body, null, up, depth, 0.23, body.index === 10 ? 0.12 : 0.32) : 0;
}

function cushion(body: Body) {
  if (body.index === 10 || body.p.z > 0.22 || body.p.y < -0.1) return 0;
  let depth = 0;
  const side = body.p.x < 0 ? -1 : 1;
  for (const part of body.parts) {
    const d = side * part.p.x + part.r - 0.747;
    if (d > depth) {
      depth = d;
      point.copy(part.p);
      point.x += side * part.r;
    }
  }
  return depth > 0
    ? impulse(body, null, side < 0 ? inwardLeft : inwardRight, depth, 0.49, 0.23)
    : 0;
}

function step(body: Body) {
  body.v.y -= 9.81 * dt;
  body.p.addScaledVector(body.v, dt);
  const omega = body.w.length();
  if (omega > 0.0001) {
    spin.setFromAxisAngle(tmp.copy(body.w).multiplyScalar(1 / omega), dt * omega);
    body.q.premultiply(spin).normalize();
  }
  if (body.index !== 10) {
    body.w.multiplyScalar(1 - dt * 0.6);
    body.v.multiplyScalar(1 - dt * 0.19);
  }
  body.align();
}

// Stretch the first pin contacts and speed up settling. The solver always
// runs at the same fixed timestep, even during slow-motion replays.
export const displayMs = (seconds: number) =>
  Math.min(seconds, 0.34) * 1810 + Math.max(0, seconds - 0.34) * 660;
export const deckTime = (ms: number) =>
  Math.min(ms, 615.4) / 1810 + Math.max(ms - 615.4, 0) / 660;

export function simulate(lane: Lane, shot: Shot, before: number, record = true): Flight {
  const line = lineFor(lane, shot);
  const approach = approachMs(line);
  const frames: Flight["frames"] = [];
  const contacts: Contact[] = [];
  if (line.gutter)
    return {
      line,
      before,
      after: before,
      approach,
      duration: line.miss ? 100 : approach + 260,
      frames,
      contacts,
    };
  const bodies = pins
    .filter((pin) => pin.bit & before)
    .map((pin) => new Body(pin.id, pin.x, pin.z));
  const ball = new Body(10, pathX(line, deck), deck);
  const sideSpeed = (pathX(line, deck - 0.01) - pathX(line, deck)) * 100 * line.speed;
  ball.v.set(sideSpeed, 0, -line.speed);
  ball.w.set(-line.speed / radius, 0, -sideSpeed / radius);
  ball.q.setFromAxisAngle(around, -(release - deck) / radius);
  bodies.push(ball);
  const capture = () => {
    const frame: Flight["frames"][number] = Array(11).fill(null);
    for (const body of bodies) frame[body.index] = body.pose();
    frames.push(frame);
  };
  if (record) capture();
  let time = 0;
  function contact(force: number, body: Body, kind: Contact["kind"]) {
    if (!record || force < 0.55) return;
    const at = approach + displayMs(time);
    const last = contacts[contacts.length - 1];
    if (last && last.kind === kind && at - last.at < 14 && last.force >= force) return;
    contacts.push({ kind, at, force, x: body.p.x });
  }
  for (let k = 1; k <= 336; k++) {
    time = k * dt;
    for (const body of bodies) {
      if (!body.active || body.p.y < -0.6) continue;
      step(body);
      contact(ground(body), body, "floor");
      contact(cushion(body), body, "wall");
    }
    for (let i = 0; i < bodies.length - 1; i++) {
      const a = bodies[i];
      if (a.p.y < -0.25) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.p.y < -0.25) continue;
        contact(collide(a, b), a, b === ball ? "ball" : "pin");
      }
    }
    if (record && k % 4 === 0) capture();
  }
  let after = 0;
  for (const b of bodies) {
    if (
      b !== ball &&
      b.axis.y > 0.82 &&
      b.p.y > 0.095 &&
      Math.abs(b.p.x) <= halfLane &&
      b.p.z > -1
    )
      after |= 1 << b.index;
  }
  return {
    line,
    before,
    after,
    approach,
    duration: approach + displayMs(time),
    frames,
    contacts,
  };
}

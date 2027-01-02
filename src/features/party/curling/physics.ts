import type { Shot } from "../dartPosition";

// Metres on the sheet. The button is (0, 0), positive z points back at the thrower.
export const release = 10.5;
export const radius = 0.226;
export const halfWidth = 2.6;
export const backLine = -2.35;
export const rings = [0.29, 0.89, 1.36, 1.84] as const;
export const reach = 2.85;
export const spin = 0.48;
const drag = 3.85;
const hz = 120;

export interface Stone {
  player: number;
  x: number;
  z: number;
  angle: number;
}

export interface Hit {
  x: number;
  z: number;
  time: number;
  speed: number;
  out: boolean;
}

export interface Flight {
  players: number[];
  frames: Float32Array;
  duration: number;
  hits: Hit[];
  stones: Stone[];
  delivered: Stone | null;
}

export const distance = (s: Stone) => Math.hypot(s.x, s.z);
export const clamp = (x: number, min = 0, max = 1) => Math.max(min, Math.min(max, x));

export function line(shot: Shot) {
  const x = shot.x * reach;
  const z = shot.y * reach;
  // A small outward sweep returns to the chosen point as the stone runs out of speed.
  const bend = spin;
  const duration = Math.sqrt((2 * Math.hypot(x, release - z)) / drag);
  return { x, z, bend, duration };
}

export const pathX = (track: ReturnType<typeof line>, u: number) =>
  u * (track.x + 4 * track.bend * (1 - u));

export function slide(stones: Stone[], player: number, shot: Shot): Flight {
  if (shot.label === "MISS")
    return { players: [], frames: new Float32Array(), hits: [], duration: 0, stones, delivered: null };
  const track = line(shot);
  const bodies = [...stones, { x: 0, z: release, angle: -0.65, player }].map((s) => ({
    ...s, vx: 0, vz: 0, turn: 0, out: false,
  }));
  const shooter = bodies.at(-1)!;
  const hits: Hit[] = [];
  const stride = bodies.length * 3;
  const frames = new Float32Array((hz * 6 + 1) * stride);
  function save(step: number) {
    let i = step * stride;
    for (const body of bodies) {
      frames[i++] = body.x;
      frames[i++] = body.z;
      frames[i++] = body.out ? NaN : body.angle;
    }
  }
  save(0);
  let guided = true;
  let step = 0;
  // Fixed integration for the whole delivery, including secondary collisions.
  // Only test pairs with at least one moving stone.
  while (step < hz * 6) {
    const time = ++step / hz;
    for (const b of bodies) {
      if (b.out) continue;
      if (b === shooter && guided) {
        const remaining = Math.max(0, 1 - time / track.duration);
        const u = 1 - remaining * remaining;
        const rate = (2 * remaining) / track.duration;
        b.x = pathX(track, u);
        b.z = release + (track.z - release) * u;
        b.vx = (track.x + 4 * track.bend * (1 - 2 * u)) * rate;
        b.vz = (track.z - release) * rate;
        b.turn = Math.sign(track.bend) * 5.4 * rate;
      } else if (b.vx || b.vz) {
        const speed = Math.hypot(b.vx, b.vz);
        const loss = Math.min(1, drag / (hz * speed));
        b.x += (b.vx * (1 - loss * 0.5)) / hz;
        b.z += (b.vz * (1 - loss * 0.5)) / hz;
        b.vx *= 1 - loss;
        b.vz *= 1 - loss;
        b.turn *= 1 - loss;
      }
      b.angle += b.turn / hz;
      if (Math.abs(b.x) + radius >= halfWidth || b.z < backLine || b.z > release) {
        b.out = true;
        hits.push({ x: b.x, z: b.z, time, speed: Math.hypot(b.vx, b.vz), out: true });
      }
    }
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.out || (!a.vx && !a.vz)) continue;
      for (let j = 0; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.out || i === j) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= 4 * radius * radius) continue;
        const d = Math.sqrt(d2) || 1e-8;
        const nx = dx / d, nz = dz / d;
        const approach = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (approach <= 0) continue;
        if (a === shooter || b === shooter) guided = false;
        const overlap = (2 * radius - d) / 2;
        a.x -= overlap * nx;
        a.z -= overlap * nz;
        b.x += overlap * nx;
        b.z += overlap * nz;
        // Equal masses, coefficient of restitution 0.92. Preserve tangential motion.
        const impulse = approach * 0.96;
        a.vx -= impulse * nx;
        a.vz -= impulse * nz;
        b.vx += impulse * nx;
        b.vz += impulse * nz;
        b.turn += (nx * b.vz - nz * b.vx) * 0.25 + a.turn * 0.22;
        a.turn *= 0.66;
        if (approach > 0.13)
          hits.push({ x: a.x + nx * radius, z: a.z + nz * radius, time, speed: approach, out: false });
      }
    }
    save(step);
    if (!bodies.some((b) => !b.out && (b.vx || b.vz))) break;
  }
  const resting = bodies.filter((b) => !b.out).map(({ x, z, angle, player }) => ({ x, z, angle, player }));
  return {
    players: bodies.map((b) => b.player),
    frames: frames.subarray(0, (step + 1) * stride),
    duration: step / hz,
    stones: resting,
    delivered: shooter.out ? null : resting.at(-1)!,
    hits,
  };
}

// Keep the last contact point for the camera after a stone leaves the sheet.
// Only the angle becomes NaN, telling the renderer to hide the stone.
export function sample(flight: Flight, seconds: number, index: number, target: Stone) {
  const stride = flight.players.length * 3;
  const frame = seconds >= flight.duration ? flight.frames.length / stride - 1 : Math.max(0, seconds * hz);
  const i = Math.floor(frame) * stride + index * 3;
  const j = frame === Math.floor(frame) ? i : i + stride;
  const f = frame % 1;
  const data = flight.frames;
  target.x = data[i] + (data[j] - data[i]) * f;
  target.z = data[i + 1] + (data[j + 1] - data[i + 1]) * f;
  const end = data[j + 2];
  target.angle = Number.isFinite(end) ? data[i + 2] + (end - data[i + 2]) * f : data[i + 2];
  target.player = flight.players[index];
  return target;
}

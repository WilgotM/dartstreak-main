import type { Hole } from "../miniGolf/game";
import { Vector3 } from "three/webgpu";
import { clamp, mix } from "../miniGolf/courses";

export const radius = 0.155;
export const cupRadius = 0.46;
export const bowlRadius = 2.05;
export const bowlDepth = 0.56;
// A conical green with a level lip. Work in horizontal distance so the
// rendering and the height field used by the integrator agree.
export function depression(hole: SkyHole, p: Vector3) {
  if (Math.abs(p.y - hole.cup.y) > 1) return 0;
  const d = Math.hypot(p.x - hole.cup.x, p.z - hole.cup.z);
  return bowlDepth * clamp((bowlRadius - d) / (bowlRadius - cupRadius - 0.18), 0, 1);
}
export const railHeight = 0.44;
export const up = new Vector3(0, 1, 0);
const tau = Math.PI * 2;

export type Surface = "grass" | "boost" | "loop" | "slide";
export interface Section {
  centre: Vector3;
  right: Vector3;
  normal: Vector3;
  forward: Vector3;
  width: number; // Half-width between the inside faces of the two rails.
  s: number;
  surface: Surface;
}
export interface Strip {
  sections: Section[];
  startRail: boolean;
  endRail: boolean;
}
export interface Post {
  centre: Vector3;
  radius: number;
  height: number;
  kind: "bumper" | "pier";
}
export interface SkyHole extends Hole {
  name: string;
  par: number;
  movers: Mover[];
  pads: Pad[];
  drive?: number;
  arms: Arm[];
  heading: number;
  strips: Strip[];
  route: Section[];
  path: Vector3[];
  cup: Vector3;
  posts: Post[];
  floor: number;
}

export function at(section: Section, across = 0, height = 0) {
  return section.centre
    .clone()
    .addScaledVector(section.right, across)
    .addScaledVector(section.normal, height);
}

export function closestSection(hole: SkyHole, p: Vector3) {
  let nearest = hole.route[0];
  let d = Infinity;
  for (const section of hole.route) {
    const d2 = section.centre.distanceToSquared(p);
    if (d2 < d) {
      nearest = section;
      d = d2;
    }
  }
  return nearest;
}

export const ease = (value: number) => {
  const x = clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
};

interface Profile {
  height?: (s: number) => number;
  width?: (s: number) => number;
  surface?: (s: number) => Surface;
  bank?: (s: number) => number;
}

// A strip is a continuous piece of turf. Sampling the same cross-sections
// for the meshes and for contacts keeps jumps open and overpasses separate.
export class CourseBuilder {
  strips: Strip[] = [];
  route: Section[] = [];
  posts: Post[] = [];
  private strip: Strip;
  private x = 0;
  private y = 0;
  private z = 2;
  private heading = 0;

  constructor() {
    this.begin(true);
  }

  private begin(startRail: boolean) {
    this.strip = { sections: [], startRail, endRail: true };
    this.strips.push(this.strip);
  }

  private add(
    centre: Vector3,
    heading: number,
    pitch: number,
    bank: number,
    width: number,
    surface: Surface,
  ) {
    const forward = new Vector3(
      Math.sin(heading) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(heading) * Math.cos(pitch),
    );
    const right = new Vector3(Math.cos(heading), 0, Math.sin(heading)).applyAxisAngle(
      new Vector3(Math.sin(heading), 0, -Math.cos(heading)),
      -bank,
    );
    const normal = new Vector3().crossVectors(right, forward).normalize();
    const previous = this.route.at(-1);
    const s = previous ? previous.s + centre.distanceTo(previous.centre) : 0;
    const section = { centre, right, forward, normal, width, surface, s };
    this.strip.sections.push(section);
    this.route.push(section);
  }

  private advance(distance: number, height: number) {
    this.x += distance * Math.sin(this.heading);
    this.z -= distance * Math.cos(this.heading);
    this.y += height;
  }

  straight(length: number, profile: Profile = {}) {
    const {
      height = () => 0,
      width = () => 2.45,
      surface = () => "grass",
      bank = () => 0,
    } = profile;
    const count = Math.ceil(length * 4);
    for (let i = this.strip.sections.length ? 1 : 0; i <= count; i++) {
      const t = (length * i) / count;
      const lo = Math.max(0, t - 0.001),
        hi = Math.min(t + 0.001, length);
      const pitch = Math.atan2(height(hi) - height(lo), hi - lo);
      this.add(
        new Vector3(
          this.x + t * Math.sin(this.heading),
          this.y + height(t),
          this.z - t * Math.cos(this.heading),
        ),
        this.heading,
        pitch,
        bank(t),
        width(t),
        surface(t),
      );
    }
    this.advance(length, height(length));
    return this;
  }

  gap(length: number, drop: number) {
    this.strip.endRail = false;
    this.advance(length, -drop);
    this.begin(false);
    return this;
  }

  // The return lane runs alongside the entrance. The lateral offset has
  // zero derivative at both joins. The sphere is free to leave the loop.
  loop(r: number, offset: number) {
    const steps = 144;
    for (let i = 1; i <= steps; i++) {
      const a = (i * tau) / steps;
      const dx = (offset * (a - Math.sin(a))) / tau;
      this.add(
        new Vector3(this.x + dx, this.y + r * (1 - Math.cos(a)), this.z - r * Math.sin(a)),
        0,
        a,
        0,
        1.75,
        "loop",
      );
    }
    this.x += offset;
    return this;
  }

  turn(r: number, angle: number, drop: number, bank: number, width: number) {
    const length = Math.abs(angle) * r;
    const steps = Math.ceil(length * 5);
    // Keep both edges descending. The derivative of 4u(1-u) is at most
    // four, so the bank can absorb at most 88% of the centreline drop.
    const lift = Math.min(Math.sin(bank), (0.22 * Math.abs(drop)) / (width + 0.38));
    const side = Math.sign(angle);
    const x = this.x + side * r * Math.cos(this.heading);
    const z = this.z + side * r * Math.sin(this.heading);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const a = this.heading + angle * t;
      const u = ease(t);
      const roll = Math.asin(lift * 4 * u * (1 - u));
      const slope = (drop * 6 * t * (1 - t)) / length;
      const p = new Vector3(
        x - side * r * Math.cos(a),
        this.y - drop * u,
        z - side * r * Math.sin(a),
      );
      this.add(p, a, -Math.atan(slope), -side * roll, width, "slide");
    }
    this.heading += angle;
    const end = this.route.at(-1).centre;
    this.x = end.x;
    this.y = end.y;
    this.z = end.z;
    return this;
  }

  post(x: number, y: number, z: number, r: number, kind: Post["kind"] = "bumper") {
    this.posts.push({
      centre: new Vector3(x, y, z),
      radius: r,
      height: kind === "pier" ? 2.65 : 0.66,
      kind,
    });
    return this;
  }

  finish(
    name: SkyHole["name"],
    par: number,
    offset: number,
    bearing: number,
    setback = 2.7,
  ): SkyHole {
    const last = this.route.at(-1);
    const cup = at(last, offset, radius).addScaledVector(last.forward, -setback);
    const tee = at(this.route[8], 0, radius);
    return {
      heading: (bearing * Math.PI) / 180,
      arms: [],
      movers: [],
      pads: [],
      name,
      par,
      world: "sky",
      strips: this.strips,
      route: this.route,
      posts: this.posts,
      path: [tee, cup],
      cup,
      floor: Math.min(...this.route.map((s) => s.centre.y)) - 3.8,
    };
  }
}

const flare = (d: number) => 0.72 * (1 - ease(d / 1.4));
export const endWidth =
  (length: number, startWidth: number, greenWidth = 3.6) =>
  (d: number) =>
    mix(startWidth, greenWidth, ease((d - 1) / 4)) - flare(length - d);

function windmill() {
  return new CourseBuilder()
    .straight(25, {
      height: (d) => 1.3 * ease((d - 4.5) / 5) - 2.05 * ease((d - 13) / 6),
      width: (d) =>
        3.1 -
        flare(d) -
        0.95 * ease((d - 5) / 4) +
        1.65 * ease((d - 13) / 5) -
        flare(25 - d),
    })
    .post(-1.97, 1.3, -9.5, 0.63, "pier")
    .post(1.97, 1.3, -9.5, 0.63, "pier")
    .finish("mill", 2, 0, -54);
}

function jump() {
  return new CourseBuilder()
    .straight(11, {
      height: (d) => 0.105 * Math.max(0, d - 8.5) ** 2,
      width: (d) => 2.9 - flare(d) - 0.75 * ease((d - 4) / 5),
    })
    .gap(4.5, 1.4)
    .straight(16, {
      width: (d) => 4.15 - 0.65 * ease(d / 5) - flare(16 - d),
    })
    .post(-1.65, -0.74375, -20.5, 0.58)
    .post(1.45, -0.74375, -22.7, 0.58)
    .finish("leap", 3, -0.85, 72);
}

function approach() {
  return new CourseBuilder().straight(13, {
    width: (d) => 2.85 - flare(d) - 1.1 * ease((d - 4) / 5),
    surface: (d) => (d >= 8.25 && d <= 10.25 ? "boost" : "grass"),
  });
}

function loop() {
  return approach()
    .loop(3.35, 4.65)
    .straight(16, { width: endWidth(16, 1.75) })
    .finish("loop", 3, 0.55, 90);
}

function spiral() {
  const hole = new CourseBuilder()
    .straight(10, {
      width: (d) => 2.9 - flare(d) - 0.8 * ease((d - 4) / 5),
      height: (d) => -1.5 * ease((d - 4) / 6),
    })
    .turn(6.6, tau, 7.5, 0.47, 2.1)
    .straight(12, { width: endWidth(12, 2.1) })
    .finish("spiral", 4, 0.1, 108);
  hole.arms = [0, Math.PI].map((side) => ({
    pivot: new Vector3(0, -9, -11.3),
    side,
    length: 1.75,
    spinner: true,
  }));
  return hole;
}

export interface Arm {
  pivot: Vector3;
  length: number;
  side: number;
  spinner?: boolean;
}

// Phase starts with the dart. A replay, the dotted guide and a live shot
// see the same surface velocity, independent of the display frame rate.
export function armAngle(arm: Arm, t: number) {
  if (arm.spinner) return arm.side + 2.45 * t;
  const swing = 0.53 * Math.sin(7 * t - 1.15);
  return arm.side < 0 ? swing : Math.PI - swing;
}

function pinball() {
  const hole = new CourseBuilder()
    .straight(34, {
      height: (d) => -1.7 * ease((d - 3) / 5) - 1.55 * ease((d - 21) / 5),
      width: (d) =>
        2.75 -
        flare(d) +
        3.7 * ease((d - 3) / 6) -
        2.65 * ease((d - 21) / 6) -
        flare(34 - d),
    })
    .post(-2.2, -1.7, -8, 0.84)
    .post(2.2, -1.7, -8, 0.84)
    .post(-4.9, -1.7, -11, 0.68)
    .post(4.9, -1.7, -11, 0.68)
    .post(-0.74, -1.7, -12.1, 0.92)
    .post(2, -1.7, -14.5, 0.75)
    .post(-3.55, -1.7, -15.4, 0.82)
    .post(0.7, -1.7, -19, 0.78)
    .finish("pinball", 4, 0, -72);
  hole.table = "cyclone";
  hole.arms = [-1, 1].map((side) => ({
    pivot: new Vector3(side * 4.85, -1.7, -18),
    side,
    length: 3.72,
  }));
  return hole;
}

export const skyIslands = [windmill(), jump(), loop(), spiral(), pinball()];

export interface Mover {
  axis?: Vector3;
  kind:
    | "foot"
    | "pony"
    | "phantom"
    | "clown"
    | "egg"
    | "stone"
    | "car"
    | "brick"
    | "duck"
    | "shot"
    | "barrel"
    | "tentacle"
    | "coin"
    | "mallow"
    | "teacup"
    | "scarab"
    | "boulder"
    | "drone"
    | "piston";
  origin: Vector3;
  radius: number;
  amplitude: number;
  speed: number;
  phase: number;
}
export interface Ride {
  kind:
    | "shell"
    | "stream"
    | "bird"
    | "crane"
    | "train"
    | "domino"
    | "magnet"
    | "ghost"
    | "swing"
    | "cannonball";
  path: Vector3[];
  seconds: number;
  exit: Vector3;
}
export interface Pad {
  ride?: Ride;
  kind:
    | "ride"
    | "spring"
    | "cannon"
    | "chest"
    | "surge"
    | "soda"
    | "sand"
    | "twister"
    | "turbo"
    | "magnet";
  origin: Vector3;
  radius: number;
}
// Both the collision solver and scene sample the same path from shot time.
export function moverAt(m: Mover, t: number, out: Vector3) {
  const a = m.phase + m.speed * t;
  out.copy(m.origin);
  if (m.axis) return out.addScaledVector(m.axis, m.amplitude * Math.sin(a));
  if (m.kind === "foot") {
    out.y += m.amplitude * Math.max(0, Math.sin(a));
    out.z += 0.84 * Math.cos(a);
  } else if (m.kind === "shot") {
    // Opposing cannons take turns. The shot skims the deck, then
    // rises at the opposite muzzle. Return its actual sphere centre.
    const pass = a / tau;
    const across = 1 - 2 * Math.abs((pass % 2) - 1);
    out.x += m.amplitude * across;
    out.y += m.radius + 0.6 * across ** 2;
  } else if (m.kind === "piston" || m.kind === "mallow")
    out.y += (m.amplitude * (1 + Math.sin(a))) / 2;
  else {
    out.x += m.amplitude * Math.sin(a);
    if (m.kind === "teacup" || m.kind === "pony") out.z += m.amplitude * Math.cos(a);
  }
  return out;
}

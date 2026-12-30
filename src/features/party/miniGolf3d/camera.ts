import { Box3, PerspectiveCamera, type Vector3 } from "three/webgpu";
import { clamp, mix } from "../miniGolf/courses";
import { type Stroke } from "../miniGolf/physics";
import { type Play } from "../miniGolf/session";
import type { Putt } from "../miniGolf/putting";
import { at, closestSection, radius, type SkyHole } from "./courses";
import { puttFraction } from "./aim";

import { v } from "./art";

export interface RoundView {
  mode: "play" | "overview";
  transition: "intro" | "handoff" | null;
  arrive: () => void;
  frame?: HTMLElement;
  labels?: HTMLElement;
  hole: SkyHole;
  pos: Vector3;
  colour: string;
  sunk: boolean;
  aim: Stroke | null;
  putt?: Putt<Vector3> | null;
  play: Play<Vector3> | null;
  speed: number;
  others: { pos: Vector3; color: string }[];
}
export type View = { mode: "menu"; hole: SkyHole } | RoundView;

function ease(x: number) {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
}

function preview(hole: SkyHole, aspect: number, time: number) {
  const wide = aspect > 1.15;
  const centre =
    {
      valley: v(-3, 4.7, -9),
      eggs: v(6, 1, -10),
      fossils: v(-7, -0.5, -11),
      rex: v(-6, 1.48, -12),
      extinction: v(0, 2.1, -19),
      blocktown: v(-5, 2, -10),
      railway: v(8, 1.3, -13),
      turbo: v(3, 3, -11),
      domino: v(-2, 1, -16),
      carousel: v(0, 2, -10),
      striker: v(-2, 1, -11),
      haunt: v(2, 1, -10),
      coaster: v(2, 3, -12),
      circus: v(0, 2, -18),
      arcade: v(0, 0, -18),
      cove: v(0, 1.75, -11),
      treasure: v(-6, 0, -12),
      kraken: v(-5, 1.45, -13),
      wreck: v(1, 1, -11),
      mill: v(0, 2.7, -9.5),
      leap: v(0, 0.6, -11.2),
      loop: v(2.15, 2.75, -11),
      spiral: v(6.6, -3.2, -8),
      pinball: v(0, -1.6, -13),
    }[hole.name] ??
    hole.route[Math.floor(hole.route.length * 0.43)].centre.clone().add(v(0, 0.7));
  const heading =
    ({
      valley: 0.42,
      eggs: -0.24,
      fossils: -0.55,
      rex: 0.41,
      extinction: -0.22,
      blocktown: 0.55,
      railway: -1.04,
      turbo: -0.71,
      domino: 0.69,
      carousel: -0.52,
      striker: 0.51,
      haunt: -0.48,
      coaster: -0.75,
      circus: 0.38,
      arcade: -0.55,
      treasure: -0.35,
      kraken: 0.53,
      mill: -0.48,
      leap: -0.66,
      loop: -0.95,
      spiral: -0.69,
      pinball: -0.85,
    }[hole.name] ?? (hole.heading > 0 ? -0.8 : 0.8)) +
    0.075 * Math.sin(time * 0.13);
  const size =
    hole.world === "jurassic" || hole.world === "carnival"
      ? hole.table
        ? 35
        : 26
      : hole.name === "railway"
        ? 28
        : hole.name === "spiral"
          ? 27
          : hole.table
            ? 26
            : hole.world === "sky"
              ? 19
              : 22;
  const distance = size * (wide ? 0.88 : Math.max(1.05, 0.87 / aspect));
  const eye = centre
    .clone()
    .add(
      v(
        Math.sin(heading),
        hole.name === "spiral" ? 0.78 : hole.world === "sky" ? 0.38 : 0.64,
        Math.cos(heading),
      ).multiplyScalar(distance),
    );
  if (wide) {
    // Leave room for the title and start button on the left.
    const delta = v(Math.cos(heading), 0, -Math.sin(heading)).multiplyScalar(
      -distance * aspect * 0.174,
    );
    centre.add(delta);
    eye.add(delta);
  } else centre.y -= distance * 0.045;
  return { eye, target: centre, fov: 47 };
}

interface Pose {
  eye: Vector3;
  target: Vector3;
  fov: number;
}

// Include both rails and the flag. Keep the samples in world space so the
// tighter putting view can be fitted without rebuilding a mesh each frame.
const footprints = new WeakMap<SkyHole, { whole: Vector3[]; green: Vector3[] }>();
function footprint(h: SkyHole) {
  const cached = footprints.get(h);
  if (cached) return cached;
  const green: Vector3[] = [];
  const whole: Vector3[] = [];
  const end = h.route.at(-1).s;
  for (const s of h.route) {
    for (const side of [-1, 1]) {
      const edge = at(s, side * (s.width + 0.45), 0.52);
      whole.push(edge);
      if (end - s.s <= 9) green.push(edge);
    }
  }
  const flag = h.cup.clone().add(v(0, 2.7));
  whole.push(flag);
  green.push(flag);
  if (h.name === "mill") whole.push(v(0, 10, -9.5));
  const result = { whole, green };
  footprints.set(h, result);
  return result;
}

function boom(h: SkyHole, pitch: number) {
  return v(
    -Math.sin(h.heading) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(h.heading) * Math.cos(pitch),
  );
}

// Solve the perspective frustum inequalities for the minimum camera
// distance. The near side of a bank takes more space than the far side.
function fit(
  h: SkyHole,
  points: Vector3[],
  centre: Vector3,
  axis: Vector3,
  aspect: number,
  fov: number,
  horizontal: number,
  vertical: number,
) {
  const right = v(Math.cos(h.heading), 0, Math.sin(h.heading));
  const up = v().crossVectors(axis, right);
  const half = Math.tan((fov * Math.PI) / 360);
  const delta = v();
  let distance = 0;
  for (const point of points) {
    delta.subVectors(point, centre);
    const reach = Math.max(
      Math.abs(delta.dot(right)) / (horizontal * aspect),
      Math.abs(delta.dot(up)) / vertical,
    );
    distance = Math.max(distance, delta.dot(axis) + reach / half);
  }
  return distance;
}

function overhead(view: RoundView, aspect: number): Pose {
  const h = view.hole;
  const points = footprint(h).whole;
  const target = new Box3().setFromPoints(points).getCenter(v());
  const axis = boom(h, 1.14);
  const desktop = aspect > 1.3;
  const width = desktop ? 0.61 : 0.88;
  const distance = fit(h, points, target, axis, aspect, 49, width, desktop ? 0.73 : 0.84);
  return { eye: target.clone().addScaledVector(axis, distance), target, fov: 49 };
}

// Keep the compass fixed through banks and rebounds. Look a little way
// along the recorded flight so the rig leads even very fast shots.
function follow(view: RoundView, p: Vector3, aspect: number, ahead: Vector3) {
  const h = view.hole;
  if (view.putt) {
    // Look straight down on the green so equal distances along either
    // board axis give equal rolls, including on wide and portrait screens.
    const target = view.putt.start.clone();
    target.y = h.cup.y - radius;
    const fov = 40;
    const half = Math.tan((fov * Math.PI) / 360);
    const distance = view.putt.radius / (2 * puttFraction * Math.min(1, aspect) * half);
    return { eye: target.clone().setY(target.y + distance), target, fov };
  }
  const section = closestSection(h, p);
  const remaining = h.route.at(-1).s - section.s;
  const near = ease((14 - remaining) / 6);
  const next = h.route.find((s) => s.s >= section.s + 8)?.centre ?? h.cup;
  const target = p.clone().lerp(next, 0.42).lerp(p.clone().lerp(h.cup, 0.48), near);
  if (view.play?.stroke.power) {
    const start = view.play.flight.frames[0];
    target.lerp(p.clone().lerp(ahead, 0.68), ease(p.distanceTo(start) / 4));
  }
  const loop =
    h.name === "loop" || h.name === "turbo" || h.name === "coaster"
      ? ease((section.s - 3) / 8) * ease((42 - section.s) / 8)
      : 0;
  if (loop) target.lerp(v(2.3, 3.25, -11), 0.7 * loop);
  const spiral =
    h.name === "spiral" ? ease((section.s - 3) / 6) * ease((remaining - 6) / 6) : 0;
  const table = h.table ? 1 - near : 0;
  const pitch =
    mix(h.world === "sky" ? 0.76 : 0.84, 0.98, near) +
    table * 0.18 +
    spiral * 0.39 -
    loop * 0.25;
  const axis = boom(h, pitch);
  const scale = Math.max(1, 1.04 / aspect);
  let distance = (mix(16.6, 12.4, near) + loop * 2.7 + table * 3.2 + spiral * 2.5) * scale;
  if (near > 0) {
    // Leave space for a putt to run past the flag or bank off a side rail.
    const green = footprint(h).green;
    const centre = new Box3().setFromPoints(green).getCenter(v());
    centre.y = h.cup.y;
    target.lerp(centre, 0.68 * near);
    const required = fit(
      h,
      green,
      target,
      axis,
      aspect,
      54,
      aspect > 1.3 ? 0.63 : 0.9,
      0.84,
    );
    distance = mix(distance, Math.max(distance, required), near);
  }
  const eye = target.clone().addScaledVector(axis, distance);
  return { eye, target, fov: 54 };
}

function blend(from: Pose, to: Pose, t: number): Pose {
  return {
    eye: from.eye.clone().lerp(to.eye, t),
    target: from.target.clone().lerp(to.target, t),
    fov: mix(from.fov, to.fov, t),
  };
}

// The rail samples are denser on bends and have gaps at jumps. Travel in
// distance along the course so the speed stays even through both.
function coursePoint(h: SkyHole, distance: number) {
  const route = h.route;
  const i = route.findIndex((s) => s.s >= distance);
  if (i === 0) return route[0].centre.clone();
  if (i < 0) return route.at(-1).centre.clone();
  const a = route[i - 1],
    b = route[i];
  return a.centre.clone().lerp(b.centre, (distance - a.s) / (b.s - a.s));
}

export function introTiming(h: SkyHole) {
  const flight = clamp(h.route.at(-1).s / 11, 3.1, 5.4);
  const overview = flight + 1.15;
  const descent = overview + 1.25;
  return { flight, overview, descent, end: descent + 1.1 };
}

function flyover(h: SkyHole, aspect: number, t: number): Pose {
  const start = closestSection(h, h.path[0]).s;
  const end = closestSection(h, h.cup).s;
  // Short ease-in and ease-out, with a steady cruise between them.
  const ramp = 0.17;
  const travel =
    t < ramp
      ? (t * t) / (2 * ramp)
      : t > 1 - ramp
        ? 1 - ramp - (1 - t) ** 2 / (2 * ramp)
        : t - ramp / 2;
  const distance = mix(start, end, travel / (1 - ramp));
  const target = v();
  for (const offset of [-3, -1.5, 0, 1.5, 3]) {
    target.add(coursePoint(h, distance + offset));
  }
  target
    .multiplyScalar(0.2)
    .lerp(h.path[0], ease(1 - t * 6))
    .lerp(h.cup, ease(6 * t - 5));
  target.y += 0.65;
  const loop =
    h.name === "loop" || h.name === "turbo" || h.name === "coaster"
      ? ease((distance - 4) / 8) * ease((43 - distance) / 9)
      : 0;
  if (loop) target.lerp(v(2.3, 3.3, -11), loop * 0.72);
  const spiral =
    h.name === "spiral" ? ease((distance - 4) / 7) * ease((end - distance) / 8) : 0;
  const pitch = 0.75 + 0.12 * Math.sin(t * Math.PI) + 0.3 * spiral - 0.46 * loop;
  const range =
    (13.6 + (h.table ? 4 : 0) + loop * 3.5 + spiral * 2) * Math.max(1, 1.05 / aspect);
  return { target, eye: target.clone().addScaledVector(boom(h, pitch), range), fov: 54 };
}

// Pull straight out of the outgoing view, glide over the two lies and
// descend along the incoming view. The camera never spins on a handoff.
function handoff(from: Pose, to: Pose, t: number): Pose {
  const span = from.target.distanceTo(to.target);
  const height =
    Math.max(from.eye.distanceTo(from.target), to.eye.distanceTo(to.target)) +
    6 +
    span * 0.43;
  const lift = (pose: Pose) => {
    const axis = pose.eye
      .clone()
      .sub(pose.target)
      .normalize()
      .lerp(v(0, 1), 0.43)
      .normalize();
    return { ...pose, eye: pose.target.clone().addScaledVector(axis, height) };
  };
  const travel = ease((t - 0.18) / 0.64);
  const arc = blend(lift(from), lift(to), travel);
  const local = blend(from, to, travel);
  return blend(local, arc, ease(t / 0.37) * ease((1 - t) / 0.37));
}

export function createCamera() {
  const camera = new PerspectiveCamera(55, 1, 0.055, 240);
  const look = v();
  let active: View["mode"];
  let moving: RoundView["transition"] = null;
  let began = 0;
  let departure: Pose;
  let fixedPutt: RoundView["putt"];
  let fixedAspect = 0;
  return {
    camera,
    focus: look,
    update(
      view: View,
      p: Vector3,
      ahead: Vector3,
      time: number,
      dt: number,
      reduced: boolean,
    ) {
      const mode = view.mode;
      // The ball can roll without moving the putting camera. Reuse its
      // pose until the next lie, a camera move or a change of aspect.
      const putt = mode === "play" && !view.transition ? view.putt : null;
      if (putt && fixedPutt === putt && fixedAspect === camera.aspect) return;
      fixedPutt = putt;
      fixedAspect = camera.aspect;
      let next =
        mode === "menu"
          ? preview(view.hole, camera.aspect, time)
          : mode === "overview"
            ? overhead(view, camera.aspect)
            : follow(view, p, camera.aspect, ahead);
      const transition = mode === "play" ? view.transition : null;
      const putting = mode === "play" && !!view.putt;
      const snap =
        !active || reduced || mode !== active || !!moving || !!transition || putting;
      if (transition !== moving) {
        moving = transition;
        began = time;
        departure = { eye: camera.position.clone(), target: look.clone(), fov: camera.fov };
      }
      if (mode === "play" && transition) {
        const elapsed = time - began;
        if (reduced) view.arrive();
        else if (transition === "handoff") {
          if (elapsed >= 1.6) view.arrive();
          else next = handoff(departure, next, elapsed / 1.6);
        } else {
          const { flight, overview, descent, end } = introTiming(view.hole);
          if (elapsed >= end) view.arrive();
          else if (elapsed < flight)
            next = flyover(view.hole, camera.aspect, elapsed / flight);
          else {
            const wide = overhead(view, camera.aspect);
            if (elapsed < overview)
              next = blend(
                flyover(view.hole, camera.aspect, 1),
                wide,
                ease((elapsed - flight) / (overview - flight)),
              );
            else next = blend(wide, next, ease((elapsed - descent) / (end - descent)));
          }
        }
      }
      active = mode;
      const k = snap ? 1 : 1 - Math.exp(-dt * (mode === "play" ? 8.1 : 5));
      camera.position.lerp(next.eye, k);
      look.lerp(next.target, k);
      camera.fov = mix(camera.fov, next.fov, k);
      // Looking straight down needs an explicit up vector. Keep 20 aligned
      // with the same course heading as in the normal chase camera.
      if (putting || transition === "handoff")
        camera.up.set(Math.sin(view.hole.heading), 0, -Math.cos(view.hole.heading));
      else camera.up.set(0, 1, 0);
      camera.lookAt(look);
      camera.updateProjectionMatrix();
    },
  };
}

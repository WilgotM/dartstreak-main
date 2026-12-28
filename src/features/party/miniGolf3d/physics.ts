import { Vector3 } from "three/webgpu";
import { clamp } from "../miniGolf/courses";
import { rangeFor, type Flight, type Impact, type Stroke } from "../miniGolf/physics";
import {
  moverAt,
  armAngle,
  bowlDepth,
  bowlRadius,
  depression,
  closestSection,
  cupRadius,
  radius,
  up,
  type SkyHole,
} from "./courses";
import { assistedLaunch, shotScale } from "./aim";
import { ridePoint } from "./rides";
import { contacts } from "./collisions";

export interface SkyFlight extends Flight {
  frames: Vector3[];
  end: Vector3;
  lost: boolean;
}

// World units, seconds. A full drive covers 31 units of level turf.
// The fastest launch advances less than a ball radius per substep.
const gravity = 19.6;
const resistance = 4.8;
const dt = 1 / 240;

export function simulate(
  hole: SkyHole,
  start: Vector3,
  shot: Stroke,
  record = true,
): SkyFlight {
  const frames = record ? [start] : [];
  const impacts: Impact[] = [];
  if (!shot.power)
    return { frames, impacts, end: start, sunk: false, lost: false, duration: 320 };

  const p = start.clone();
  // Contacts are solved on the undeformed deck. Integrate the horizontal
  // component of gravity in the bowl and sample its height for playback.
  const surfacePoint = () => {
    const point = p.clone();
    point.y -= depression(hole, p);
    return point;
  };
  const floor = closestSection(hole, p);
  const launch = assistedLaunch(hole, start, shot);
  const angle = launch.angle + hole.heading;
  const velocity = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    .projectOnPlane(floor.normal)
    .normalize()
    .multiplyScalar(
      Math.sqrt(2 * resistance * rangeFor(launch.power) * shotScale(hole, start)),
    );
  const { ground, wall, sample } = contacts(hole);
  const n = new Vector3(),
    temp = new Vector3();
  const centre = new Vector3(),
    relative = new Vector3();
  const activated = new Set<number>();
  const support = start.clone();
  let elapsed = 0,
    air = 0,
    still = 0,
    stationary = 0;
  let spring = false,
    boosted = false,
    lastKick = -1,
    overCup = false;
  function hit(kind: Impact["kind"], feature?: number) {
    if (!record) return;
    const at = elapsed * 1000;
    const last = impacts.at(-1);
    if (last?.kind === kind && at - last.at < 85) return;
    impacts.push({ kind, at, x: p.x, y: p.y, feature });
  }
  function bounce(normal: Vector3, elasticity: number) {
    const closing = -velocity.dot(normal);
    if (closing > 0) velocity.addScaledVector(normal, closing * (1 + elasticity));
    return closing;
  }

  simulation: for (let step = 1; step <= 3000; step++) {
    elapsed = step * dt;
    velocity.y -= gravity * dt;
    p.addScaledVector(velocity, dt);
    if (p.y < hole.floor) break;
    for (const m of hole.movers) {
      moverAt(m, elapsed, centre);
      n.subVectors(p, centre);
      if (m.kind !== "shot") {
        if (p.y + radius < centre.y || p.y > centre.y + 1.4 + radius) continue;
        n.y = 0;
      }
      const distance = n.length();
      if (distance >= radius + m.radius) continue;
      if (distance < 1e-6) n.set(0, 0, -1);
      n.normalize();
      // Collide in the moving obstacle's rest frame. If a press lowers
      // onto the ball the bevel sends it out to the nearest free edge.
      moverAt(m, elapsed - dt, relative)
        .sub(centre)
        .multiplyScalar(-1 / dt);
      const closing = relative.sub(velocity).dot(n);
      p.addScaledVector(n, m.radius + radius - distance);
      if (closing > 0) {
        velocity.addScaledVector(n, closing * 1.77).clampLength(0, 20);
        if (closing > 0.25) hit(m.kind === "boulder" ? "rock" : "bumper");
      }
    }
    sample(p);
    for (const post of hole.posts) {
      if (p.y < post.centre.y || p.y > post.centre.y + post.height + radius) continue;
      n.subVectors(p, post.centre).setY(0);
      const d = n.length();
      if (d >= post.radius + radius) continue;
      n.normalize();
      p.addScaledVector(n, post.radius + radius - d);
      const bumper = post.kind === "bumper";
      if (bounce(n, bumper ? 0.96 : 0.72) > 0.15) {
        hit(bumper ? "bumper" : "rail");
        if (bumper && elapsed < 6 && elapsed - lastKick > 0.14) {
          velocity.addScaledVector(n, hole.table ? 5.2 : 2.2).clampLength(0, 21);
          lastKick = elapsed;
        }
      }
    }
    for (const arm of hole.arms) {
      if (p.y < arm.pivot.y || p.y > arm.pivot.y + 0.58) continue;
      const a = armAngle(arm, elapsed);
      const dir = temp.set(Math.cos(a), 0, -Math.sin(a));
      const along = clamp(n.subVectors(p, arm.pivot).dot(dir), 0, arm.length);
      n.setY(0).addScaledVector(dir, -along);
      const d = n.length();
      if (d > radius + 0.23) continue;
      if (d < 1e-7) n.set(0, 0, -1);
      n.normalize();
      p.addScaledVector(n, radius + 0.23 - d);
      const omega = (a - armAngle(arm, elapsed - dt)) / dt;
      const armSpeed = omega * along * (-Math.sin(a) * n.x - Math.cos(a) * n.z);
      const closing = armSpeed - velocity.dot(n);
      if (closing > 0) {
        velocity.addScaledVector(n, 1.82 * closing).clampLength(0, 21);
        if (closing > 0.25) hit(arm.spinner ? "spinner" : "sling");
      }
    }
    if (wall.section) {
      wall.resolve(p);
      if (bounce(wall.normal, 0.74) > 0.6) hit("rail");
    }
    let rolling = false;
    const s = ground.section;
    if (s) {
      ground.resolve(p);
      const normal = ground.normal;
      const incoming = -velocity.dot(normal);
      const landing = air > 0.055 && incoming > 1.8;
      if (
        hole.name === "leap" &&
        !spring &&
        Math.hypot(p.x, p.z + 16) < 1.55 &&
        velocity.z < -0.5 &&
        incoming > 0
      ) {
        spring = true;
        velocity.y = 6.9;
        velocity.z = Math.min(-9, velocity.z - 1.6);
        hit("sling");
      } else if (landing) {
        bounce(normal, 0.29);
        velocity.multiplyScalar(0.9);
        hit("rock");
      } else if (incoming > -0.02) {
        bounce(normal, 0);
        rolling = normal.dot(s.normal) > 0.55;
      }
    }
    if (rolling) {
      air = 0;
      for (const [index, pad] of hole.pads.entries()) {
        relative.subVectors(pad.origin, p).setY(0);
        const distance = relative.length();
        if (distance > pad.radius || Math.abs(pad.origin.y - p.y) > 0.6) continue;
        const first = !activated.has(index);
        if (first) activated.add(index);
        if (pad.ride && first && velocity.dot(s.forward) > 0) {
          // Carry a captured ball along the same spline as the animated prop.
          // Keep the 240 Hz clock and 60 Hz replay grid aligned on release.
          const ride = pad.ride,
            ticks = Math.round(ride.seconds / dt);
          hit(
            ride.kind === "cannonball"
              ? "cannon"
              : ride.kind === "train"
                ? "train"
                : ride.kind === "domino"
                  ? "domino"
                  : "vortex",
            index,
          );
          if (record) {
            for (let i = 4 - (step % 4); i <= ticks; i += 4) {
              const u = i / ticks;
              const point = ridePoint(ride, u, new Vector3());
              if (u < 0.11) point.lerp(p, 1 - u / 0.11);
              frames.push(point);
            }
          }
          step += ticks;
          const offset = p.x - pad.origin.x;
          p.copy(ride.path.at(-1));
          velocity.copy(ride.exit);
          // Keep the player's entry line on release. A glancing grab
          // still completes the ride, but needs a more considered putt.
          const deflection = offset / pad.radius;
          velocity.applyAxisAngle(up, deflection * 0.33);
          velocity.multiplyScalar(1 - 0.17 * deflection ** 2);
          support.copy(p);
          still = stationary = air = 0;
          continue simulation;
        } else if (pad.kind === "spring" && first && velocity.dot(s.forward) > 0) {
          velocity.set(-p.x * 0.61, 8.4, -12);
          hit(hole.name === "striker" ? "bell" : "sling", index);
        } else if (pad.kind === "sand") {
          if (first) hit("sand");
          velocity.multiplyScalar(Math.exp(-dt * 1.35));
        } else if (pad.kind === "magnet" || pad.kind === "twister") {
          if (first) hit("vortex");
          const strength = Math.sin((Math.PI * distance) / pad.radius);
          relative.normalize();
          if (pad.kind === "twister") {
            relative.applyAxisAngle(up, Math.sign(pad.origin.x) * 1.25);
            velocity.addScaledVector(s.forward, 5 * dt);
          }
          velocity.addScaledVector(relative, dt * strength * 22).clampLength(0, 20);
        } else if (!pad.ride && first && velocity.dot(s.forward) > 0) {
          if (pad.kind === "cannon" || pad.kind === "chest" || pad.kind === "surge") {
            // Solve the ballistic arc to the landing zone, preserving some of
            // the entry offset. Side shots can still bypass the launcher.
            const chest = pad.kind === "chest";
            const surf = pad.kind === "surge";
            const flight = surf ? 1.03 : chest ? 1.65 : 1.52;
            const x = chest ? -14 : surf ? p.x * 0.53 : 0;
            const y = chest ? -3.8 : surf ? -1.5 : hole.table ? -2.9 : -2.2;
            const z = chest ? -4 : surf ? -16.3 : hole.table ? -31 : -22;
            velocity.set(
              (x - p.x) / flight,
              (y + radius - p.y) / flight + (gravity * flight) / 2,
              (z - p.z) / flight,
            );
            hit(chest ? "vortex" : surf ? "sling" : "cannon");
          } else if (pad.kind === "soda") {
            velocity.z = Math.min(-12, velocity.z);
            velocity.x = velocity.x * 0.58 - p.x * 0.7;
            velocity.y = 8.7;
            hit("sling");
          } else {
            velocity.lerp(s.forward.clone().multiplyScalar(14.8), 0.94);
            hit("belt");
          }
        }
      }
      const speed = velocity.length();
      const toCup = temp.subVectors(hole.cup, p);
      const d = toCup.length();
      const inBowl = d < bowlRadius;
      const drag = inBowl
        ? 3.3
        : s.surface === "loop"
          ? 0.78
          : s.surface === "slide"
            ? 2.1
            : resistance;
      velocity.setLength(Math.max(0, speed - drag * dt));

      // Arrow strips provide one powered impulse per dart. A weak shot
      // that never reaches them, or one rolling back, gets no free lift.
      if (s.surface === "boost" && !boosted && velocity.dot(s.forward) > 0.4) {
        boosted = true;
        const across = temp.subVectors(p, s.centre).dot(s.right);
        const drive = 19.3 + Math.min(1.7, speed * 0.12);
        velocity
          .copy(s.forward)
          .multiplyScalar(drive)
          .addScaledVector(s.right, -across * 0.75);
        hit("belt");
      }
      if (inBowl && d > cupRadius) {
        const slope = bowlDepth / (bowlRadius - cupRadius - 0.18);
        velocity.addScaledVector(toCup, (gravity * slope * dt) / (d * (1 + slope * slope)));
      }
      if (d < cupRadius) {
        const chord = toCup.dot(velocity) / Math.max(0.001, speed);
        const capture = 5.65 + 1.15 * clamp(chord / cupRadius, 0, 1);
        if (speed < 1 || (!overCup && speed <= capture)) {
          const from = surfacePoint();
          for (let i = 1; i <= 14; i++) {
            const t = i / 14;
            p.lerpVectors(from, hole.cup, Math.min(1, t * 1.4));
            p.y -= bowlDepth * Math.min(1, t * 1.4) + 0.45 * t * t;
            if (record) frames.push(p.clone());
          }
          elapsed += 14 / 60;
          hit("cup");
          return {
            frames,
            impacts,
            end: hole.cup,
            sunk: true,
            lost: false,
            duration: elapsed * 1000,
          };
        }
        if (!overCup) {
          hit("skip");
          velocity.addScaledVector(up, 1.48);
        }
        overCup = true;
      } else overCup = false;

      // Static friction holds a stopped ball on shallow slopes. Wait a
      // few ticks to distinguish rest from the apex of a failed climb.
      still = velocity.lengthSq() < 0.035 ** 2 && ground.normal.y > 0.965 ? still + 1 : 0;
      // On a bank the rail can support the ball even when the turf alone
      // cannot. Check displacement, not just the instantaneous normal force.
      if (support.distanceToSquared(p) > 0.014 ** 2) {
        stationary = 0;
        support.copy(p);
      }
      if (
        (!inBowl && (still >= 6 || ++stationary >= 48)) ||
        (!inBowl && elapsed >= 10) ||
        elapsed >= 12
      ) {
        if (record) frames.push(p);
        return {
          frames,
          impacts,
          end: p,
          sunk: false,
          lost: false,
          duration: Math.max(160, elapsed * 1000),
        };
      }
    } else {
      still = stationary = 0;
      air += dt;
    }
    if (record && step % 4 === 0) frames.push(surfacePoint());
  }
  // An out-of-bounds shot costs one dart. Replay shows the fall, then the
  // next shot starts at the last playable lie, including after correction.
  if (record) frames.push(p);
  return { frames, impacts, end: start, sunk: false, lost: true, duration: elapsed * 1000 };
}

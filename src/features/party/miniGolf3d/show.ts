import { Group, Quaternion, type Object3D, type Scene, type Vector3 } from "three/webgpu";
import { Batch, v, tau } from "./art";
import { at, ease, moverAt, type SkyHole, type Ride, type Mover } from "./courses";
import type { View } from "./camera";
import { ridePoint } from "./rides";

export const pi = Math.PI;
export const yaw = (a: number) => new Quaternion().setFromAxisAngle(v(0, 1), a);
export const tilt = (a: number) => new Quaternion().setFromAxisAngle(v(0, 0, 1), a);
export const pitch = (a: number) => new Quaternion().setFromAxisAngle(v(1), a);
export const cream = "#fff5ce",
  ink = "#202140",
  gold = "#ffc634",
  red = "#f63951",
  aqua = "#19c9d6";
export function mount(parent: Object3D, b: Batch, p = v(), shadow = false) {
  const mesh = b.build(shadow);
  mesh.position.copy(p);
  parent.add(mesh);
  return mesh;
}
export function assembly(parent: Object3D, p = v()) {
  const g = new Group();
  g.position.copy(p);
  parent.add(g);
  return g;
}
export function circle(b: Batch, p: Vector3, r: number, c: string, count = 14) {
  for (let j = 0; j < count; j++) {
    const a = (tau * j) / count;
    b.add(
      "cylinder",
      j % 2 ? c : cream,
      p.clone().add(v(r * Math.sin(a), 0.024, r * Math.cos(a))),
      v(0.092, 0.04, 0.092),
    );
  }
}
export type Tick = (t: number, phase: number, ball: Vector3, view: View) => void;
export function show(scene: Scene, h: SkyHole) {
  const b = new Batch(),
    ticks: Tick[] = [];
  const floor = h.floor + 1.3;
  const side = Math.sign(h.heading);
  function actors(make: (b: Batch, m: Mover) => void) {
    for (const m of h.movers) {
      const parts = new Batch();
      make(parts, m);
      const mesh = mount(scene, parts);
      const heading = m.axis ? Math.atan2(-m.axis.z, m.axis.x) : 0;
      mesh.rotation.y = heading;
      const shade = new Batch();
      shade.add(
        "petal",
        h.world === "toybox" ? "#377ca4" : "#408830",
        v(),
        v(m.radius, 0.012, m.radius * 0.88),
      );
      const shadow = mount(scene, shade);
      ticks.push((t, phase) => {
        moverAt(m, phase, mesh.position);
        shadow.position.copy(mesh.position);
        shadow.position.y = m.origin.y + 0.012;
        if (m.kind === "foot") shadow.scale.setScalar(1 - 0.17 * mesh.position.y);
        if (m.kind === "egg" || m.kind === "stone") {
          mesh.position.y += m.radius;
          mesh.rotation.z = (-m.amplitude * Math.sin(m.phase + phase * m.speed)) / m.radius;
        }
        if (m.kind === "pony") mesh.rotation.y = m.phase + phase * m.speed;
        if (m.kind === "duck") mesh.rotation.y = heading + Math.sin(t * 3) * 0.65;
      });
    }
  }
  function transport(make: (g: Group, r: Ride) => void) {
    h.pads.forEach(({ ride, origin, radius }, i) => {
      if (!ride || ride.kind === "domino" || ride.kind === "stream") return;
      const g = assembly(scene);

      circle(b, v(origin.x, origin.y - 0.15, origin.z), radius, gold);
      const ahead = v();
      ticks.push((t, phase, ball, view) => {
        const hit =
          view.mode === "play"
            ? view.play?.flight.impacts.find((hit) => hit.feature === i)
            : null;
        const age = hit ? phase - hit.at / 1000 : -1;
        const preview = view.mode === "menu";
        const u = preview
          ? ease(((t % (ride.seconds + 2)) - 0.7) / ride.seconds)
          : Math.max(0, Math.min(1, age / ride.seconds));
        const active = age >= 0 && age < ride.seconds;
        if (active) g.position.copy(ball);
        else ridePoint(ride, u, g.position);
        if (
          ride.kind === "train" ||
          ride.kind === "shell" ||
          ride.kind === "bird" ||
          ride.kind === "ghost" ||
          ride.kind === "swing"
        ) {
          ridePoint(ride, Math.min(1, u + 0.015), ahead);
          if (u < 1)
            g.rotation.y = Math.atan2(g.position.x - ahead.x, g.position.z - ahead.z);
        }
        const fade = preview
          ? ease((ride.seconds + 2 - (t % (ride.seconds + 2))) / 0.33) *
            ease((t % (ride.seconds + 2)) / 0.33)
          : 1 - ease((age - ride.seconds) / 0.32);
        g.scale.setScalar(fade);
        g.visible = fade > 0.001;
      });
      make(g, ride);
    });
  }
  function finish() {
    for (const strip of h.strips)
      for (let j = 0; j < strip.sections.length; j += 16) {
        const s = strip.sections[j];
        if (s.surface === "loop") continue;
        for (const dir of [-1, 1]) {
          const p = at(s, dir * (s.width + 0.19), -0.17);
          const low = v(p.x, floor - 0.2, p.z);
          b.rod(
            h.world === "toybox" || h.world === "carnival"
              ? dir === 1
                ? red
                : aqua
              : "#834729",
            low,
            p,
            0.38,
          );
          b.add("cylinder", gold, p.clone().add(v(0, -0.35)), v(0.43, 0.19, 0.43));
        }
      }
    scene.add(b.build(false));
    return (phase: number, time: number, view: View, ball: Vector3) => {
      for (const tick of ticks) tick(time, phase, ball, view);
    };
  }
  return { scene, b, side, floor, ticks, actors, transport, finish };
}
export type Stage = ReturnType<typeof show>;

import { Group, Quaternion, type Object3D, type Vector3 } from "three/webgpu";
import { Batch, tau, v } from "./art";
import { moverAt, type SkyHole } from "./courses";
import type { View } from "./camera";

const ink = "#231935",
  plum = "#87309a",
  coral = "#f35472",
  gold = "#ffc641",
  bone = "#fff2c7",
  oak = "#b35a2a",
  blue = "#18445b";
const zTurn = (a: number) => new Quaternion().setFromAxisAngle(v(0, 0, 1), a);
const xTurn = (a: number) => new Quaternion().setFromAxisAngle(v(1), a);
const pi = Math.PI;

export function keg(b: Batch, p: Vector3, r: number, powder = false) {
  for (const [h, w, d, c] of [
    [0.5, 0.96, 0.78, powder ? "#ce333b" : oak],
    [0.12, 0.91, 0.2, oak],
    [0.88, 0.91, 0.21, oak],
    [0.21, 1, 0.13, ink],
    [0.79, 1, 0.13, ink],
    [0.99, 0.81, 0.04, gold],
    [1.02, 0.68, 0.03, powder ? ink : "#7c3323"],
  ] as const) {
    b.add("cylinder", c, p.clone().add(v(0, h * r)), v(w * r, d * r, w * r));
  }
  if (powder) {
    for (const side of [-1, 1])
      b.rod(
        bone,
        p.clone().add(v(-0.38 * r, 1.055 * r, 0.38 * r * side)),
        p.clone().add(v(0.38 * r, 1.055 * r, -0.38 * r * side)),
        0.09,
        false,
      );
  }
}
export function flipper(length: number) {
  const b = new Batch();
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    b.add(
      "petal",
      i % 2 ? "#bb337a" : "#aa2576",
      v(u * length, 0.24),
      v(0.39, 0.29 - u * 0.1, 0.33 - u * 0.12),
    );
    b.add(
      "cylinder",
      "#ff98a7",
      v(length * u, 0.5 - 0.086 * u),
      v(0.17 - u * 0.04, 0.092, 0.17 - u * 0.04),
    );
    b.add(
      "cylinder",
      plum,
      v(length * u, 0.55 - 0.086 * u),
      v(0.09 - u * 0.03, 0.03, 0.09 - u * 0.03),
    );
  }
  b.add("cylinder", gold, v(0, 0.27), v(0.46, 0.61, 0.46));
  b.add("cylinder", ink, v(0, 0.6), v(0.29, 0.09, 0.29));
  return b.build();
}

function curl(b: Batch, r: number) {
  // A tapered crook with twin rows of suckers.
  for (let i = 0; i <= 16; i++) {
    const t = i / 16,
      a = t * t * 4.45,
      w = r * (1 - 0.82 * t),
      x = r * (1 - Math.cos(a)),
      y = r * (2.5 * t + Math.sin(a));
    b.add("petal", i % 3 ? "#a53083" : "#af328f", v(x, y, 0), v(w, w * 1.17, w));
    for (const s of [-1, 1])
      b.add(
        "petal",
        "#ff8c9a",
        v(x + s * w * 0.36, y, w * 0.89),
        v(w * 0.24, w * 0.19, w * 0.15),
      );
  }
}
export function monster(group: Object3D, h: SkyHole, boat: Object3D) {
  const b = new Batch();
  b.add("orb", plum, v(), v(3.35, 3.8, 3.15));
  b.add("bush", plum, v(0, -3.66, -0.52), v(3.04, 3.84, 2.77));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      b.add(
        "petal",
        coral,
        v(side * (2.5 + 0.24 * Math.cos(i)), 1.6 - i * 0.65, 1.56),
        v(0.31, 0.27, 0.25),
      );
    }
    const x = 1.28 * side;
    b.add("orb", ink, v(x, 0.26, 2.52), v(1.14, 1.26, 0.68));
    b.add("orb", gold, v(x, 0.19, 2.73), v(1.04, 1.1, 0.68));
    b.add("orb", ink, v(x * 0.88, 0.15, 3.21), v(0.43, 0.86, 0.27));
    b.add("orb", bone, v(x * 0.88 - 0.18, 0.58, 3.44), v(0.19, 0.21, 0.08));
    b.add("petal", ink, v(x, 1.19, 2.97), v(1.36, 0.27, 0.31), zTurn(side * 0.37));
    b.add("bush", ink, v(side * 2.15, 3.35), v(2.35, 0.76, 2.2), zTurn(side * 0.33));
    b.add("bush", gold, v(side * 2.24, 3.12), v(2.29, 0.75, 2.31), zTurn(side * 0.33));
  }
  b.add("bush", ink, v(0, 3.5), v(2.77, 1.95, 2.8));
  b.add("bush", bone, v(0, 3.97, 2.64), v(0.73, 0.65, 0.29));
  for (const s of [-1, 1]) {
    b.add("orb", ink, v(0.29 * s, 3.94, 2.89), v(0.18, 0.21, 0.09));
    b.add("box", bone, v(0, 3.16, 2.86), v(1.75, 0.15, 0.13), zTurn(s * 0.34));
  }
  b.add("orb", ink, v(0, -1.56, 2.43), v(1.62, 1.08, 0.54));
  for (let j = -2; j <= 2; j++)
    b.add(
      "cone",
      bone,
      v(0.51 * j, -1.12 + 0.05 * j * j, 2.96),
      v(0.26, 0.64, 0.26),
      xTurn(pi),
    );
  const head = b.build(false);
  const side = h.table ? 1 : -1;
  head.position.set(side * (h.table ? 12.4 : 10), 0, -13);
  head.rotation.y = -side * 1.27;
  group.add(head);
  const arms = [-1, 1].map((s) => {
    const batch = new Batch();
    curl(batch, 1.5);
    batch.add("taper", plum, v(0, -3), v(1.71, 6, 1.71));
    const mesh = batch.build(false);
    mesh.position.set(side * 9.5, -1, -13 + s * 6.6);
    mesh.rotation.y = -side * 1.3;
    group.add(mesh);
    return mesh;
  });
  if (!h.table) {
    // Parent the captured ship to the bend so it never drifts off the arm.
    const prize = boat.clone();
    prize.position.set(1.7, 4.1, 0);
    prize.rotation.set(0, -0.65, 0.1);
    prize.scale.setScalar(0.54);
    arms[1].add(prize);
  }
  const spray = new Batch();
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36;
    spray.add(
      "petal",
      i % 2 ? "#afffea" : "#ffffff",
      v(3.2 * Math.cos(a), 0, 3.2 * Math.sin(a)),
      v(0.59, 0.3, 0.52),
    );
  }
  const foam = spray.build(false);
  foam.position.copy(head.position);
  group.add(foam);
  return (time: number) => {
    foam.position.y = h.floor + 1.69;
    foam.scale.setScalar(1 + 0.11 * Math.sin(time * 2.88));
    head.position.y = 0.05 + 0.52 * Math.sin(time * 1.44);
    head.rotation.z = 0.085 * Math.cos(time);
    for (let i = 0; i < 2; i++) {
      arms[i].position.y = -1 + 1.6 * Math.sin(time * 1.7 + pi * i);
      arms[i].rotation.z = 0.34 * Math.sin(time * 1.47 + i);
    }
  };
}

function launcher(b: Batch, p: Vector3, target: Vector3) {
  const dir = target.clone().sub(p).normalize();
  const axle = v(-dir.z, 0, dir.x).normalize();
  b.add("box", oak, p.clone().add(v(0, 0.27)), v(1.45, 0.52, 1.55));
  for (const side of [-1, 1]) {
    const wheel = p
      .clone()
      .add(v(0, 0.49))
      .addScaledVector(axle, 0.72 * side);
    b.rod(oak, wheel, wheel.clone().addScaledVector(axle, side * 0.26), 0.53);
    b.rod(gold, wheel, wheel.clone().addScaledVector(axle, side * 0.31), 0.24);
  }
  const base = p.clone().add(v(0, 0.55));
  const end = base.clone().addScaledVector(dir, 1.9);
  b.rod(blue, base, end, 0.73);
  for (const d of [0.14, 0.59, 1.68])
    b.rod(
      gold,
      base.clone().addScaledVector(dir, d),
      base.clone().addScaledVector(dir, d + 0.18),
      0.8,
    );
  b.rod(ink, end, end.clone().addScaledVector(dir, 0.04), 0.56);
  return end;
}
function treasure(b: Batch, p: Vector3) {
  b.add("box", oak, p.clone().add(v(0, 0.38)), v(2.51, 0.76, 1.64));
  b.add("box", gold, p.clone().add(v(0, 0.79)), v(2.56, 0.12, 1.68));
  b.add("box", ink, p.clone().add(v(0, 0.87)), v(2.23, 0.08, 1.45));
  for (const x of [-1, 0, 1])
    b.add("box", gold, p.clone().add(v(x, 0.4, 0.82)), v(0.23, 0.82, 0.075));
  b.add("box", ink, p.clone().add(v(0, 0.55, 0.88)), v(0.12, 0.2, 0.08));
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39;
    b.add(
      "cylinder",
      i % 2 ? gold : "#ffde56",
      p.clone().add(v(Math.sin(a) * 0.95, 0.94 + 0.15 * Math.sin(i), Math.cos(a) * 0.58)),
      v(0.21, 0.105, 0.21),
      zTurn(i),
    );
  }
  const lid = new Batch();
  lid.add("box", oak, v(0, 0, 0.8), v(2.5, 0.42, 1.6));
  for (const i of [-1, 1]) lid.add("box", gold, v(i, 0, 0.8), v(0.19, 0.49, 1.67));
  const mesh = lid.build(false);
  mesh.position.copy(p).add(v(0, 0.93, -0.81));
  return mesh;
}

export function piracy(h: SkyHole, group: Group) {
  const b = new Batch();
  const moves = h.movers.map((m) => {
    const parts = new Batch();
    if (m.kind === "shot") {
      parts.add("orb", ink, v(), v(1, 1, 1));
      parts.add("petal", "#869da7", v(-0.35, 0.72, 0.54), v(0.23, 0.13, 0.24));
      for (const side of [-1, 1]) {
        const p = m.origin.clone().add(v(side * 5.9, -0.38));
        launcher(b, p, p.clone().add(v(-side * 4, 0.28)));
        b.add("box", oak, p.clone().add(v(0, -0.17)), v(2.65, 0.32, 2.9));
        for (const z of [-1, 1])
          b.rod(
            "#653327",
            p.clone().add(v(side * 0.6, 0, z)),
            p.clone().add(v(side * 0.6, -5, z)),
            0.22,
          );
      }
    } else if (m.kind === "barrel") {
      keg(parts, v(0, -0.5), 1);
    } else if (m.kind === "coin") {
      parts.add("cylinder", "#f49017", v(), v(1, 0.32, 1), xTurn(pi / 2));
      parts.add("cylinder", gold, v(), v(0.83, 0.37, 0.83), xTurn(pi / 2));
      parts.add("box", bone, v(), v(0.7, 0.92, 0.4), zTurn(0.78));
    } else curl(parts, 1);
    const mesh = parts.build(false);
    mesh.scale.setScalar(m.radius);
    group.add(mesh);
    return (phase: number, time: number) => {
      moverAt(m, phase, mesh.position);
      if (m.kind === "barrel") {
        mesh.position.y += m.radius;
        mesh.rotation.x = pi / 2;
        mesh.rotation.y = -mesh.position.x / m.radius;
      } else if (m.kind === "coin") {
        mesh.position.y += m.radius;
        mesh.rotation.y = time * 2.7;
      } else if (m.kind === "tentacle") {
        mesh.rotation.y = -h.heading + 0.28 * Math.sin(time * 2);
      }
    };
  });
  const sparks = new Batch();
  if (h.table)
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10;
      sparks.add(
        "rock",
        i % 2 ? gold : bone,
        v(0.77 * Math.cos(a), (i % 3) * 0.27, 0.77 * Math.sin(a)),
        v(0.12, 0.21, 0.12),
        zTurn(a),
      );
    }
  const flash = h.table ? sparks.build(false) : null;
  if (flash) group.add(flash);
  const effects = h.pads.map((pad) => {
    const p = pad.origin;
    if (pad.kind === "surge") {
      for (let i = 0; i < 3; i++)
        for (const side of [-1, 1]) {
          const a = p.clone().add(v(0, 0.035, 1.5 - i * 1.33));
          b.rod(
            i % 2 ? "#00dfff" : "#f6fff9",
            a,
            a.clone().add(v(side * 3.35, 0, 1.1)),
            0.21,
            false,
          );
        }
      return;
    }
    const chest = pad.kind === "chest";
    const lid = chest ? treasure(b, p) : null;
    if (lid) group.add(lid);
    const end = chest ? p.clone().add(v(0, 1)) : launcher(b, p, v(0, p.y + 14, p.z - 16));
    const puff = new Batch();
    for (let i = 0; i < 15; i++) {
      const a = (tau * i) / 15;
      puff.add(
        chest ? "cylinder" : "bush",
        chest || i % 3 === 0 ? gold : bone,
        v(Math.cos(a), Math.sin(a * 3) * 0.65, Math.sin(a)),
        chest ? v(0.23, 0.085, 0.23) : v(0.46, 0.46, 0.46),
        zTurn(a),
      );
    }
    const burst = puff.build(false);
    group.add(burst);
    return (view: View, t: number, phase: number) => {
      const event =
        view.mode === "play"
          ? view.play?.flight.impacts.find(
              (hit) =>
                hit.kind === (chest ? "vortex" : "cannon") &&
                Math.abs(hit.x - p.x) < pad.radius + 0.01,
            )
          : null;
      const age = event ? phase - event.at / 1000 : -1;
      if (lid) lid.rotation.x = -1.24 - 0.22 * Math.sin(2.2 * t);
      burst.visible = age >= 0 && age < 0.6;
      if (burst.visible) {
        burst.position.copy(end);
        burst.position.y += age * 3;
        burst.scale.setScalar(0.6 + age * 2);
        burst.rotation.y = age * 3;
      }
    };
  });
  group.add(b.build());
  return (phase: number, time: number, view: View) => {
    if (flash) {
      flash.visible = false;
      const flight = view.mode === "play" ? view.play?.flight : null;
      if (flight)
        for (const e of flight.impacts) {
          const age = phase - e.at / 1000;
          if (e.kind !== "bumper" || age < 0 || age > 0.35) continue;
          const frame =
            flight.frames[Math.min(flight.frames.length - 1, Math.round(e.at * 0.06))];
          flash.visible = true;
          flash.position.copy(frame);
          flash.position.y += 0.5 + age * 3;
          flash.scale.setScalar(0.55 + age * 2.5);
          flash.rotation.y = age * 3;
        }
    }
    for (const update of moves) update(phase, time);
    for (const update of effects) update?.(view, time, phase);
  };
}

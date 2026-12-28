import { type Object3D, type Vector3 } from "three/webgpu";
import { Batch, tau, v } from "./art";
import {
  assembly,
  cream,
  gold,
  ink,
  mount,
  pi,
  tilt,
  red,
  aqua,
  pitch,
  type Stage,
} from "./show";
import type { Mover } from "./courses";

export const blue = "#2a61dc",
  pink = "#ff4f99",
  green = "#7dcb37",
  purple = "#904dee";
export const colours = [red, gold, blue, green, purple, aqua, pink];

export function block(b: Batch, p: Vector3, w: number, d: number, c: string, h = 1) {
  b.add("box", c, p, v(w - 0.035, h - 0.04, d - 0.035));
  for (let x = 0; x < w; x++)
    for (let z = 0; z < d; z++)
      b.add(
        "cylinder",
        c,
        p.clone().add(v(x - (w - 1) / 2, h / 2 + 0.065, z - (d - 1) / 2)),
        v(0.294, 0.18, 0.294),
      );
}

export function duck(b: Batch, r: number, p = v(), s = 1) {
  const local = (x: number, y: number, z: number) =>
    v(p.x + x * r * s, p.y + y * r, p.z + z * r);

  b.add("orb", gold, local(0, 0.52, 0), v(r, 0.61 * r, 0.82 * r));
  b.add("orb", "#ffdf3d", local(0.39, 1.21, 0), v(0.65 * r, 0.63 * r, 0.6 * r));
  b.add("orb", "#fd671f", local(0.99, 1.11, 0), v(0.45 * r, 0.16 * r, 0.4 * r));
  for (const side of [-1, 1]) {
    b.add(
      "petal",
      "#fff282",
      local(-0.22, 0.53, side * 0.7),
      v(0.57 * r, 0.39 * r, 0.22 * r),
      tilt(-0.22),
    );
    b.add("orb", ink, local(0.64, 1.36, side * 0.49), v(0.119 * r, 0.15 * r, 0.081 * r));
  }
}
export function toyActor(b: Batch, m: Mover) {
  if (m.kind === "duck") duck(b, m.radius);
  if (m.kind === "brick") block(b, v(0, 0.65), 2, 2, red, 1.3);
  if (m.kind === "car") {
    b.add("box", red, v(0, 0.3), v(1.76, 0.39, 1.05));
    b.add("box", blue, v(0, 0.61), v(0.92, 0.44, 0.97));
    b.add("box", gold, v(0, 0.86), v(1.04, 0.085, 0.99));
    for (const s of [-1, 1])
      for (const x of [-0.54, 0.54]) {
        b.add("cylinder", ink, v(x, 0.24, s * 0.53), v(0.276, 0.18, 0.276), pitch(pi / 2));
        b.add(
          "cylinder",
          cream,
          v(x, 0.24, s * 0.63),
          v(0.142, 0.04, 0.142),
          pitch(pi / 2),
        );
      }
  }
}

export function robot(stage: Stage, p: Vector3, angle: number) {
  const g = assembly(stage.scene, p);
  g.rotation.y = angle;
  const body = new Batch();
  body.add("box", blue, v(0, 2.94), v(3.21, 3.14, 2.21));
  body.add("box", cream, v(0, 3.15, 1.12), v(2.59, 1.98, 0.15));
  for (let i = 0; i < 3; i++)
    body.add(
      "cylinder",
      [red, green, gold][i],
      v(i * 0.8 - 0.8, 3.52, 1.27),
      v(0.29, 0.2, 0.29),
      pitch(pi / 2),
    );
  for (let i = 0; i < 7; i++)
    body.add("box", ink, v((i - 3) * 0.28, 2.72, 1.24), v(0.14, 0.43, 0.12));
  const arms = [-1, 1].map((s) => {
    body.add("box", ink, v(s * 0.93, 1), v(1.18, 1.9, 1.45));
    body.add("box", red, v(s * 0.93, 0.48, 0.42), v(1.61, 0.91, 2.08));
    const arm = new Batch();
    arm.add("orb", gold, v(), v(0.76, 0.76, 0.76));
    for (let i = 0; i < 6; i++)
      arm.add("cylinder", i % 2 ? ink : "#7d90bc", v(0, -i * 0.34), v(0.47, 0.37, 0.47));
    arm.add("cylinder", red, v(0, -2.14), v(0.72, 0.86, 0.72));
    for (const dir of [-1, 1])
      arm.add("box", gold, v(dir * 0.44, -2.82), v(0.27, 0.96, 0.52), tilt(dir * 0.21));
    return mount(g, arm, v(2.11 * s, 3.77));
  });
  mount(g, body);
  const face = new Batch();
  face.add("box", aqua, v(), v(3.75, 2.42, 2.46));
  face.add("box", ink, v(0, 0.11, 1.24), v(3.16, 1.56, 0.25));
  face.add("cylinder", ink, v(0, 1.79), v(0.085, 1.12, 0.085));
  face.add("orb", red, v(0, 2.39), v(0.34, 0.34, 0.34));
  for (const side of [-1, 1]) {
    face.add("cylinder", red, v(1.92 * side, 0), v(0.81, 0.59, 0.81), tilt(pi / 2));
    face.add("box", "#5afff5", v(0.86 * side, 0.23, 1.4), v(0.35, 0.61, 0.09));
  }
  for (let i = -2; i <= 2; i++)
    face.add("box", cream, v(i * 0.21, -0.37 + 0.054 * i * i, 1.42), v(0.18, 0.15, 0.07));
  const head = mount(g, face, v(0, 5.83));
  stage.ticks.push((t) => {
    head.rotation.y = 0.42 * Math.sin(1.44 * t);
    head.rotation.z = 0.075 * Math.cos(t * 2);
    arms[0].rotation.z = -0.66 + 0.48 * Math.sin(2 * t);
    arms[1].rotation.z = 1.96 + 0.48 * Math.sin(t * 3.1);
  });
  return g;
}

export function teddy(parent: Object3D, p: Vector3) {
  const b = new Batch(),
    fur = "#c97638",
    nose = "#ffd288";
  b.add("orb", fur, v(0, 2.73), v(2.49, 2.7, 2.16));
  b.add("orb", nose, v(0, 2.53, 1.16), v(1.81, 1.83, 1.1));
  b.add("orb", fur, v(0, 6.1), v(3.06, 2.71, 2.62));
  b.add("orb", nose, v(0, 5.59, 2.27), v(1.38, 1.06, 0.87));
  b.add("orb", ink, v(0, 5.98, 3.09), v(0.54, 0.42, 0.26));
  for (const side of [-1, 1]) {
    b.add("orb", fur, v(2.26 * side, 8, 0.21), v(1.12, 1.12, 0.92));
    b.add("orb", nose, v(2.26 * side, 8, 0.64), v(0.74, 0.74, 0.55));
    b.add("orb", ink, v(1.21 * side, 6.61, 2.35), v(0.31, 0.4, 0.31));
    b.add("orb", cream, v(1.21 * side + 0.09, 6.73, 2.6), v(0.1, 0.12, 0.08));
    b.add("orb", fur, v(2.48 * side, 3.1, 0.4), v(1.06, 1.84, 1.06), tilt(0.58 * side));
    b.add("orb", fur, v(1.9 * side, 1.22, 1.43), v(1.39, 1.55, 1.36));
    b.add("orb", nose, v(1.9 * side, 1.22, 2.33), v(0.81, 1, 0.59));
    b.add(
      "cone",
      red,
      v(0.54 * side, 4.12, 2.21),
      v(0.62, 1.14, 0.55),
      tilt((side * pi) / 2),
    );
  }
  return mount(parent, b, p);
}

export function locomotive(parent: Object3D) {
  const b = new Batch();
  b.add("box", blue, v(0, 0.4), v(2.2, 0.46, 4.2));
  b.add("cylinder", red, v(0, 1.34, -0.67), v(0.91, 2.64, 0.91), pitch(pi / 2));
  b.add("cylinder", gold, v(0, 1.34, -2.01), v(0.79, 0.18, 0.79), pitch(pi / 2));
  b.add("cylinder", ink, v(0, 1.34, -2.16), v(0.63, 0.18, 0.63), pitch(pi / 2));
  b.add("cylinder", cream, v(0, 1.34, -2.32), v(0.37, 0.2, 0.37), pitch(pi / 2));
  b.add("cylinder", ink, v(0, 2.48, -1.23), v(0.38, 1.21, 0.38));
  b.add("cylinder", gold, v(0, 3.11, -1.23), v(0.56, 0.29, 0.56));
  b.add("box", blue, v(0, 1.7, 1.26), v(2.05, 2.7, 1.59));
  b.add("box", aqua, v(0, 2.25, 1.28), v(2.1, 1.05, 1.15));
  b.add("box", red, v(0, 3.21, 1.28), v(2.48, 0.27, 2.12));
  for (const s of [-1, 1])
    for (const z of [-1.46, 0, 1.44]) {
      b.add("cylinder", ink, v(1.1 * s, 0.24, z), v(0.59, 0.28, 0.59), tilt(pi / 2));
      b.add("cylinder", gold, v(1.26 * s, 0.24, z), v(0.43, 0.11, 0.43), tilt(pi / 2));
      b.add("box", red, v(1.34 * s, 0.24, z), v(0.08, 0.13, 0.68));
    }
  return mount(parent, b);
}
export function paddle(length: number) {
  const b = new Batch();
  b.add("box", blue, v(length * 0.51, 0.21), v(length, 0.41, 0.42));
  b.add("box", gold, v(length * 0.52, 0.44), v(length * 0.85, 0.08, 0.23));
  b.add("box", red, v(length * 0.81, 0.38), v(length * 0.36, 0.51, 0.73));
  for (let j = 0; j < 4; j++)
    b.add("box", cream, v(length * (0.7 + j * 0.073), 0.66), v(0.17, 0.05, 0.49));
  b.add("cylinder", red, v(0, 0.29), v(0.54, 0.59, 0.54));
  b.add("cylinder", gold, v(0, 0.64), v(0.37, 0.14, 0.37));
  return b.build();
}

export function ferris(stage: Stage, p: Vector3) {
  const wheel = new Batch();
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      c = colours[i % 7];
    wheel.rod(c, v(), v(4.4 * Math.cos(a), 4.4 * Math.sin(a)), 0.27, false);
    wheel.add(
      "box",
      c,
      v(3.65 * Math.cos(a), 3.65 * Math.sin(a)),
      v(1.32, 1.95, 0.49),
      tilt(a),
    );
    wheel.add(
      "orb",
      cream,
      v(4.28 * Math.cos(a), 4.28 * Math.sin(a), 0.28),
      v(0.22, 0.22, 0.21),
    );
  }
  wheel.add("cylinder", gold, v(), v(1.29, 0.89, 1.29), pitch(pi / 2));
  wheel.add("orb", red, v(0, 0, 0.49), v(0.73, 0.73, 0.53));
  const g = mount(stage.scene, wheel, p);
  stage.b.rod(blue, p, p.clone().add(v(0, -9)), 0.46);
  stage.ticks.push((t) => {
    g.rotation.z = t * 0.92;
  });
}

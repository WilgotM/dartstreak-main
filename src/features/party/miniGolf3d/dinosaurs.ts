import {
  CatmullRomCurve3,
  type Vector3,
  Mesh,
  type Material,
  type Object3D,
} from "three/webgpu";
import { Batch, Ribbon, tau, v } from "./art";
import { assembly, cream, gold, ink, mount, pi, tilt, pitch, type Stage } from "./show";
import { ease, type Mover } from "./courses";

const jade = "#0bae88",
  mint = "#6fdc69",
  orange = "#fa7431",
  coral = "#e94230";
type Joint = [number, number, number, number];

// Parallel rings form a continuous skin from the thick root to the tip.
function skin(parent: Object3D, joints: Joint[], top: string, belly: string) {
  const ribbon = new Ribbon();
  const line = new CatmullRomCurve3(joints.map(([x, y, z]) => v(x, y, z)));
  const steps = (joints.length - 1) * 5;
  const frames = line.computeFrenetFrames(steps, false);
  for (let i = 0; i <= steps; i++) {
    const p = line.getPoint(i / steps),
      j = Math.min(joints.length - 2, Math.floor(i / 5));
    const r = joints[j][3] + (joints[j + 1][3] - joints[j][3]) * (i / 5 - j);
    for (let k = 0; k <= 12; k++) {
      const a = (k * tau) / 12;
      const d = frames.normals[i]
        .clone()
        .multiplyScalar(Math.cos(a))
        .addScaledVector(frames.binormals[i], Math.sin(a));
      ribbon.vertex(
        p.clone().addScaledVector(d, r),
        k / 12,
        i / steps,
        d.y < -0.46 ? belly : top,
      );
    }
    ribbon.next();
  }
  const mesh = ribbon.mesh();
  mesh.castShadow = false;
  parent.add(mesh);
}

function face(parent: Object3D, rex: boolean, colour: string) {
  const head = new Batch(),
    jaw = new Batch();
  head.add("orb", colour, v(), v(1.38, 1.31, 1.13));
  head.add("orb", colour, v(1.1, -0.05), v(1.48, 0.88, 1.07));
  head.add("orb", "#752031", v(1.1, -0.56), v(1.26, 0.42, 0.95));
  for (const side of [-1, 1]) {
    const z = side * 1.04;
    head.add("orb", cream, v(0.14, 0.41, z), v(0.52, 0.61, 0.22));
    head.add("orb", ink, v(0.32, 0.43, z * 1.14), v(0.29, 0.44, 0.17));
    head.add("orb", "#ffffff", v(0.4, 0.61, z * 1.27), v(0.102, 0.115, 0.06));
    head.add(
      "petal",
      rex ? coral : jade,
      v(0.13, 1, z),
      v(0.75, 0.2, 0.26),
      tilt(rex ? -0.38 : 0.19),
    );
    head.add(
      "orb",
      rex ? "#a32a25" : "#126a5a",
      v(2.07, 0.23, z * 0.67),
      v(0.17, 0.13, 0.13),
    );
    head.add(
      "petal",
      rex ? "#ffb328" : "#ff8b79",
      v(-0.21, -0.19, z * 1.03),
      v(0.42, 0.2, 0.11),
    );
    for (let j = 0; j < (rex ? 6 : 2); j++) {
      const x = 0.52 + j * 0.31;
      head.add(
        "cone",
        cream,
        v(x, -0.79, z * (0.88 - 0.06 * Math.max(0, j - 3))),
        v(0.15, rex ? 0.53 : 0.31, 0.15),
        tilt(pi),
      );
      jaw.add("cone", cream, v(x + 0.14, 0.26, z * 0.71), v(0.136, 0.35, 0.136));
    }
  }
  for (let j = 0; j < 4; j++)
    head.add(
      "cone",
      rex ? coral : gold,
      v(-0.56 - j * 0.23, 1.27 - j * 0.21),
      v(0.26, 0.65, 0.25),
      tilt(0.58),
    );
  jaw.add("orb", rex ? "#ffb244" : "#c3ee67", v(1.03, -0.05), v(1.37, 0.41, 0.88));
  jaw.add("orb", "#cd314c", v(1.17, 0.12), v(1.14, 0.24, 0.77));
  jaw.add("orb", "#ff6f80", v(1.48, 0.19), v(0.71, 0.2, 0.49));
  mount(parent, head);
  return mount(parent, jaw, v(0, -0.93));
}

export function longneck(stage: Stage) {
  const root = assembly(stage.scene, v(0, 4.92, -9.3));
  const body = new Batch();
  body.add("orb", jade, v(), v(3.66, 2.38, 4.96));
  body.add("orb", "#b5e769", v(0.27, -0.8), v(3.05, 1.83, 4.04));
  for (let j = 0; j < 11; j++) {
    const z = j * 0.78 - 3.9;
    body.add(
      "cone",
      j % 2 ? gold : "#ff872f",
      v(0, 2.4 - z * z * 0.067, z),
      v(0.38, 0.96, 0.46),
    );
    for (const s of [-1, 1])
      body.add(
        "petal",
        mint,
        v(s * (3.46 - 0.092 * z * z), 0.66 + Math.sin(j) * 0.25, z),
        v(0.25, 0.36, 0.46),
      );
  }
  mount(root, body);
  const neck = assembly(root, v(-1, 0, 2.31));
  skin(
    neck,
    [
      [0, 0, 0, 1.95],
      [-2, 1.6, 1, 1.44],
      [-3.4, 4.9, 1.1, 1.08],
      [-4.7, 6, 1, 0.91],
      [-5.7, 5.9, 1, 0.8],
    ],
    jade,
    "#bcf279",
  );
  const head = assembly(neck, v(-5.65, 5.85, 1));
  head.rotation.y = -1.03;
  const jaw = face(head, false, jade);
  skin(
    root,
    [
      [0, 0, -3, 1.69],
      [-2, 0.66, -5, 1.01],
      [-4.1, 0.4, -6.8, 0.74],
      [-4.2, -4.47, -5.7, 0.32],
    ],
    jade,
    mint,
  );
  const overhead = new Set<Material>();
  root.traverse((o) => {
    if (o instanceof Mesh) {
      o.material.transparent = true;
      overhead.add(o.material);
    }
  });
  stage.ticks.push((t, phase, ball, view) => {
    neck.rotation.z = 0.092 * Math.sin(t * 1.13);
    head.rotation.z = -0.42 + 0.18 * Math.cos(t * 1.13);
    jaw.rotation.z = -0.07 - 0.14 * Math.max(0, Math.sin(t * 3));
    // Remove only the overhead body from the line of sight under the arch.
    const opacity =
      view.mode === "menu"
        ? 1
        : 1 - 0.89 * ease((-ball.z - 1) / 5) * ease((ball.z + 18) / 5);
    for (const material of overhead) {
      material.depthWrite = opacity === 1;
      material.opacity = opacity;
    }
  });
}

export function egg(b: Batch, p: Vector3, r: number, spots = jade) {
  b.add("orb", cream, p, v(r, 1.21 * r, r));
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4,
      y = 0.8 * Math.sin(j * 1.87),
      d = Math.sqrt(1 - y * y) * 0.98;
    b.add(
      "petal",
      spots,
      p.clone().addScaledVector(v(d * Math.cos(a), y * 1.21, d * Math.sin(a)), r),
      v(0.19, 0.21, 0.19).multiplyScalar(r),
    );
  }
}
export function jungleActor(b: Batch, m: Mover) {
  if (m.kind === "foot") {
    const s = Math.sign(m.origin.x);
    b.add("taper", jade, v(0, 2.18), v(0.93, 4.5, 1.06));
    b.add("orb", jade, v(0, 4.15), v(1.02, 1.27, 1.16));
    b.add("orb", jade, v(0, 0.51), v(0.98, 0.65, 1.15));
    for (let i = -1; i <= 1; i++)
      b.add(
        "petal",
        cream,
        v(i * 0.48, 0.18, 0.99 - Math.abs(i) * 0.12),
        v(0.235, 0.22, 0.28),
      );
    for (let j = 0; j < 3; j++)
      b.add(
        "petal",
        mint,
        v(s * 0.81, 2.2 + j * 0.4, 0.26 * Math.sin(j * 3)),
        v(0.17, 0.19, 0.22),
      );
  } else if (m.kind === "stone") {
    b.add("bush", "#875246", v(), v(m.radius, m.radius, m.radius));
    b.add("rock", "#df8b45", v(0.24, 0.56), v(0.53, 0.48, 0.65));
  } else egg(b, v(), m.radius);
}
export function hatchling(parent: Object3D, p: Vector3) {
  const g = assembly(parent, p);
  const body = new Batch();
  body.add("orb", mint, v(), v(0.7, 0.74, 0.62));
  body.add("orb", cream, v(0.46, -0.1), v(0.36, 0.6, 0.54));
  for (const side of [-1, 1])
    body.add("petal", jade, v(0.34, 0.1, side * 0.62), v(0.39, 0.17, 0.22), tilt(-0.61));
  mount(g, body);
  const head = assembly(g, v(0.29, 0.96));
  head.scale.setScalar(0.68);
  face(head, false, mint);
  return g;
}

export function tyrant(stage: Stage) {
  const root = assembly(stage.scene, v(-8.1, 1, 0));
  root.rotation.y = 1.1;
  const body = new Batch();
  body.add("orb", coral, v(-1, 0.37), v(3.9, 2.19, 2.03), tilt(0.21));
  body.add("orb", orange, v(0.1, 0.18), v(2.58, 2.09, 2.01));
  body.add("orb", "#ffd17e", v(0.44, -0.45), v(2.07, 1.65, 1.82));
  for (let j = 0; j < 7; j++)
    body.add(
      "cone",
      ink,
      v(-3.9 + j * 0.75, 1.99 + 0.15 * j),
      v(0.36, 0.88, 0.34),
      tilt(0.48),
    );
  for (const s of [-1, 1]) {
    body.rod(orange, v(0.83, 0.53, 1.62 * s), v(1.55, -0.33, 2.12 * s), 0.27);
    body.rod(orange, v(1.55, -0.33, 2.12 * s), v(2.23, -0.03, 2 * s), 0.19);
    for (const z of [1.92, 2.19])
      body.add("cone", cream, v(2.34, -0.03, s * z), v(0.13, 0.5, 0.13), tilt(-1.9));
  }
  mount(root, body);
  skin(
    root,
    [
      [-2, 0, 0, 1.83],
      [-5, 0.21, 0, 1.21],
      [-7, 1.12, -0.66, 0.78],
      [-10, 1.7, -2.61, 0.09],
    ],
    coral,
    orange,
  );
  const skull = assembly(root, v(2.12, 2.31));
  skull.scale.setScalar(1.78);
  const jaw = face(skull, true, orange);
  const legs = [-1, 1].map((s) => {
    const parts = new Batch();
    parts.add("orb", coral, v(0.1, -1.23), v(1.24, 2.18, 1.04), tilt(0.19));
    parts.rod(orange, v(0.25, -2.62), v(-0.53, -3.95), 0.71);
    parts.rod(orange, v(-0.53, -3.95), v(0.12, -5.68), 0.61);
    parts.add("orb", orange, v(0.52, -5.6), v(1.39, 0.53, 0.88));
    for (let j = -1; j < 2; j++)
      parts.add("cone", cream, v(1.66, -5.72, j * 0.54), v(0.25, 0.91, 0.26), tilt(-1.73));
    return mount(root, parts, v(-1, 0, s * 1.64));
  });
  stage.ticks.push((t, phase, ball, view) => {
    const progress =
      view.mode === "menu" ? 0.5 - 0.5 * Math.cos(t * 0.56) : ease(-ball.z / 34);
    root.position.z = -3 - 29 * progress;
    root.position.x = -8.28 + 0.58 * Math.sin(t * 2) + 2.12 * Math.sin(progress * pi) ** 6;
    root.position.y = 0.26 + 0.43 * Math.abs(Math.sin(t * 6));
    root.rotation.y = 1.19 - 0.53 * progress;
    legs[0].rotation.z = 0.64 * Math.sin(t * 6);
    legs[1].rotation.z = -legs[0].rotation.z;
    skull.rotation.z = -0.19 + 0.23 * Math.sin(t * 3);
    jaw.rotation.z = -0.15 - 0.63 * Math.max(0, Math.sin(t * 4.4));
  });
}

export function pterosaur(parent: Object3D) {
  const bird = new Batch();
  bird.add("orb", "#863057", v(), v(0.58, 0.6, 1.65));
  bird.add("orb", "#df435e", v(0, 0.46, -1.3), v(0.65, 0.66, 0.85));
  bird.add("cone", gold, v(0, 0.44, -2.67), v(0.45, 2.1, 0.36), pitch(-pi / 2));
  for (const s of [-1, 1]) {
    bird.add("orb", cream, v(0.48 * s, 0.71, -1.69), v(0.24, 0.26, 0.23));
    bird.add("orb", ink, v(0.55 * s, 0.72, -1.82), v(0.13, 0.16, 0.12));
    bird.rod(gold, v(0.3 * s, 0, 0), v(0.28 * s, -0.93, 0.35), 0.105);
  }
  const mesh = mount(parent, bird);
  const wings = [-1, 1].map((s) => {
    const wing = new Ribbon();
    for (const [x, y, z, w] of [
      [0.28, 0, -0.75, 2.08],
      [1.84, 0.39, -1.11, 2.18],
      [3.3, 0.15, -0.66, 1.53],
      [5, -0.26, 0.48, 0.02],
    ])
      wing.pair(v(s * x, y, z), v(s * x, y - 0.13, z + w), x, "#74285b", "#ff6963");
    const part = wing.mesh();
    part.castShadow = false;
    mesh.add(part);
    return part;
  });
  return (t: number) => {
    wings[0].rotation.z = 0.41 * Math.sin(t * 4.7);
    wings[1].rotation.z = -wings[0].rotation.z;
  };
}

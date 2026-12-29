import { Group, Quaternion, type Vector3 } from "three/webgpu";
import { at, type SkyHole } from "./courses";
import { Batch, randomSource, Ribbon, tau, v } from "./art";

export function pine(b: Batch, p: Vector3, size: number, cool = false, distant = false) {
  b.add(
    "taper",
    "#87523b",
    p.clone().add(v(0, 0.26 * size)),
    v(0.074, 0.53, 0.074).multiplyScalar(size),
  );
  const greens = cool
    ? ["#066863", "#088770", "#22a36b"]
    : ["#13734b", "#279344", "#5fb937"];
  for (let i = 0; i < 3; i++) {
    const r = 0.31 - 0.05 * i;
    const c = p.clone().add(v(0, size * (0.445 + 0.2 * i)));
    if (distant) {
      // A closed cone retains the three tiers and underside at a fraction
      // of the vertices of two stacked tapered cylinders.
      b.add("distantPine", greens[i], c, v(r, 0.53, r).multiplyScalar(size));
      continue;
    }
    b.add("pine", greens[i], c, v(r, 0.493, r).multiplyScalar(size));
    b.add(
      "taper",
      greens[i],
      c.clone().add(v(0, -0.25 * size)),
      v(r, 0.06, r).multiplyScalar(size),
      new Quaternion().setFromAxisAngle(v(1), Math.PI),
    );
  }
}

function flower(b: Batch, p: Vector3, size: number, colour: string) {
  const centre = p.clone().add(v(0, 0.87 * size));
  b.rod("#528f22", p, centre, 0.08 * size);
  for (let j = 0; j < 5; j++) {
    const a = (j * tau) / 5;
    const q = new Quaternion().setFromAxisAngle(v(0, 0, 1), a);
    b.add(
      "petal",
      colour,
      centre
        .clone()
        .add(v(-0.31 * Math.sin(a), 0.31 * Math.cos(a), 0).multiplyScalar(size)),
      v(0.22, 0.34, 0.2).multiplyScalar(size),
      q,
    );
  }
  b.add(
    "petal",
    "#ffc523",
    centre.clone().add(v(0, 0, 0.17 * size)),
    v(0.26, 0.26, 0.23).multiplyScalar(size),
  );
}

export function flowers(b: Batch, p: Vector3, seed: number, s = 1) {
  const random = randomSource(seed);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const q = new Quaternion().setFromAxisAngle(
      v(Math.sin(a), 0, Math.cos(a)),
      0.4 + random(),
    );
    b.add(
      "bush",
      ["#519b26", "#72b92c", "#adcf31"][i % 3],
      p.clone().add(v(Math.cos(a) * 0.23 * s, s * 0.14, -Math.sin(a) * 0.23 * s)),
      v(0.12, 0.4, 0.13).multiplyScalar(s),
      q,
    );
  }
  for (let i = 0; i < 3; i++)
    flower(
      b,
      p.clone().add(v((i - 1) * 0.26 * s, s * 0.15, random() * 0.33)),
      s * (0.29 + random() * 0.18),
      ["#fffdf3", "#ff7382", "#fffbe5"][seed % 3],
    );
}

// Grass overhangs the strata of each island. Rings share the same random
// outline, so vegetation can grow on the lip without floating above it.
export function island(
  b: Batch,
  skin: Ribbon,
  p: Vector3,
  rx: number,
  rz: number,
  depth: number,
  seed: number,
  lush = false,
) {
  const random = randomSource(seed);
  const count = lush ? 18 : 11;
  const outline = Array.from({ length: count }, (_, i) => {
    const a = (i * tau) / count;
    const r = 0.9 + random() * 0.16;
    return v(Math.cos(a) * rx * r, 0, Math.sin(a) * rz * r);
  });
  const layers = [
    [0, 0, "#88cb32"],
    [0.93, -0.008, "#97da37"],
    [1, -0.036, "#69bb2a"],
    [1, -0.083, "#379840"],
    [0.94, -0.105, "#266531"],
    [0.9, -0.155, "#774431"],
    [0.86, -0.36, "#a66443"],
    [0.58, -0.53, "#835137"],
    [0.36, -0.78, "#76463a"],
    [0.02, -1.02, "#5e4150"],
  ] as const;
  const rings = layers.map(([r, h], j) =>
    outline.map((dir) => {
      const offset = j < 5 ? 0 : (random() - 0.5) * 0.12;
      return p
        .clone()
        .addScaledVector(dir, r + offset)
        .add(v(0, depth * (h + offset), 0));
    }),
  );
  for (let j = 1; j < rings.length; j++) {
    skin.start();
    for (let i = 0; i <= count; i++) {
      const k = i % count;
      skin.pair(rings[j - 1][k], rings[j][k], 0, layers[j - 1][2], layers[j][2]);
    }
  }
  for (let i = 0; i < count; i++) {
    const dir = outline[i];
    const r = Math.min(rx, rz) * (0.22 + random() * 0.22);
    const rock = p
      .clone()
      .addScaledVector(dir, 0.62)
      .add(v(0, -depth * (0.25 + 0.1 * random())));
    b.add(
      "rock",
      ["#915836", "#a46a47", "#ba764a", "#88513b"][i % 4],
      rock,
      v(r, depth * (0.14 + random() * 0.21), r),
    );
    if (!lush && i % 2) continue;
    const edge = rings[2][i];
    b.add("bush", i % 2 ? "#50a836" : "#78bf2f", edge, v(r * 0.39, r * 0.15, r * 0.4));
    if (!lush) continue;
    const leaves = 3 + Math.floor(random() * 6);
    for (let j = 0; j < leaves; j++) {
      const f = 1 - (j / leaves) * 0.63;
      const pos = edge
        .clone()
        .addScaledVector(dir, 0.028 - j * 0.009)
        .add(v(0.075 * Math.sin(j * 3.8), -j * 0.167, 0.08 * Math.cos(j * 4)));
      b.add(
        "petal",
        ["#478025", "#8abd2f", "#62a02b"][j % 3],
        pos,
        v(0.17, 0.24, 0.16).multiplyScalar(f),
      );
    }
  }
}

export function foundations(hole: SkyHole, group: Group, bridge: Group) {
  const b = new Batch(),
    skin = new Ribbon();
  const strips = hole.strips;
  for (const [i, strip] of strips.entries()) {
    const path = strip.sections;
    for (const end of [false, true]) {
      const section = end ? path.at(-9) : path[8];
      const isTee = !end && i === 0;
      const isBridge = hole.name === "spiral" && isTee;
      const b = new Batch(),
        skin = new Ribbon();
      const r = section.width + (isTee ? 1.65 : 1.85);
      const depth = hole.name === "spiral" && isTee ? 3.8 : 5 + i * 0.35;
      const centre = section.centre
        .clone()
        .add(v(0, end ? -0.86 : hole.table ? -1.05 : -0.37));
      if (section.forward.x > 0.9) island(b, skin, centre, 4.45, r, depth, i + 35, true);
      else
        island(
          b,
          skin,
          centre,
          r,
          isTee ? 3.5 : !end ? 2.45 : 4.45,
          depth,
          i + (end ? 971 : 23),
          true,
        );
      for (const side of [-1, 1]) {
        const a = at(section, side * (section.width + 0.87), -0.25);
        if (!isTee || side === 1) {
          const point = a.clone().addScaledVector(section.forward, end ? 1 : 0.58);
          pine(b, point, isTee ? 1.65 : 2.5 + side * 0.8, side > 0);
        }
        flowers(
          b,
          a.clone().addScaledVector(section.forward, -0.77),
          i + (side + 1) + 2,
          1.2,
        );
        flowers(b, a.clone().addScaledVector(section.forward, 0.24), i + (side + 1) + 1);
      }
      (isBridge ? bridge : group).add(b.build(), skin.mesh());
    }
  }
  if (hole.name === "mill") {
    island(b, skin, v(0, 0.88, -9.5), 4.65, 3.4, 6.4, 562, true);
    for (const side of [-1, 1]) {
      pine(b, v(side * 3.6, 0.76, -10.2), 3.4, true);
      flowers(b, v(side * 2.96, 0.9, -8.7), side + 4, 1.48);
    }
  }
  if (hole.name === "loop") {
    island(b, skin, v(2.32, -0.38, -11), 6.25, 4.1, 7.25, 544, true);
    for (const sign of [-1, 1]) {
      pine(b, v(2.32 + sign * 5, -0.52, -11), 2.8, sign > 0);
      flowers(b, v(2.32 + sign * 4.7, -0.39, -10.2), sign + 5, 1.28);
    }
  }
  if (hole.name === "loop" || hole.name === "mill") group.add(b.build(), skin.mesh());
}

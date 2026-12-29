import { isTV } from "@/tv";
import { monster } from "./piracy";
import {
  BufferGeometry,
  Color,
  DoubleSide,
  BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  type Scene,
  type Vector3,
} from "three/webgpu";
import { Batch, type GolfTextures, randomSource, Ribbon, tau, v } from "./art";
import { at, type SkyHole } from "./courses";
import { atmosphere } from "./scenery";
import ship from "./galleon.json";

const gold = "#ffb535",
  cream = "#fff1cb",
  navy = "#152942",
  oak = "#813c2e",
  red = "#e73546";
const roll = (a: number) => new Quaternion().setFromAxisAngle(v(0, 0, 1), a);

// Blender export: millimetre positions and packed sRGB. Both the paint and
// the lighting are baked into the facets, including the rigging and sails.
// Decode once for the whole tour. Each renderer still owns its GPU buffers.
let hull: { positions: Float32Array; colours: Float32Array } | undefined;
function hullData() {
  if (hull) return hull;
  const xyz: number[] = [],
    rgb: number[] = [],
    color = new Color();
  for (const [x, y, z, c] of ship.points) {
    xyz.push(x * 0.001, y * 0.001, z * 0.001);
    color.setHex(c);
    rgb.push(color.r, color.g, color.b);
  }
  hull = { positions: new Float32Array(xyz), colours: new Float32Array(rgb) };
  return hull;
}
function galleon() {
  const geo = new BufferGeometry(),
    data = hullData();
  geo.setAttribute("position", new BufferAttribute(data.positions, 3));
  geo.setAttribute("color", new BufferAttribute(data.colours, 3));
  geo.setIndex(ship.triangles);
  geo.computeVertexNormals();
  return new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
}

function lagoon(scene: Scene, textures: GolfTextures, y: number) {
  const map = textures.paint("sea", 512, (ctx) => {
    const rand = randomSource(201);
    ctx.fillStyle = "#12b3cb";
    ctx.fillRect(0, 0, 512, 512);
    // Wrap paint across all tile edges so the current never exposes a seam.
    for (let i = 0; i < 650; i++) {
      const x = rand() * 512,
        z = rand() * 512,
        r = rand() ** 3 * 53 + 2;
      ctx.fillStyle =
        i < 430 ? (i % 2 ? "#009dc033" : "#5bf8d63d") : i % 6 ? "#97fff79c" : "#eefffc";
      for (let dx = -512; dx <= 512; dx += 512)
        for (let dz = -512; dz <= 512; dz += 512) {
          if (x + dx < -r || x + dx > 512 + r || z + dz < -r || z + dz > 512 + r) continue;
          ctx.beginPath();
          ctx.ellipse(
            x + dx,
            z + dz,
            i < 430 ? r : Math.min(11, r),
            i < 430 ? r * 0.46 : 1.55,
            -0.15,
            0,
            tau,
          );
          ctx.fill();
        }
    }
  });
  map.repeat.setScalar(14);
  const ocean = new Mesh(new PlaneGeometry(240, 240), new MeshBasicMaterial({ map }));
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = y;
  if (isTV) ocean.renderOrder = 8;
  scene.add(ocean);
  return (t: number) => {
    map.offset.set(t * 0.023, t * 0.014);
  };
}

function palm(b: Batch, leaves: Ribbon, p: Vector3, size: number, angle: number) {
  const lean = v(Math.cos(angle), 0, Math.sin(angle));
  let a = p;
  for (let i = 1; i <= 6; i++) {
    const end = p
      .clone()
      .add(v(0, i * 0.7 * size))
      .addScaledVector(lean, size * i * i * 0.036);
    b.rod(i % 2 ? "#be6c36" : "#96502c", a, end, (0.36 - i * 0.024) * size);
    a = end;
  }
  for (let i = 0; i < 9; i++) {
    const t = i * 2.4 + angle,
      dir = v(Math.cos(t), 0, Math.sin(t)),
      cross = v(-dir.z, 0, dir.x);
    const length = i < 6 ? 2.45 : 1.74;
    for (const side of [-1, 1]) {
      leaves.start();
      for (let j = 0; j <= 7; j++) {
        const u = j / 7;
        const mid = a.clone().addScaledVector(dir, u * length * size);
        mid.y +=
          size * (Math.sin(u * 2.9) * (i < 6 ? 0.68 : 1.14) - u * (i < 6 ? 0.98 : 0.31));
        const edge = mid
          .clone()
          .addScaledVector(cross, side * size * (j === 4 ? 0.28 : 0.49) * Math.sin(pi * u));
        edge.y -= size * 0.21 * Math.sin(pi * u);
        leaves.pair(
          mid,
          edge,
          u,
          i < 6 ? "#51bc35" : "#c5ed42",
          i < 6 ? "#058553" : "#44b12a",
        );
      }
    }
    if (i < 3)
      b.add(
        "rock",
        i === 0 ? gold : oak,
        a
          .clone()
          .addScaledVector(dir, 0.35 * size)
          .add(v(0, -0.32 * size)),
        v(0.34, 0.44, 0.34).multiplyScalar(size),
      );
  }
}
const pi = Math.PI;
function village(b: Batch, p: Vector3, colour: string) {
  b.add("box", "#ed9952", p.clone().add(v(0, 1.3)), v(3.2, 2.6, 2.6));
  for (const side of [-1, 1]) {
    b.add(
      "box",
      colour,
      p.clone().add(v(side * 0.92, 3)),
      v(2.42, 0.26, 3.55),
      roll(-side * 0.51),
    );
    for (const z of [-1.34, 1.34])
      b.add("box", oak, p.clone().add(v(side * 1.52, 1.28, z)), v(0.21, 2.62, 0.21));
    for (const x of [-0.88, 0.88]) {
      b.add("box", navy, p.clone().add(v(x, 1.49, side * 1.315)), v(0.93, 1.25, 0.12));
      b.add("box", cream, p.clone().add(v(x, 1.52, side * 1.34)), v(0.71, 1, 0.13));
      b.add("box", oak, p.clone().add(v(x, 1.52, side * 1.41)), v(0.09, 1, 0.06));
    }
  }
  b.add("box", oak, p.clone().add(v(0, 0.35)), v(3.45, 0.32, 2.84));
}

function jetty(b: Batch, h: SkyHole, sea: number) {
  for (const strip of h.strips) {
    for (const side of [-1, 1]) {
      let last: Vector3;
      for (let i = 0; i < strip.sections.length; i += 12) {
        const s = strip.sections[i],
          top = at(s, side * (s.width + 0.45), 0.72);
        b.rod(oak, v(top.x, sea - 0.2, top.z), top, 0.23);
        b.add("cylinder", "#eda551", top, v(0.236, 0.085, 0.236));
        b.add("cylinder", cream, top.clone().add(v(0, -0.21)), v(0.26, 0.17, 0.26));
        if (last) {
          const middle = top.clone().lerp(last, 0.5).add(v(0, -0.46));
          for (const end of [top, last])
            b.rod("#f4c477", middle, end.clone().add(v(0, -0.15)), 0.064);
          b.rod(
            "#8b462f",
            last.clone().add(v(0, -1.34)),
            top.clone().add(v(0, -1.34)),
            0.29,
            false,
          );
        }
        last = top;
      }
    }
  }
}

function skull(b: Batch, p: Vector3, r: number) {
  const part = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
  ) =>
    b.add(
      "bush",
      c,
      p.clone().addScaledVector(v(x, y, z), r),
      v(w, h, d).multiplyScalar(r),
    );
  part(0, 0, 0, 1.15, 1, 0.8, "#ffe7b0");
  for (const s of [-1, 1]) {
    part(0.44 * s, -0.11, 0.63, 0.36, 0.38, 0.18, navy);
    part(0.42 * s, -0.18, 0.79, 0.135, 0.12, 0.038, "#ff5a27");
    part(0.77 * s, -0.47, 0.27, 0.32, 0.29, 0.28, cream);
  }
  part(0, -0.47, 0.7, 0.13, 0.16, 0.08, navy);
  for (let i = -2; i <= 2; i++)
    b.add(
      "box",
      cream,
      p.clone().addScaledVector(v(i * 0.24, -0.84, 0.39), r),
      v(0.21, 0.49, 0.35).multiplyScalar(r),
    );
}

// The roofs are deliberately kept on the far shore, away from the swing camera.
export function harbour(scene: Scene, h: SkyHole, textures: GolfTextures) {
  atmosphere(scene, h);
  const sea = h.floor + 1.6,
    water = lagoon(scene, textures, sea);
  const b = new Batch(),
    leaves = new Ribbon(),
    rand = randomSource(122 + h.route.length);
  const wreck = h.name === "wreck",
    cave = h.name === "treasure",
    beast = h.name === "kraken" || !!h.table;
  const side = h.heading > 0 ? 1 : -1;
  const shipX = cave ? -17 : side * (beast ? 23 : wreck ? 17 : 13),
    shipZ = cave ? -33 : beast ? -27 : wreck ? -10 : -15;
  const boat = galleon();
  boat.position.set(shipX, sea, shipZ);
  boat.rotation.y = cave ? 0 : -side * 1.25;
  boat.scale.setScalar(beast ? 1.12 : 1.48);
  scene.add(boat);
  const foam = wake(5.5, 2.15, boat.rotation.y);
  foam.scale.setScalar(boat.scale.x);
  scene.add(foam);
  if (wreck || h.name === "cove") dockside(b, leaves, h, sea, side);
  jetty(b, h, sea);
  function island(x: number, z: number, r: number, settled = false) {
    const p = v(x, sea, z);
    for (const [scale, y, c] of [
      [1.27, 0.018, "#69e7cd"],
      [1.13, 0.052, "#f0ffeb"],
      [1.07, 0.08, "#edb75f"],
      [1, 0.23, "#ffdc86"],
    ] as const)
      b.add("taper", c, p.clone().add(v(0, y)), v(r * scale, y * 2, r * scale * 0.88));
    for (let i = 0; i < 8; i++) {
      const a = i < 2 ? i * pi + 0.12 : rand() * tau;
      const q = p.clone().add(v(Math.cos(a) * r * 0.8, 0.34, Math.sin(a) * r * 0.7));
      b.add("rock", i % 2 ? "#956458" : "#b27b61", q, v(1, 0.68 + rand(), 1.1));
      b.add("rock", "#57b438", q.clone().add(v(0.4, 0.6)), v(0.96, 0.75, 0.9));
      if (i < 2) palm(b, leaves, q, 0.85 + rand() * 0.63, a);
    }
    if (settled) {
      const left = p.clone().add(v(-5.4, 5.25, 1.93)),
        right = p.clone().add(v(5.4, 5.25, 1.93));
      bunting(b, leaves, left, right);
      for (const top of [left, right]) b.rod(oak, top, top.clone().add(v(0, -5)), 0.13);
    } else {
      cargo(b, p.clone().add(v(0.64, 1.09)), 1.28);
      cargo(b, p.clone().add(v(-0.76, 1.15, 0.39)), 1.4);
      cargo(b, p.clone().add(v(-0.62, 2.39, 0.33)), 1.08);
    }
    if (settled)
      for (let j = -1; j <= 1; j++)
        village(
          b,
          p.clone().add(v(j * 3.68, 0.37, -Math.abs(j) * 1.6)),
          [red, "#137d97", "#fe8a25"][j + 1],
        );
  }
  island(1, 6.7, 4.7);
  island(h.cup.x, h.cup.z + (cave ? 7 : -8), 6.4, !beast);
  if (!cave) island(side * 13, -2, 5);
  for (let i = 0; i < 13; i++) {
    const a = (i * tau) / 13,
      x = 42 * Math.cos(a),
      z = -14 + 41 * Math.sin(a);
    for (let j = 0; j < 3; j++) {
      const height = 5 + rand() * 12;
      b.add("rock", j % 2 ? "#477f94" : "#397487", v(x + j * 4, sea, z), v(6.7, height, 6));
      b.add(
        "rock",
        "#51ac6a",
        v(x + j * 4, sea + height * 0.56, z),
        v(5.3, height * 0.54, 5.2),
      );
    }
    for (let j = -1; j <= 1; j++)
      b.add(
        "bush",
        "#fffcf2",
        v(x * 1.4 + j * 5, 10 + (i % 4) * 3, z * 1.4),
        v(8, j ? 2.7 : 5, 5),
      );
  }
  if (wreck) {
    // Raised gunwales lead into the broken bow and the banked escape ramp.
    for (const s of [-1, 1])
      for (let i = 0; i < 10; i++) {
        const z = 1 - i * 2.05,
          w = 3.9 + 1.6 * Math.sin((pi * (2 - z)) / 21);
        for (let j = 0; j < 4; j++)
          b.add(
            "box",
            j === 1 ? gold : j === 2 ? navy : oak,
            v(s * (w - 0.2 * j), -0.5 - j * 1.12, z),
            v(1.38, 1.12, 2.18),
          );
        if (i % 2 === 0) b.rod(navy, v(w * s, -1.73, z), v((w + 1.43) * s, -1.73, z), 0.38);
      }
  }
  if (cave || h.table) {
    const x = cave ? -7 : h.cup.x,
      z = cave ? -27 : h.cup.z - 8.8;
    for (let j = -5; j <= 5; j++) {
      const height = 9 + rand() * 5 - Math.abs(j) * 0.85;
      b.add(
        "rock",
        j % 2 ? "#544156" : "#736070",
        v(x + j * 2, sea, z - Math.cos(j) * 0.84),
        v(3.7, height, 3.65),
      );
      for (let k = 0; k < 4; k++)
        b.add(
          "rock",
          k % 2 ? gold : "#ffdc53",
          v(x + j * 1.35 + rand(), sea + rand() * 2.5, z + 3.3),
          v(1.22, 0.96, 1.37),
        );
    }
    skull(b, v(x, sea + 7.5, z + 1.6), 3.7);
  }
  if (cave) {
    // Amethyst clusters, lanterns and doubloons mark the sunken vault.
    for (let i = 0; i < 16; i++) {
      const a = (i / 15) * pi,
        x = -7 + Math.cos(a) * 13,
        z = -11 - Math.sin(a) * 13;
      b.add("rock", "#574357", v(x, sea, z), v(2.3, 4 + rand() * 2.2, 2.4));
      for (let j = -1; j <= 1; j++) {
        b.add(
          "rock",
          j ? "#9663ec" : "#60ffed",
          v(x + j * 0.48, sea + 4.4, z),
          v(0.52, 1.3 + rand(), 0.63),
          roll(-j * 0.32),
        );
      }
    }
    for (let i = 0; i < 65; i++) {
      const a = rand() * tau,
        d = rand() * 2.3;
      b.add(
        "cylinder",
        i % 2 ? gold : "#ffde4f",
        v(-7 + d * Math.cos(a), sea + 3.8 - d * 0.59, -11 + d * Math.sin(a)),
        v(0.52, 0.19, 0.52),
        roll(a * 0.17),
      );
    }
    b.add("bush", "#ffa129", v(-7, sea, -11), v(3, 3.8, 3));
  }
  scene.add(b.build(false), leaves.mesh());
  const animateMonster = beast ? monster(scene, h, boat) : null;
  const gulls = new Batch();
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1])
      gulls.add(
        "petal",
        cream,
        v(i * 1.72 + s * 0.52, rand() * 0.35, (i % 3) * 2),
        v(0.63, 0.09, 0.19),
        roll(s * 0.36),
      );
  const flock = gulls.build(false);
  scene.add(flock);
  return (t: number) => {
    water(t);
    animateMonster?.(t);
    foam.position.set(shipX, sea + 0.065, boat.position.z);
    foam.scale.x = boat.scale.x * (1 + 0.025 * Math.cos(2 * t));
    boat.rotation.z = 0.034 * Math.sin(t * 1.31);
    boat.position.y = sea + 0.19 * Math.sin(t * 1.71);
    boat.position.z = shipZ + Math.sin(t * 0.21) * 1.8;
    flock.position.set(
      17 * Math.sin(t * 0.24),
      7 + Math.sin(t * 2),
      -12 + 16 * Math.cos(t * 0.24),
    );
    flock.rotation.y = t * 0.24 - pi / 2;
  };
}

function bunting(b: Batch, cloth: Ribbon, a: Vector3, c: Vector3) {
  const n = Math.ceil(a.distanceTo(c) / 0.96);
  const point = (u: number) =>
    a
      .clone()
      .lerp(c, u)
      .add(v(0, -1.04 * Math.sin(pi * u)));
  for (let i = 0; i < n; i++) {
    const p = point(i / n),
      q = point((i + 1) / n);
    b.rod("#583a31", p, q, 0.055, false);
    const end = p
      .clone()
      .lerp(q, 0.48)
      .add(v(0.19, -0.9, 0.16));
    cloth.start();
    const colour = [red, cream, gold, "#0a95ba"][i % 4];
    cloth.pair(p, q, 0, colour);
    cloth.pair(end, end, 1, colour);
  }
}

function cargo(b: Batch, p: Vector3, size: number) {
  const planks = "#ef9641";
  b.add("box", "#ae532b", p, v(size, size, size));
  for (const side of [-1, 1]) {
    const mid = p.clone().add(v(0, 0, side * 0.5 * size));
    for (const s of [-1, 1]) {
      b.add(
        "box",
        planks,
        mid.clone().add(v(0, s * 0.43 * size)),
        v(size, 0.14 * size, 0.08),
      );
      b.add("box", planks, mid.clone().add(v(s * 0.43 * size)), v(0.14 * size, size, 0.08));
    }
    b.add("box", planks, mid, v(0.14 * size, 1.08 * size, 0.1), roll(pi * 0.25));
  }
  b.add("box", planks, p.clone().add(v(0, size * 0.51)), v(0.12 * size, 0.06, size));
}

function dockside(b: Batch, cloth: Ribbon, h: SkyHole, sea: number, side: number) {
  const wreck = h.name === "wreck";
  // Keep tall spars on the opposite side to the putting camera.
  const x = side * (wreck ? 6.2 : 5.2);
  const posts = wreck ? [-3, -12, -18] : [-1, -7, -13];
  let previous: Vector3;
  for (const [i, z] of posts.entries()) {
    const top = v(x, wreck ? 5.8 + (i % 2) * 2.65 : 3.85, z);
    b.rod(oak, v(x, sea, z), top, wreck ? 0.22 : 0.14);
    for (const d of [0, 0.38, 1.7])
      b.add("cylinder", gold, top.clone().add(v(0, -d)), v(0.245, 0.14, 0.245));
    b.add("bush", gold, top.clone().add(v(0, 0.15)), v(0.26, 0.26, 0.26));
    if (previous) bunting(b, cloth, previous, top);
    previous = top;
    if (wreck) {
      b.rod(
        oak,
        top.clone().add(v(0, -0.8, -2.62)),
        top.clone().add(v(0, -0.8, 2.62)),
        0.14,
      );
      for (let j = 0; j < 7; j++) {
        cloth.start();
        for (let k = 0; k <= 5; k++) {
          const t = k / 5,
            corner = top
              .clone()
              .add(
                v(
                  side * (0.15 + 0.94 * Math.sin(t * pi)),
                  -0.8 - 3.1 * t,
                  (j - 3.5) * 0.69,
                ),
              );
          cloth.pair(
            corner,
            corner.clone().add(v(0, -(k === 5 ? 0.21 : 0), 0.69)),
            t,
            j % 2 ? red : cream,
          );
        }
      }
    } else {
      b.add("box", oak, v(x, -0.25, z), v(2.5, 0.51, 2.47));
      cargo(b, v(x, 0.49, z + 0.69), 0.99);
      b.add("box", navy, v(x, 1.4, z - 0.52), v(0.65, 0.94, 0.65));
      b.add("box", "#ffd953", v(x, 1.39, z - 0.52), v(0.68, 0.66, 0.68));
      b.add("cone", red, v(x, 2.04, z - 0.52), v(0.54, 0.44, 0.54));
    }
  }
}

// Opaque flecks give each moving silhouette a broken waterline without
// a reflection pass, alpha sorting, or sampling the scene colour.
function wake(x: number, z: number, angle: number) {
  const b = new Batch(),
    random = randomSource(106);
  for (let i = 0; i < 64; i++) {
    const t = (i * tau) / 64;
    b.add(
      "petal",
      i % 3 ? "#bfffee" : "#69e7cd",
      v(x * Math.cos(t), random() * 0.06, z * Math.sin(t)),
      v(0.72, 0.09, 0.19 + random() * 0.12),
      new Quaternion().setFromAxisAngle(v(0, 1), t - pi / 2),
    );
  }
  const m = b.build(false);
  m.rotation.y = angle;
  return m;
}

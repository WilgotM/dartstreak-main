import { InstancedMesh, type Scene, type Vector3 } from "three/webgpu";
import { wheelX } from "./clearance";
import { Batch, Ribbon, v, tau, randomSource } from "./art";
import { at, type SkyHole, type Mover } from "./courses";
import { ridePoint } from "./rides";
import { atmosphere } from "./scenery";
import {
  show,
  mount,
  pi,
  tilt,
  yaw,
  pitch,
  cream,
  red,
  aqua,
  gold,
  ink,
  type Stage,
} from "./show";

const pink = "#ff548f",
  purple = "#692894",
  blue = "#2462c7",
  mint = "#8effde";
const bulbs = [gold, cream, pink, mint];
const sides = [-1, 1];
function ring(b: Batch, p: Vector3, r: number, c: string, count = 24) {
  const point = (i: number) =>
    p.clone().add(v(r * Math.sin((tau * i) / count), r * Math.cos((tau * i) / count)));
  for (let i = 0; i < count; i++) {
    b.rod(c, point(i), point(i + 1), 0.115, false);
    b.add("petal", bulbs[i % 4], point(i).add(v(0, 0, 0.1)), v(0.145, 0.145, 0.12));
  }
}

// One strip mesh holds all the scalloped, striped canvas roofs in the park.
function midway(stage: Stage, h: SkyHole) {
  const { b, scene, floor, ticks } = stage,
    rand = randomSource(719);
  const canvas = new Ribbon();
  function canopy(p: Vector3, r: number, c: string, fabric = canvas, trim = b) {
    for (let i = 0; i < 16; i++) {
      fabric.start();
      for (let j = 0; j <= 3; j++) {
        const a = (tau * (i + j / 3)) / 16;
        const point = (d: number, y: number) =>
          p.clone().add(v(Math.sin(a) * r * d, y * r, Math.cos(a) * r * d));
        const color = i % 2 ? cream : c;
        fabric.vertex(point(0.01, 0.78), 0, 0, color);
        fabric.vertex(point(0.48, 0.29), 0, 0.5, color);
        fabric.vertex(point(1, 0), 0, 0.9, color);
        fabric.vertex(point(1, -0.08 - 0.09 * Math.sin((j * pi) / 3)), 0, 1, color);
        fabric.next();
        if (j === 0) trim.add("petal", gold, point(1, -0.08), v(0.13, 0.15, 0.13));
      }
    }
    trim.add("cylinder", gold, p.clone().add(v(0, r * 0.81)), v(0.068, r * 0.59, 0.068));
    trim.add(
      "box",
      c,
      p.clone().add(v(r * 0.18, r, 0)),
      v(r * 0.36, r * 0.17, 0.08),
      tilt(0.13),
    );
  }
  b.add("box", "#285180", v(0, floor - 0.46, -12), v(200, 0.48, 200));
  for (let j = 0; j < 88; j++)
    b.add(
      "box",
      j % 2 ? "#4984ab" : "#bf80a6",
      v(rand() * 110 - 55, floor - 0.2, rand() * 98 - 62),
      v(1 + rand() * 5, 0.015, 0.19),
    );
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24,
      x = 3 + Math.sin(a) * 42,
      z = -14 + Math.cos(a) * 39;
    if (h.route.some((s) => (x - s.centre.x) ** 2 + (z - s.centre.z) ** 2 < 13 ** 2))
      continue;
    const r = i % 4 ? 3.2 : 5.6,
      c = [red, purple, blue, pink][i % 4];
    b.add("cylinder", "#512343", v(x, floor, z), v(r + 1, 0.7, r + 1));
    b.add("cylinder", c, v(x, floor + r * 0.6, z), v(0.87 * r, r * 1.2, 0.87 * r));
    canopy(v(x, floor + r * 1.3, z), r, c);
    for (let j = 0; j < 8; j++) {
      const t = (tau * j) / 8;
      b.add(
        "box",
        j % 2 ? gold : cream,
        v(x + Math.sin(t) * r * 0.87, floor + 0.74 * r, z + Math.cos(t) * r * 0.87),
        v(0.45 * r, 0.39 * r, 0.16),
        yaw(t),
      );
    }
  }
  for (let i = 0; i < h.route.length; i += 6) {
    const s = h.route[i];
    for (const d of sides) {
      const p = at(s, d * (s.width + 0.17), 0.54);
      b.add("petal", bulbs[(i / 6) % 4], p, v(0.115, 0.13, 0.115));
      if (i % 42 !== 0 || s.surface === "loop") continue;
      const top = at(s, d * (s.width + 0.45), 3.7);
      b.rod(gold, p, top, 0.062, false);
      b.add("orb", cream, top, v(0.19, 0.19, 0.19));
      const flag = at(s, d * (s.width + 1.12), 3.12);
      b.add(
        "box",
        i % 84 ? pink : blue,
        flag,
        v(1.33, 0.75, 0.07),
        yaw(Math.atan2(-s.right.z, s.right.x)),
      );
    }
  }
  if (h.name === "carousel") {
    const fabric = new Ribbon(),
      trim = new Batch();
    canopy(v(0, 6.45, -10), 5.65, red, fabric, trim);
    const roof = fabric.mesh(),
      ornaments = mount(scene, trim);
    roof.material.transparent = true;
    roof.material.depthWrite = true;
    roof.castShadow = false;
    scene.add(roof);
    ticks.push((t, phase, ball, view) => {
      const preview = view.mode === "menu";
      roof.material.opacity = preview ? 1 : 0.095;
      roof.material.depthWrite = preview;
      ornaments.visible = preview;
    });
    for (const d of sides)
      b.rod(gold, v(d * 6.55, floor, -10), v(d * 5.45, 6.5, -10), 0.17);
  }
  scene.add(canvas.mesh());
  // Upright passenger cabins counter-rotate around the moving axle.
  const centre = v(
    wheelX(h, h.name === "striker" || h.name === "coaster" ? 17 : -18, -24, 10.5),
    floor + 12,
    -24,
  );
  const spokes = new Batch();
  ring(spokes, v(), 9.2, red, 48);
  ring(spokes, v(), 7.4, gold, 36);
  for (const d of sides)
    b.rod(
      cream,
      centre.clone().add(v(0, 0, -0.7)),
      centre.clone().add(v(d * 6, -12, -0.7)),
      0.42,
    );
  const cabin = new Batch();
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12;
    spokes.rod(cream, v(), v(9.2 * Math.sin(a), 9.2 * Math.cos(a)), 0.12, false);

    cabin.add("taper", bulbs[j % 4], v(0, -1.25), v(1.05, 1, 1.05), pitch(pi));
    cabin.add("cone", red, v(0, 0.1), v(1.17, 0.54, 1.17));
    for (const d of sides)
      cabin.add("cylinder", gold, v(d * 0.81, -0.52), v(0.06, 1.08, 0.06));
  }
  // Update just the translation columns of three instanced meshes for all twelve cars.
  const cabins = mount(scene, cabin, centre);
  for (const mesh of cabins.children) {
    if (!(mesh instanceof InstancedMesh)) continue;
    mesh.frustumCulled = false;
    const attr = mesh.instanceMatrix,
      base = attr.array.slice();
    const stride = mesh.count / 12;
    ticks.push((t) => {
      for (let j = 0; j < 12; j++) {
        const a = (tau * j) / 12 + t * 0.17;
        for (let k = 0; k < stride; k++) {
          const offset = (j * stride + k) * 16 + 12;
          attr.array[offset] = base[offset] + 9.2 * Math.sin(a);
          attr.array[offset + 1] = base[offset + 1] + 9.2 * Math.cos(a);
          attr.array[offset + 2] = 0.7;
        }
      }
      attr.needsUpdate = true;
    });
  }
  spokes.add("orb", gold, v(), v(1.6, 1.6, 0.65));
  const wheel = mount(scene, spokes, centre);
  ticks.push((t) => {
    wheel.rotation.z = -t * 0.17;
  });
  for (let j = 0; j < 6; j++) {
    const bunch = new Batch();
    for (let i = 0; i < 5; i++) {
      const p = v(Math.sin(i * 2.4) * 1.3, 4 + rand() * 2, Math.cos(i * 2.4) * 1.3);
      bunch.rod(cream, v(), p, 0.026, false);
      bunch.add("orb", bulbs[i % 4], p, v(0.86, 1.17, 0.86));
    }
    const balloons = mount(
      scene,
      bunch,
      v(Math.cos(j * 1.047) * 32, 7, -14 + Math.sin(j * 1.047) * 34),
    );
    ticks.push((t) => {
      balloons.position.y = 8 + Math.sin(t * 0.68 + j) * 1.6;
      balloons.rotation.z = 0.14 * Math.sin(t + j);
    });
  }
}
function face(b: Batch, p: Vector3, r: number) {
  const put = (x: number, y: number, z: number) => p.clone().add(v(x * r, y * r, z * r));
  b.add("orb", cream, p, v(r, r, 0.88 * r));
  for (const d of sides) {
    b.add("orb", ink, put(0.34 * d, 0.16, 0.79), v(0.085 * r, 0.16 * r, 0.085 * r));
    b.add("orb", pink, put(0.57 * d, -0.16, 0.68), v(0.17 * r, 0.12 * r, 0.1 * r));
    for (let j = 0; j < 3; j++)
      b.add(
        "bush",
        red,
        put(d * (0.83 + 0.14 * Math.sin(j * 1.6)), 0.68 - j * 0.36, 0),
        v(0.39 * r, 0.39 * r, 0.44 * r),
      );
  }
  b.add("orb", red, put(0, -0.05, 0.92), v(0.23 * r, 0.23 * r, 0.25 * r));
  b.add("orb", ink, put(0, -0.43, 0.77), v(0.32 * r, 0.16 * r, 0.06 * r));
  b.add("cone", blue, put(0, 1.17, 0), v(0.59 * r, 1.07 * r, 0.59 * r), tilt(-0.27));
  b.add("orb", gold, put(0.15, 1.71, 0), v(0.17 * r, 0.17 * r, 0.17 * r));
}
function actor(b: Batch, m: Mover) {
  if (m.kind === "pony") {
    b.add("cylinder", gold, v(0, 3.2), v(0.067, 6.4, 0.067));
    b.add("orb", cream, v(0, 0.86), v(0.91, 0.42, 0.39));
    b.add("orb", red, v(0, 1.14), v(0.47, 0.21, 0.42));
    b.add("petal", gold, v(-0.89, 0.81), v(0.53, 0.19, 0.21), tilt(0.6));
    b.add("orb", cream, v(0.66, 1.28), v(0.29, 0.64, 0.31), tilt(-0.4));
    b.add("orb", cream, v(0.94, 1.62), v(0.47, 0.28, 0.29));
    for (const d of sides) {
      b.add("orb", ink, v(0.89, 1.72, d * 0.24), v(0.07, 0.08, 0.07));
      b.add("cone", gold, v(0.69, 1.95, d * 0.13), v(0.12, 0.34, 0.12));
      for (const k of sides)
        b.rod(cream, v(0.46 * d, 0.79, k * 0.21), v(0.7 * d, 0.22, k * 0.21), 0.106);
    }
  } else if (m.kind === "phantom") {
    b.add("orb", mint, v(0, 0.88), v(0.87, 0.86, 0.87));
    for (let i = 0; i < 8; i++)
      b.add(
        "petal",
        mint,
        v(0.58 * Math.sin((i * pi) / 4), 0.45, 0.58 * Math.cos((i * pi) / 4)),
        v(0.33, 0.41, 0.33),
      );
    for (const d of sides) b.add("orb", ink, v(0.31 * d, 1.05, 0.76), v(0.11, 0.23, 0.09));
    b.add("orb", purple, v(0, 0.67, 0.85), v(0.14, 0.16, 0.09));
  } else if (m.kind === "piston") {
    b.add("cylinder", red, v(0, 0.61), v(1.23, 1.22, 1.23));
    for (const y of [0.15, 1.09]) b.add("cylinder", gold, v(0, y), v(1.27, 0.13, 1.27));
    b.add("cylinder", ink, v(0, 3.42), v(0.28, 4.6, 0.28));
  } else face(b, v(0, 0.82), 0.79);
}

function strength(stage: Stage) {
  const { scene, b, ticks } = stage;
  const x = -5.45,
    z = -10;
  for (const [r, c] of [
    [2.1, cream],
    [1.83, red],
    [1.25, gold],
    [1, red],
  ] as const)
    b.add("cylinder", c, v(0, 0.012 + (2.2 - r) * 0.009, z), v(r, 0.016, r));
  b.add("box", purple, v(x, (8.9 + stage.floor) / 2, z), v(2.24, 8.9 - stage.floor, 1.3));
  for (let j = 0; j < 12; j++) {
    const y = 0.43 + j * 0.71;
    for (const d of sides)
      b.add("box", j > 8 ? red : gold, v(x + d * 0.76, y, z + 0.67), v(0.52, 0.17, 0.1));
  }
  b.add("taper", gold, v(x, 9.3, z), v(1.33, 1.42, 1.33));
  b.add("orb", gold, v(x, 9.94, z), v(0.99, 0.69, 0.99));
  b.add("cylinder", gold, v(x, 8.65, z), v(1.55, 0.18, 1.55));
  const parts = new Batch();
  parts.add("box", aqua, v(), v(1.1, 0.71, 0.75));
  parts.add("orb", cream, v(0, 0, 0.4), v(0.24, 0.24, 0.1));
  const pointer = mount(scene, parts, v(x, 0, z + 0.87));
  const rays = new Batch();
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12;
    rays.add(
      "box",
      i % 2 ? gold : cream,
      v(2 * Math.sin(a), 2 * Math.cos(a)),
      v(0.16, 0.88, 0.15),
      tilt(-a),
    );
  }
  const sparkle = mount(scene, rays, v(x, 9.6, z));
  ticks.push((t, phase, ball, view) => {
    const event =
      view.mode === "play"
        ? view.play?.flight.impacts.find((e) => e.kind === "bell")
        : null;
    const age = view.mode === "menu" ? t % 3 : event ? phase - event.at / 1000 : -1;
    pointer.position.y = 0.38 + 7.82 * Math.max(0, 1 - ((age - 0.48) / 0.48) ** 2);
    sparkle.visible = age > 0.36 && age < 0.85;
    sparkle.scale.setScalar(0.85 + Math.max(0, age - 0.36) * 1.3);
  });
  for (const d of sides) b.add("box", blue, v(4.85 * d, 0.46, -26), v(0.54, 7.23, 0.78));
  b.add("box", red, v(0, 4, -26), v(10.3, 1, 0.95));
  for (let j = -5; j <= 5; j++)
    b.add("petal", cream, v(j * 0.88, 4, -25.5), v(0.19, 0.19, 0.12));
}
function haunted(stage: Stage, h: SkyHole) {
  const { b, scene, floor, ticks } = stage;
  const ride = h.pads[0].ride;
  const prev = v();
  for (let i = 0; i <= 56; i++) {
    const p = ridePoint(ride, i / 56, v());
    p.y -= 0.36;
    if (i) b.rod(purple, p, prev, 0.135, false);
    if (
      i % 8 === 4 &&
      !h.route.some((s) => Math.hypot(s.centre.x - p.x, s.centre.z - p.z) < s.width + 0.45)
    )
      b.rod(ink, p, v(p.x, floor, p.z), 0.14, false);
    prev.copy(p);
  }
  for (let j = 0; j < 3; j++) {
    const x = 6 + j * 4,
      z = -31 - (j % 2) * 2,
      y = 5 + (j % 2) * 3;
    b.add("box", purple, v(x, (floor + y) / 2, z), v(4.25, y - floor, 4.2));
    b.add("cone", ink, v(x, y + 2, z), v(3.43, 5.75, 3.43));
    for (const k of sides) {
      b.add("box", ink, v(x + k, 2.4, z + 2.18), v(1.34, 2.61, 0.3));
      b.add("box", gold, v(x + k, 2.4, z + 2.37), v(0.92, 2.17, 0.16));
      b.add("box", ink, v(x + k, 2.5, z + 2.5), v(1.1, 0.18, 0.21));
    }
  }
  for (const d of sides) {
    const x = d * 4.54;
    b.add("box", ink, v(x, 1, -9), v(1.23, 7, 1.4));
    b.add("cone", purple, v(x, 5.3, -9), v(1.21, 2.8, 1.21));
    for (let j = 0; j < 3; j++) b.add("box", gold, v(x, 1 + j, -8.25), v(0.65, 0.48, 0.12));
  }
  for (let i = 0; i < 7; i++) {
    const parts = new Batch();
    parts.add("orb", ink, v(), v(0.21, 0.35, 0.19));
    for (const d of sides) {
      parts.add("petal", purple, v(0.54 * d, 0), v(0.61, 0.24, 0.08), tilt(d * 0.25));
      parts.add("orb", gold, v(0.08 * d, 0.14, 0.16), v(0.045, 0.054, 0.047));
    }
    const bat = mount(scene, parts);
    ticks.push((t) => {
      const a = t * 0.88 + (tau * i) / 7;
      bat.position.set(6 + 9 * Math.sin(a), 5 + Math.cos(3 * a), -16 + 4 * Math.cos(a));
      bat.scale.y = 0.74 + 0.42 * Math.sin(10 * t + i);
    });
  }
}
function thrill(stage: Stage, h: SkyHole) {
  const { b, scene, ticks } = stage;
  for (let j = 0; j < 3; j++) {
    const s = h.route[22 + j * 8],
      p = at(s, 0, 1.45);
    ring(b, p, 3.15, j % 2 ? blue : red);
  }
  for (let i = 0; i < h.route.length; i += 7) {
    const s = h.route[i];
    if (s.surface !== "loop") continue;
    b.rod(ink, at(s, -2, -0.33), at(s, 2, -0.33), 0.13, false);
    for (const d of sides)
      b.rod(red, at(s, 2 * d, -0.33), at(h.route[i + 7], 2 * d, -0.33), 0.16, false);
  }
  // A second coaster train races along the far ridge.
  const track = (u: number) =>
    v(21 * Math.sin(u), 6 + 3 * Math.sin(3 * u), -52 + 8 * Math.cos(u));
  for (let i = 0; i < 96; i++) {
    const p = track((tau * i) / 96);
    b.rod(gold, p, track((tau * (i + 1)) / 96), 0.17, false);
    if (i % 4 === 0) b.rod(blue, p, v(p.x, stage.floor, p.z), 0.19, false);
  }
  for (let i = 0; i < 5; i++) {
    const parts = new Batch();
    parts.add("box", bulbs[i % 4], v(0, 0.63), v(1.5, 1.05, 2.16));
    parts.add("box", ink, v(0, 1.21, 0.69), v(1.38, 0.8, 0.42));
    for (const d of sides)
      parts.add("orb", cream, v(d * 0.46, 0.7, -1.1), v(0.16, 0.16, 0.12));
    const car = mount(scene, parts);
    ticks.push((t) => {
      const u = t * 0.72 - i * 0.158;
      car.position.set(21 * Math.sin(u), 6 + 3 * Math.sin(3 * u), -52 + 8 * Math.cos(u));
      car.rotation.y = Math.atan2(-21 * Math.cos(u), 8 * Math.sin(u));
      car.rotation.x = Math.atan2(
        9 * Math.cos(3 * u),
        Math.hypot(21 * Math.cos(u), 8 * Math.sin(u)),
      );
    });
  }
}
function bigTop(stage: Stage) {
  const { b, ticks, scene } = stage;
  const clown = new Batch();
  face(clown, v(), 2.65);
  clown.add("taper", purple, v(0, -5), v(3.55, 5.4, 3.55));
  for (let j = 0; j < 3; j++)
    clown.add("orb", gold, v(0, -3.4 - j * 1.14, 3), v(0.36, 0.36, 0.36));
  for (const d of sides) {
    clown.rod(red, v(2 * d, -4), v(5.5 * d, -1), 0.76);
    clown.add("orb", cream, v(5.5 * d, -1), v(1.17, 0.72, 1.12));
  }
  const star = mount(scene, clown, v(-12, 4, -20));
  ticks.push((t) => {
    star.rotation.z = 0.084 * Math.sin(t * 2.7);
  });
  for (let j = 0; j < 5; j++) {
    const parts = new Batch();
    parts.add("orb", bulbs[j % 4], v(), v(0.69, 0.69, 0.69));
    parts.add("petal", cream, v(0.19, 0.29, 0.52), v(0.17, 0.17, 0.12));
    const ball = mount(scene, parts);
    ticks.push((t) => {
      const u = (t * 0.62 + j / 5) % 1;
      ball.position.set(-17.5 + 11 * u, 3.8 + 9 * 4 * u * (1 - u), -17.5);
    });
  }
  const fire = new Batch();
  ring(fire, v(), 2.24, red);
  for (let j = 0; j < 24; j++) {
    const a = (tau * j) / 24;
    fire.add(
      "cone",
      j % 2 ? gold : "#ff6b15",
      v(2.49 * Math.sin(a), 2.49 * Math.cos(a)),
      v(0.24, 0.88 + (j % 3) * 0.25, 0.25),
      tilt(-a),
    );
  }
  const hoop = mount(scene, fire, v(1, 6, -27));
  hoop.rotation.y = -0.43;
  ticks.push((t) => {
    hoop.rotation.z = t * 0.87;
  });
  for (const d of sides)
    b.rod(gold, v(1 + d * 2.2, stage.floor, -27), v(1 + d * 2.2, 5.9, -27), 0.14);
}
export function carnivalPark(scene: Scene, h: SkyHole) {
  atmosphere(scene, h);
  const stage = show(scene, h);
  midway(stage, h);
  stage.actors(actor);
  if (h.name === "striker") strength(stage);
  if (h.name === "haunt") haunted(stage, h);
  if (h.name === "coaster") thrill(stage, h);
  if (h.table) bigTop(stage);
  stage.transport((g, r) => {
    const parts = new Batch();
    if (r.kind === "cannonball") {
      parts.add("orb", red, v(0, -0.17), v(0.45, 0.22, 0.45));
      parts.add("cone", gold, v(0, -0.14, 0.65), v(0.32, 1.15, 0.32), pitch(pi / 2));
    } else {
      const spooky = r.kind === "ghost";
      parts.add("box", spooky ? purple : red, v(0, -0.29), v(1.65, 0.27, 1.63));
      parts.add("box", spooky ? ink : blue, v(0, 0.18, 0.77), v(1.65, 0.91, 0.21));
      for (const d of sides) {
        parts.add("box", gold, v(d * 0.78, 0.05), v(0.16, 0.49, 1.67));
        if (spooky) {
          parts.add("orb", mint, v(d * 0.48, -0.02, -0.86), v(0.19, 0.19, 0.14));
          parts.add("cylinder", ink, v(d * 0.82, -0.36), v(0.32, 0.23, 0.32), tilt(pi / 2));
        } else parts.rod(gold, v(d * 0.77, 0.17), v(d * 0.28, 2.91), 0.046);
      }
      if (!spooky) parts.add("cone", red, v(0, 3.37), v(1.53, 1.24, 1.53));
    }
    mount(g, parts);
  });
  return stage.finish();
}

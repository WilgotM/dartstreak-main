import { atmosphere } from "./scenery";
import {
  BoxGeometry,
  Color,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  type Scene,
  type Vector3,
} from "three/webgpu";
import { Batch, type GolfTextures, randomSource, tau, v } from "./art";
import { at, ease, type Ride, type SkyHole } from "./courses";
import {
  show,
  assembly,
  mount,
  pi,
  tilt,
  yaw,
  cream,
  ink,
  red,
  gold,
  aqua,
  pitch,
  type Stage,
} from "./show";
import {
  block,
  blue,
  colours,
  ferris,
  green,
  locomotive,
  pink,
  robot,
  teddy,
  toyActor,
} from "./toys";
import { ridePoint } from "./rides";
import { roomBounds, wheelX } from "./clearance";

function bedroom(stage: Stage, h: SkyHole) {
  const { scene, b, floor, side } = stage,
    rand = randomSource(1536);
  const base = floor - 0.21;
  const { back, side: furniture } = roomBounds(h);
  const wall = furniture + 9;
  for (let j = 0; j < 58; j++) {
    const z = j * 1.86 - 72;
    b.add(
      "box",
      ["#e9ad67", "#edb976", "#f1c883"][j % 3],
      v(0, base, z),
      v(112, 0.41, 1.854),
    );
    for (let i = 0; i < 6; i++)
      b.add(
        "box",
        "#c78952",
        v(i * 16 - 46 + (j % 3) * 4, base + 0.21, z),
        v(0.033, 0.02, 1.82),
      );
  }
  for (const s of [-1, 1]) {
    b.add("box", "#88c6f7", v(wall * s, base + 15, -12), v(1, 38, 103));
    b.add("box", cream, v((wall - 1) * s, base + 1.25, -12), v(0.61, 2.52, 103));
    for (let j = 0; j < 14; j++)
      b.add(
        "box",
        "#74b6ef",
        v((wall - 0.54) * s, base + 16, j * 6 - 53),
        v(0.15, 31, 2.92),
      );
  }
  b.add("box", "#7cc0ee", v(0, base + 16, back), v(2 * wall, 42, 1));
  b.add("box", cream, v(0, base + 1, back + 0.5), v(2 * wall, 2.1, 1));
  // The window, quilt and bookshelf give the room its oversized scale.
  for (let j = -1; j < 2; j++) {
    const x = j * 22;
    b.add("box", cream, v(x, base + 18, back + 1), v(16, 18, 0.61));
    for (const s of [-1, 1])
      for (const k of [-1, 1])
        b.add(
          "box",
          "#b9edff",
          v(x + s * 3.86, base + 18 + k * 4.29, back + 1.45),
          v(7.23, 8, 0.35),
        );
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        b.add(
          "cylinder",
          i % 2 ? red : pink,
          v(x + s * (7.4 + i), base + 17, back + 2.09),
          v(0.84, 21, 0.78),
        );
  }
  for (let row = 0; row < 3; row++) {
    b.add("box", cream, v(side * (furniture - 2), base + row * 6, -12), v(7, 0.47, 45));
    for (let j = 0; j < 21; j++) {
      const height = 3.4 + rand() * 2.2;
      b.add(
        "box",
        colours[(j + row * 3) % 7],
        v(side * (furniture - 2), base + row * 6 + height / 2, -32 + j * 2),
        v(5.73, height, 1.92),
      );
      b.add(
        "box",
        cream,
        v(side * (furniture - 4.88), base + row * 6 + height * 0.71, -32 + j * 2),
        v(0.08, 0.38, 1.58),
      );
    }
  }
  b.add("box", red, v(-side * furniture, base + 3, -15), v(15, 6, 36));
  b.add("box", cream, v(-side * furniture, base + 7, -15), v(14.86, 3.8, 35.9));
  b.add("box", blue, v(-side * furniture, base + 9, -11), v(15.23, 2.24, 28));
  for (let j = 0; j < 8; j++)
    b.add(
      "box",
      aqua,
      v(-side * furniture, base + 9.1, -23 + j * 3.45),
      v(15.27, 2.25, 1.24),
    );
  for (let j = 0; j < 62; j++) {
    const x = rand() * 50 - 22,
      z = rand() * 52 - 43;
    if (
      h.route.some(
        (s) => (x - s.centre.x) ** 2 + (z - s.centre.z) ** 2 < (s.width + 2.55) ** 2,
      )
    )
      continue;
    const rows = j % 3 === 0 ? 4 : 1;
    for (let i = 0; i < rows; i++)
      block(b, v(x, floor + 0.5 + i, z), i % 2 ? 2 : 3, 2, colours[(j + i) % 7]);
  }
  const bear = teddy(
    scene,
    v(
      side * (h.name === "railway" ? 27 : h.name === "blocktown" ? 7 : 16),
      floor,
      h.name === "turbo" ? -6 : h.name === "blocktown" ? 6 : -18,
    ),
  );
  bear.rotation.y = -side * 1.07;
  bear.scale.setScalar(1.43);
  for (let i = 0; i < h.route.length; i += 8) {
    const s = h.route[i];
    if (s.surface === "loop") continue;
    for (const dir of [-1, 1]) {
      const p = at(s, dir * (s.width + 0.23), -0.47);
      b.add(
        "box",
        colours[(i / 8) % 7],
        p,
        v(0.93, 0.88, 1.2),
        yaw(Math.atan2(-s.right.z, s.right.x)),
      );
      b.add("cylinder", gold, p.clone().add(v(0, 0.41)), v(0.34, 0.22, 0.34));
    }
  }
}
function crane(stage: Stage, ride: Ride, hook: Object3D) {
  const { scene, b, ticks } = stage;
  const magnet = ride.kind === "magnet";
  const x = magnet ? 8 : -6.6,
    z = magnet ? -30 : -8;
  const top = magnet ? 7 : 9;
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      b.rod(
        gold,
        v(x + i * 0.61, stage.floor, z + j * 0.61),
        v(x + i * 0.61, top, z + j * 0.61),
        0.155,
        false,
      );
  for (let i = 0; i < top - stage.floor - 1; i += 2) {
    const y = stage.floor + i;
    for (const j of [-1, 1])
      b.rod(
        ink,
        v(x + 0.62 * j, y, z - 0.62 * j),
        v(x - 0.62 * j, y + 2, z - 0.62 * j),
        0.132,
        false,
      );
  }
  const beam = new Batch();
  beam.add("box", gold, v(0, 0, -4), v(1.38, 0.83, 17));
  for (let i = 0; i < 13; i++)
    beam.add("box", ink, v(0, 0.44, 3 - i * 1.2), v(1.4, 0.09, 0.41));
  beam.add("box", blue, v(0, -0.8, 3), v(1.83, 1.23, 2.85));
  beam.add("box", red, v(0, 1.05), v(2.12, 1.62, 2.08));
  beam.add("box", aqua, v(0, 1.13), v(2.21, 0.85, 2.17));
  const boom = mount(scene, beam, v(x, top, z));
  const cable = new Batch();
  cable.add("cylinder", ink, v(), v(0.058, 1, 0.058));
  const wire = mount(scene, cable);
  const parts = new Batch();
  parts.add("cylinder", ink, v(0, 1.53), v(0.65, 0.56, 0.65));
  parts.add("cylinder", gold, v(0, 1.66), v(0.68, 0.21, 0.68));
  for (const side of [-1, 1]) {
    parts.add(
      "box",
      magnet ? red : blue,
      v(0.65 * side, 0.87),
      v(0.36, 1.36, 0.52),
      tilt(side * 0.21),
    );
    parts.add("box", cream, v(0.53 * side, 0.14), v(0.54, 0.42, 0.56));
  }
  mount(hook, parts);
  ticks.push(() => {
    const p = hook.position;
    boom.rotation.y = Math.atan2(x - p.x, z - p.z);
    wire.position.set(p.x, (p.y + 1.71 + top) / 2, p.z);
    wire.scale.y = Math.max(0.02, top - p.y - 1.71);
    wire.visible = hook.visible;
  });
}
function railway(stage: Stage, ride: Ride, cart: Object3D) {
  const { b, scene, ticks } = stage;
  const parts = new Batch();
  parts.add("box", red, v(0, -0.28), v(2.39, 0.38, 3.35));
  for (const s of [-1, 1]) {
    parts.add("box", gold, v(1.12 * s, 0.13), v(0.19, 0.62, 3.35));
    parts.add("box", red, v(0, 0.13, 1.58 * s), v(2.39, 0.62, 0.18));
    for (const j of [-1, 1])
      parts.add("cylinder", ink, v(s, -0.46, j), v(0.39, 0.21, 0.39), tilt(pi / 2));
  }
  mount(cart, parts);
  const rails: Vector3[] = [];
  for (let i = 0; i <= 55; i++) {
    const u = i / 55,
      p = ridePoint(ride, u, v());
    const d = ridePoint(ride, u + 0.001 > 1 ? u - 0.001 : u + 0.001, v())
      .sub(p)
      .setY(0)
      .normalize();
    if (i === 55) d.negate();
    const axis = v(-d.z, 0, d.x);
    p.y -= 0.91;
    for (let j = 0; j < 2; j++) {
      const q = p.clone().addScaledVector(axis, j === 0 ? 1 : -1);
      if (i) b.rod("#435675", rails[j], q, 0.132, false);
      rails[j] = q;
    }
    if (i % 11 === 0 && i > 8 && i < 49) {
      for (const dir of [-1, 1]) {
        const top = p.clone().addScaledVector(axis, dir * 1.25);
        b.rod(red, v(top.x, stage.floor, top.z), top, 0.2, false);
      }
      b.rod(
        blue,
        p.clone().addScaledVector(axis, -1.55),
        p.clone().addScaledVector(axis, 1.55),
        0.28,
        false,
      );
    }
    if (i % 2 === 0)
      b.rod(
        "#c56b30",
        p.clone().addScaledVector(axis, -1.47),
        p.clone().addScaledVector(axis, 1.47),
        0.21,
        false,
      );
  }
  const engine = locomotive(scene);
  const smoke = new Batch();
  for (let i = 0; i < 6; i++)
    smoke.add(
      "bush",
      cream,
      v(0.19 * Math.sin(i), i * 0.54, i * 0.68),
      v(0.34 + i * 0.08, 0.39 + i * 0.06, 0.36 + i * 0.1),
    );
  const steam = mount(engine, smoke, v(0, 3.46, -1.2));
  const next = v(),
    prev = v();
  ticks.push((t, phase, ball, view) => {
    const event =
      view.mode === "play"
        ? view.play?.flight.impacts.find((e) => e.kind === "train")
        : null;
    const u =
      view.mode === "menu"
        ? ease(((t % (ride.seconds + 2)) - 0.7) / ride.seconds)
        : event
          ? Math.max(0, phase - event.at / 1000) / ride.seconds
          : 0;
    const pos = Math.min(1, u + 0.18);
    ridePoint(ride, pos, engine.position);
    engine.position.y -= 0.6;
    ridePoint(ride, pos - 0.01, prev);
    ridePoint(ride, Math.min(1, pos + 0.01), next);
    engine.rotation.y = Math.atan2(prev.x - next.x, prev.z - next.z);
    engine.visible = cart.visible;
    engine.scale.copy(cart.scale);
    steam.scale.setScalar(1 + 0.12 * Math.sin(t * 7));
    steam.rotation.y = 0.18 * Math.sin(t * 3);
  });
}
function domino(stage: Stage, textures: GolfTextures) {
  const { scene, b, ticks } = stage;
  const map = textures.paint("pips", 128, (ctx) => {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#262238";
    ctx.fillRect(12, 62, 104, 4);
    for (const [x, y] of [
      [34, 20],
      [94, 43],
      [34, 84],
      [94, 84],
      [34, 108],
      [94, 108],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, tau);
      ctx.fill();
    }
  });
  const count = 15,
    mesh = new InstancedMesh(
      new BoxGeometry(),
      new MeshLambertMaterial({ map }),
      count * 2,
    );
  const pivot = new Object3D(),
    tile = new Object3D();
  pivot.add(tile);
  tile.scale.set(1.78, 1.83, 0.24);
  tile.position.y = 0.915;
  for (let i = 0; i < count * 2; i++) mesh.setColorAt(i, new Color(colours[i % 7]));
  mesh.frustumCulled = false;
  scene.add(mesh);
  const glove = new Batch();
  glove.add("box", ink, v(0, -0.51), v(1.8, 0.72, 1.57));
  glove.add("orb", red, v(0, 0.17), v(1.15, 0.85, 1.22));
  glove.add("orb", red, v(0.96, 0.04, 0.48), v(0.55, 0.53, 0.74));
  glove.add("box", cream, v(0, -0.52), v(1.93, 0.35, 1.63));
  const fist = mount(scene, glove, v(0, -0.23, -17.4));
  const spring = new Batch();
  for (let i = 0; i < 6; i++)
    spring.add("cylinder", gold, v(0, i * 0.16), v(0.64, 0.088, 0.64));
  const coil = mount(scene, spring, v(0, -1.74, -17.4));
  for (const side of [-1, 1])
    b.rod(gold, v(0, 0.03, -5.7), v(2.7 * side, 0.03, -4.2), 0.16, false);
  let last = -2;
  ticks.push((t, phase, ball, view) => {
    const impact =
      view.mode === "play"
        ? view.play?.flight.impacts.find((e) => e.kind === "domino")
        : null;
    const age = view.mode === "menu" ? t % 4 : impact ? phase - impact.at / 1000 : -1;
    const u = Math.min(2.35, Math.max(0, age));
    if (last === u) return;
    last = u;
    for (let i = 0; i < count * 2; i++) {
      const j = i % count;
      pivot.position.set(
        (i < count ? -1 : 1) * (2.38 + 0.51 * Math.sin(j * 0.68)),
        0.04,
        -5 - j * 0.84,
      );
      pivot.rotation.x = -1.24 * ease((u - j * 0.098) / 0.26);
      pivot.updateMatrixWorld(true);
      mesh.setMatrixAt(i, tile.matrixWorld);
    }
    mesh.instanceMatrix.needsUpdate = true;
    const lift = ease((u - 1.46) / 0.22) * (1 - ease((u - 1.68) / 0.41));
    fist.position.y = -0.37 + lift * 1.13;
    coil.scale.y = 1 + lift * 1.34;
  });
}
function cabinet(stage: Stage, h: SkyHole) {
  const { ticks } = stage;
  const scene = assembly(stage.scene, h.cup),
    b = new Batch();
  scene.rotation.y = pi / 2;
  const p = v(0, -0.16, -5.2);
  b.add("box", blue, p.clone().add(v(0, 2.36)), v(12, 9, 3.7));
  b.add("box", ink, p.clone().add(v(0, 3.45, 1.86)), v(10.49, 5.51, 0.21));
  const rows = [
    "0010000000100",
    "0001000001000",
    "0011111111100",
    "0110111110110",
    "1111111111111",
    "1011111111101",
    "1010000000101",
    "0001100011000",
  ];
  for (const [j, row] of rows.entries())
    for (let i = 0; i < row.length; i++)
      if (row[i] === "1")
        b.add(
          "box",
          j < 4 ? gold : pink,
          p.clone().add(v((i - 6) * 0.67, 5.5 - j * 0.58, 2.04)),
          v(0.58, 0.51, 0.22),
        );
  for (const side of [-1, 1]) {
    b.add("box", red, p.clone().add(v(side * 5.61, 2, 2)), v(0.92, 9.82, 1.24));
    for (let j = 0; j < 9; j++)
      b.add(
        "orb",
        j % 2 ? gold : cream,
        p.clone().add(v(side * 5.6, j - 1, 2.61)),
        v(0.28, 0.28, 0.24),
      );
  }
  mount(scene, b);
  const prizes = new Batch();
  for (let i = 0; i < 38; i++)
    prizes.add(
      "box",
      colours[i % 7],
      v(Math.sin(i * 2.4) * 4, (i % 7) * 0.56, Math.cos(i * 2.4) * 2),
      v(0.52, 0.11, 0.29),
      tilt(i),
    );
  const tickets = mount(scene, prizes, p);
  ticks.push((t, phase, ball, view) => {
    const u =
      view.mode === "play" && view.sunk
        ? (t * 1.35) % 1
        : view.mode === "menu"
          ? (t * 0.43) % 1
          : 0;
    tickets.visible = u > 0;
    tickets.scale.setScalar(0.34 + u);
    tickets.position.set(p.x, p.y + 5 + 6 * u - 10 * u * u, p.z + 2.7 + 6 * u);
    tickets.rotation.y = u * 4;
  });
}

export function toyroom(scene: Scene, h: SkyHole, textures: GolfTextures) {
  atmosphere(scene, h);
  const stage = show(scene, h),
    { b, side, floor, ticks } = stage;
  bedroom(stage, h);
  stage.actors(toyActor);
  if (h.name === "blocktown") {
    for (let j = 0; j < 7; j++) {
      const x = -19 + j * 3.8;
      for (let i = 0; i < 5 + (j % 3); i++)
        block(b, v(x, floor + 0.62 + i * 1.24, -26), 3, 3, colours[(j + i) % 7], 1.24);
    }
    robot(stage, v(-11, floor, -5), 2.16);
    const blocks = new Batch();
    for (let j = 0; j < 6; j++) block(blocks, v(0, 0.5 + j, 0), 2, 2, colours[j]);
    const tower = mount(scene, blocks, v(-5, 0, -2));
    b.add("box", blue, v(-5, floor / 2, -2), v(2.2, -floor, 2.2));
    ticks.push((t, phase, ball, view) => {
      const u = view.mode === "menu" ? t % 4 : phase;
      tower.rotation.x = 1.48 * ease((u - 0.24) / 0.78);
    });
  }
  if (h.name === "railway") {
    for (const s of [-1, 1]) {
      const p = v(4 + s * 2.6, 0.6, -12);
      b.add("box", red, p, v(0.48, 6.21, 0.48));
      for (const dir of [-1, 1])
        b.add(
          "box",
          cream,
          p.clone().add(v(0, 2.6)),
          v(3.21, 0.38, 0.31),
          tilt(dir * 0.62),
        );
      b.add("orb", red, p.clone().add(v(0, 2.56, 0.23)), v(0.4, 0.4, 0.32));
    }
  }
  if (h.name === "turbo") {
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12;
      b.add(
        "box",
        i % 2 ? cream : ink,
        v(5.1 + 2.73 * Math.cos(a), 2.8 + 2.73 * Math.sin(a), -16.7),
        v(1.51, 0.47, 0.42),
        tilt(a + pi / 2),
      );
    }
    ferris(stage, v(wheelX(h, 11, -9, 4.6), 3, -9));
  }
  if (h.name === "domino") {
    domino(stage, textures);
    robot(stage, v(-9, floor, -24), 1.04).scale.setScalar(1.55);
  }
  if (h.table) {
    cabinet(stage, h);
    ferris(stage, v(wheelX(h, 12, -26, 4.6), 1.45, -26));
  }
  stage.transport((g, r) => {
    if (r.kind === "crane" || r.kind === "magnet") crane(stage, r, g);
    if (r.kind === "train") railway(stage, r, g);
  });
  return stage.finish();
}

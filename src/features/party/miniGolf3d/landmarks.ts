import {
  Group,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  TorusGeometry,
  type Object3D,
  type Vector3,
} from "three/webgpu";
import { at, type SkyHole } from "./courses";
import { Batch, Ribbon, tau, v } from "./art";
import { flowers, island, pine } from "./islands";

const wood = "#8b4628",
  oak = "#a85c33",
  milk = "#fff1c8",
  red = "#e94b33",
  gold = "#ffc147";
const aroundZ = (r: number) => new Quaternion().setFromAxisAngle(v(0, 0, 1), r);
const aroundY = (r: number) => new Quaternion().setFromAxisAngle(v(0, 1, 0), r);

export function windmill(
  parent: Object3D,
  base: Vector3,
  size: number,
  angle: number,
  arch: boolean,
) {
  const g = new Group();
  g.position.copy(base);
  g.scale.setScalar(size);
  g.rotation.y = angle;
  const b = new Batch(),
    blade = new Batch();
  if (arch) {
    for (const sign of [-1, 1]) {
      const x = sign * 1.97;
      b.add("cylinder", milk, v(x, 1.22), v(0.625, 2.45, 0.625));
      b.add("cylinder", wood, v(x, 0.27), v(0.65, 0.54, 0.65));
      b.add("cylinder", oak, v(x, 1.97), v(0.64, 0.16, 0.64));
      b.add("cylinder", gold, v(x, 0.54), v(0.65, 0.1, 0.65));
      b.add("box", oak, v(x * 0.62, 1.96, 0.17), v(0.27, 1.35, 0.48), aroundZ(sign * 0.82));
      b.add("box", wood, v(x, 1.35, 0.63), v(0.15, 1.75, 0.16));
    }
    b.add("box", wood, v(0, 2.28), v(4.88, 0.4, 1.87));
    b.add("box", gold, v(0, 2.3, 0.941), v(4.72, 0.13, 0.09));
  } else b.add("taper", milk, v(0, 1.1), v(2.42, 2.6, 2.42));
  b.add("taper", milk, v(0, 3.78), v(1.95, 2.98, 1.95));
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10;
    const radial = (y: number, r: number) => v(r * Math.sin(a), y, r * Math.cos(a));
    b.rod(wood, radial(2.37, 1.98), radial(5.28, 1.42), 0.14, false);
    b.add("box", oak, radial(3.57, 1.67), v(0.66, 1.07, 0.15), aroundY(a));
    b.add("box", "#265d72", radial(3.59, 1.75), v(0.49, 0.9, 0.12), aroundY(a));
    b.add("box", milk, radial(3.58, 1.835), v(0.05, 0.92, 0.04), aroundY(a));
    b.add("box", milk, radial(3.66, 1.835), v(0.55, 0.06, 0.04), aroundY(a));
    b.add("box", oak, radial(3.02, 1.79), v(0.88, 0.12, 0.3), aroundY(a));
  }
  b.add("cylinder", oak, v(0, 2.55), v(2, 0.2, 2));
  b.add("cylinder", wood, v(0, 5.26), v(1.85, 0.31, 1.85));
  b.add("cylinder", gold, v(0, 5.16), v(1.88, 0.1, 1.88));
  for (let i = 0; i < 4; i++) {
    const r = 2.12 - 0.415 * i;
    b.add("taper", i % 2 ? "#e9442b" : "#fc6733", v(0, 5.61 + i * 0.42), v(r, 0.51, r));
  }
  b.add("cone", "#ec3c2a", v(0, 7.24), v(0.54, 0.84, 0.54));
  b.add("orb", gold, v(0, 7.56), v(0.19, 0.19, 0.19));
  b.rod(wood, v(0, 7.45), v(0, 8.63), 0.055);
  b.add("box", "#ff3834", v(0.44, 8.29), v(0.9, 0.45, 0.06));
  b.rod(oak, v(0, 4.26, 1.36), v(0, 4.26, 2.36), 0.21);
  for (let i = 0; i < 4; i++) {
    const q = aroundZ((i * tau) / 4);
    const point = (x: number, y: number, z = 0) => v(x, y, z).applyQuaternion(q);
    blade.add("box", wood, point(0, 1.83), v(0.15, 3.59, 0.21), q);
    blade.add("box", milk, point(0.36, 2.21), v(0.63, 2.63, 0.11), q);
    blade.add("box", oak, point(0.7, 2.21), v(0.09, 2.73, 0.12), q);
    blade.add("box", red, point(0.37, 3.31, 0.01), v(0.63, 0.34, 0.15), q);
    for (let k = 0; k < 6; k++)
      blade.add("box", oak, point(0.36, 0.9 + k * 0.526, 0.02), v(0.8, 0.065, 0.14), q);
  }
  blade.add("orb", wood, v(), v(0.43, 0.43, 0.25));
  blade.add("orb", gold, v(0, 0, 0.19), v(0.29, 0.29, 0.16));
  const blades = blade.build(arch);
  blades.position.set(0, 4.26, 2.42);
  g.add(b.build(arch), blades);
  parent.add(g);
  return (time: number) => {
    blades.rotation.z = 0.59 - time * 0.48;
  };
}

function pennants(b: Batch, cloth: Ribbon, left: Vector3, right: Vector3) {
  const colour = [red, gold, "#15bcab", "#fff4d8", "#ff7987"];
  const foot = (x: number) =>
    left
      .clone()
      .lerp(right, x)
      .add(v(0, 2.46 - 0.57 * Math.sin(Math.PI * x)));
  for (const end of [left, right]) {
    const top = end.clone().add(v(0, 2.46));
    b.rod(wood, end, top, 0.058);
    b.add("orb", gold, top, v(0.12, 0.12, 0.12));
  }
  const count = Math.ceil(left.distanceTo(right) / 0.61);
  for (let i = 0; i < count; i++) {
    const a = foot(i / count),
      c = foot((i + 1) / count);
    b.rod(milk, a, c, 0.021);
    const f = a
      .clone()
      .lerp(c, 0.5)
      .add(v(0.08, -0.51, 0.14));
    cloth.start();
    cloth.pair(a.clone().lerp(c, 0.07), c.clone().lerp(a, 0.07), 0, colour[i % 5]);
    cloth.pair(f, f, 1, colour[i % 5]);
  }
}

function hoop(parent: Group, centre: Vector3) {
  const b = new Batch();
  const g = new Group();
  g.position.copy(centre);
  for (const [r, tube, z, color] of [
    [2.83, 0.22, 0, "#ff8d24"],
    [2.84, 0.145, 0.15, "#ffd047"],
    [2.67, 0.055, 0.16, "#fff7b4"],
  ] as const) {
    const ring = new Mesh(
      new TorusGeometry(r, tube, 10, 64),
      new MeshLambertMaterial({ color }),
    );
    ring.position.z = z;
    g.add(ring);
  }
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18;
    b.add(
      "orb",
      "#fff9c0",
      v(2.87 * Math.sin(a), 2.87 * Math.cos(a), 0.29),
      v(0.081, 0.081, 0.07),
    );
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      b.add(
        "orb",
        i % 2 ? "#d9faff" : "#fffef5",
        v(side * (3.4 + (2 - i) * 0.2), 0.55 - i * 0.42),
        v(1.26 - i * 0.24, 0.37, 0.23),
        aroundZ(side * 0.42),
      );
  }
  g.add(b.build(false));
  parent.add(g);
}

export function landmarks(hole: SkyHole, group: Group) {
  const b = new Batch(),
    cloth = new Ribbon();
  const moving: ((time: number) => void)[] = [];
  if (hole.name === "mill") {
    moving.push(windmill(group, v(0, 1.3, -9.5), 1, 0, true));
  }
  if (hole.name === "leap") hoop(group, v(0, 1.15, -11.2));

  if (hole.name === "spiral") {
    const skin = new Ribbon();
    island(b, skin, v(6.6, 0, -8), 3.7, 3.75, 10.4, 193, true);
    group.add(skin.mesh());
    pine(b, v(8, -0.2, -8.75), 3.1, true);
    pine(b, v(5.9, -0.11, -9), 4.2);
    flowers(b, v(4.45, 0, -7.3), 59, 1.2);
  }
  const first = hole.strips[0].sections;
  const last = hole.strips.at(-1).sections;
  for (const side of [-1, 1]) {
    const end = 6;
    const a = first[6],
      c = first[end * 4];
    if (hole.name !== "spiral")
      pennants(b, cloth, at(a, side * (a.width + 0.25)), at(c, side * (c.width + 0.25)));
    const s = last.at(-2),
      t = last.at(-22);
    pennants(b, cloth, at(s, side * (s.width + 0.25)), at(t, side * (t.width + 0.25)));
  }
  group.add(b.build(), cloth.mesh());
  return (time: number) => moving.forEach((update) => update(time));
}

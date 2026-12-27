import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  TorusGeometry,
  type Scene,
  type Vector3,
} from "three/webgpu";
import { Batch, paint, randomSource, Ribbon, tau, v } from "../miniGolf3d/art";
import { dome } from "../miniGolf3d/sky";
import { flowers } from "../miniGolf3d/islands";

const red = "#ff4934",
  gold = "#ffb628",
  cream = "#fff6d5",
  teal = "#08b6ae",
  blue = "#175894",
  brown = "#a45125";
const zTurn = (a: number) => new Quaternion().setFromAxisAngle(v(0, 0, 1), a);
const yTurn = (a: number) => new Quaternion().setFromAxisAngle(v(0, 1, 0), a);

function palm(b: Batch, leaves: Ribbon, p: Vector3, h: number, lean: number) {
  const centre = (u: number) =>
    p
      .clone()
      .add(v(lean * h * (u * 1.6 - 0.6 * u * u), h * u, 0.04 * h * Math.sin(Math.PI * u)));
  for (let i = 0; i < 10; i++) {
    const a = centre(i / 10),
      z = centre((i + 1) / 10);
    const r = (0.068 - i * 0.0031) * h;
    b.add(
      "taper",
      i % 2 ? "#b36027" : "#c07633",
      a.clone().lerp(z, 0.5),
      v(r, h * 0.131, r),
      new Quaternion().setFromUnitVectors(v(0, 1, 0), z.sub(a).normalize()),
    );
  }
  const crown = centre(1);
  for (let j = 0; j < 11; j++) {
    const angle = (j * tau) / 11 + lean;
    const spread = (j % 2 ? 0.54 : 0.38) * h;
    const up = j % 2 ? 0.12 : 0.235;
    const frond = (t: number, d: number) => {
      const x = spread * t,
        z = d * 0.105 * h * Math.sin(Math.PI * Math.pow(t, 0.77));
      const y =
        h *
        (up * Math.sin(Math.PI * t * 0.92) -
          (j % 2 ? 0.285 : 0.033) * t * t -
          0.057 * Math.abs(d) * Math.sin(Math.PI * t));
      return crown.clone().add(v(x, y, z).applyQuaternion(yTurn(angle)));
    };
    for (const s of [-1, 1]) {
      leaves.start();
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        leaves.pair(
          frond(t, 0),
          frond(t, s * (i > 3 && i % 3 === 0 ? 0.73 : 1)),
          t,
          i < 4 ? "#bee636" : "#82c326",
          s === 1 ? "#118449" : "#48ac28",
        );
      }
    }
  }
  for (const sign of [-1, 1])
    b.add(
      "orb",
      brown,
      crown.clone().add(v(sign * 0.061, -0.058, 0.061).multiplyScalar(h)),
      v(0.068, 0.081, 0.069).multiplyScalar(h),
    );
}

function parasol(b: Batch, fabric: Ribbon, p: Vector3, h: number, colour: string) {
  b.rod(cream, p, p.clone().add(v(0, h)), 0.018 * h);
  b.add("orb", gold, p.clone().add(v(0, h)), v(0.041, 0.045, 0.041).multiplyScalar(h));
  for (let i = 0; i < 10; i++) {
    const c = i % 2 ? colour : cream;
    const edge = (a: number, t: number) =>
      p
        .clone()
        .add(
          v(
            Math.cos(a) * t * 0.55,
            1 - 0.229 * t ** 1.5,
            Math.sin(a) * t * 0.55,
          ).multiplyScalar(h),
        );
    fabric.start();
    for (let k = 0; k <= 5; k++)
      fabric.pair(edge((i * tau) / 10, k / 5), edge(((i + 1) * tau) / 10, k / 5), k / 5, c);
    fabric.start();
    for (let k = 0; k <= 5; k++) {
      const point = edge(((i + k / 5) * tau) / 10, 1);
      fabric.pair(
        point,
        point.clone().add(v(0, -h * (0.06 + 0.055 * Math.sin((Math.PI * k) / 5)))),
        k,
        c,
      );
    }
  }
}

function wheel(scene: Scene) {
  const frame = new Batch(),
    rotor = new Batch(),
    hub = new Group(),
    g = new Group();
  g.position.set(-2.87, 0.63, -2.39);
  g.rotation.y = 0.27;
  const r = 1.19;
  const rim = (angle: number, z = 0, size = r) =>
    v(Math.cos(angle) * size, Math.sin(angle) * size, z);
  for (const s of [-1, 1]) {
    for (const z of [-0.21, 0.21]) {
      frame.rod(cream, v(0, 0, z), v(s * 0.83, -1.62, z), 0.083);
      frame.rod(red, v(0, 0, z + 0.059), v(s * 0.83, -1.62, z + 0.059), 0.034);
    }
  }
  frame.add("box", teal, v(0, -1.38), v(2.42, 0.56, 1.26));
  frame.add("box", cream, v(0, -1.09), v(2.47, 0.094, 1.31));
  frame.add("box", red, v(0, -1.007), v(2.48, 0.088, 1.33));
  const baskets: Group[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    for (const z of [-0.131, 0.131]) {
      rotor.rod(cream, v(0, 0, z), rim(a, z), 0.027);
      rotor.rod(gold, rim(a, z, r * 0.52), rim(a + tau / 12, z, r * 0.52), 0.018);
      rotor.rod(cream, rim(a, z, r * 0.85), rim(a + tau / 12, z, r * 0.85), 0.018);
      rotor.rod(cream, rim(a, z, r * 0.85), rim(a + tau / 12, z), 0.016);
      if (z > 0) rotor.add("orb", gold, rim(a, z + 0.042), v(0.06, 0.06, 0.044));
    }
    const b = new Batch(),
      colour = [red, gold, teal, "#7583fc", "#ff5e83", "#52c349"][i % 6];
    b.add("taper", colour, v(0, -0.214), v(0.142, 0.116, 0.14));
    b.add("cylinder", cream, v(0, -0.137), v(0.124, 0.044, 0.124));
    b.add("cylinder", blue, v(0, -0.072), v(0.105, 0.108, 0.105));
    b.add("orb", colour, v(0, 0.002), v(0.146, 0.054, 0.146));
    for (const s of [-1, 1])
      b.rod(cream, v(s * 0.091, -0.14, 0.065), v(s * 0.091, 0, 0.065), 0.016);
    const car = b.build(false);
    car.position.copy(rim(a));
    baskets.push(car);
    hub.add(car);
  }
  for (const z of [-0.14, 0.14]) {
    const hoop = new Mesh(
      new TorusGeometry(r, 0.046, 10, 72),
      new MeshBasicMaterial({ color: red }),
    );
    hoop.position.z = z;
    hub.add(hoop);
  }
  frame.add("orb", red, v(0, 0, 0.27), v(0.258, 0.258, 0.1));
  frame.add("orb", cream, v(0, 0, 0.328), v(0.202, 0.202, 0.089));
  frame.add("orb", gold, v(0, 0, 0.376), v(0.142, 0.142, 0.08));
  hub.add(rotor.build(false));
  g.add(hub, frame.build(false));
  scene.add(g);
  return (time: number) => {
    hub.rotation.z = time * 0.108;
    baskets.forEach((car, i) => {
      car.rotation.z = -hub.rotation.z + 0.057 * Math.sin(time * 1.18 + i);
    });
  };
}

function sailboat(p: Vector3, colour: string, scale: number) {
  const b = new Batch(),
    sail = new Ribbon(),
    g = new Group();
  b.add("orb", brown, v(0, 0.045), v(0.53, 0.164, 0.195));
  b.add("orb", cream, v(0, 0.108), v(0.54, 0.116, 0.21));
  b.add("box", teal, v(0.129, 0.222), v(0.24, 0.09, 0.19));
  b.rod(brown, v(0, 0.14), v(0, 1.17), 0.014);
  for (const s of [-1, 1]) {
    sail.start();
    for (let j = 0; j <= 8; j++) {
      const t = j / 8;
      sail.pair(
        v(0.02 * s, 0.322 + t * (s === 1 ? 0.79 : 0.61)),
        v(
          s * (0.02 + 0.43 * (1 - t)),
          0.309 + t * (s === 1 ? 0.79 : 0.61),
          0.129 * Math.sin(Math.PI * t),
        ),
        t,
        s < 0 ? cream : j === 2 || j === 3 ? cream : colour,
      );
    }
  }
  sail.start();
  sail.pair(v(0, 1.17), v(0, 1.06), 0, red);
  sail.pair(v(0.24, 1.128), v(0.24, 1.128), 1, red);
  g.position.copy(p);
  g.scale.setScalar(scale);
  g.add(b.build(false), sail.mesh());
  return g;
}

function water(scene: Scene) {
  const wave = paint(512, (c) => {
    c.fillStyle = "#12c6de";
    c.fillRect(0, 0, 512, 512);
    const rand = randomSource(923);
    for (let k = 0; k < 470; k++) {
      c.fillStyle = ["#21d7e3", "#3cdddf", "#1cb5d3", "#59e3e1", "#dffffa"][k % 5];
      c.beginPath();
      c.ellipse(rand() * 512, rand() * 512, rand() * 12 + 1, rand() * 2 + 0.47, 0, 0, tau);
      c.fill();
    }
  });
  wave.repeat.set(28, 37);
  const mesh = new Mesh(new PlaneGeometry(130, 100), new MeshBasicMaterial({ map: wave }));
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.set(0, -0.61, -15);
  scene.add(mesh);
  const glitter = new Batch(),
    rand = randomSource(9);
  for (let i = 0; i < 145; i++)
    glitter.add(
      "petal",
      i % 4 ? "#aafff8" : "#ffffff",
      v(rand() * 12 - 6, 0, rand() * 13 - 7),
      v(0.05 + rand() * 0.16, 0.008, 0.024),
    );
  const ripples = glitter.build(false);
  scene.add(ripples);
  return (t: number) => {
    wave.offset.set(0.021 * t, 0.054 * t);
    ripples.position.set(0.24 * Math.cos(t * 0.8), -0.605, 0.16 * Math.sin(t * 0.57));
    ripples.scale.y = 1 + 0.64 * Math.sin(t * 1.1);
  };
}

function lighthouse(b: Batch, p: Vector3, h: number) {
  const at = (y: number) => p.clone().add(v(0, y * h));
  b.add("taper", cream, at(0.39), v(0.167, 0.78, 0.167).multiplyScalar(h));
  for (const y of [0.167, 0.463])
    b.add(
      "cylinder",
      red,
      at(y),
      v(0.17 - y * 0.053, 0.145, 0.17 - y * 0.053).multiplyScalar(h),
    );
  b.add("cylinder", blue, at(0.777), v(0.182, 0.06, 0.182).multiplyScalar(h));
  b.add("cylinder", "#ffeb82", at(0.864), v(0.115, 0.129, 0.115).multiplyScalar(h));
  b.add("cone", red, at(0.997), v(0.187, 0.15, 0.187).multiplyScalar(h));
  b.add("orb", gold, at(1.076), v(0.029, 0.031, 0.029).multiplyScalar(h));
  for (let i = 0; i < 8; i++) {
    const dir = v(Math.cos((i * tau) / 8) * 0.119 * h, 0, Math.sin((i * tau) / 8) * 0.119 * h);
    b.rod(blue, at(0.79).add(dir), at(0.94).add(dir), 0.011 * h);
  }
  for (const y of [0.312, 0.606])
    b.add(
      "orb",
      blue,
      at(y).add(v(0, 0, (0.165 - y * 0.053) * h)),
      v(0.027, 0.043, 0.018).multiplyScalar(h),
    );
}

export function cove(scene: Scene) {
  dome(scene);
  Object.assign(scene.fog, { near: 7, far: 37 });
  const b = new Batch(),
    sky = new Batch(),
    cloth = new Ribbon(),
    rand = randomSource(711);
  const waves = water(scene),
    rotate = wheel(scene);
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32,
      d = 13 + rand() * 12;
    const at = v(Math.sin(a) * d, 0.85 + rand() * 4, Math.cos(a) * d);
    const s = 0.45 + 1.3 * rand();
    sky.add("orb", "#f0faff", at, v(2.16 * s, 0.324 * s, s));
    for (let j = 0; j < 5; j++) {
      const r = 0.39 + rand() * 0.52;
      sky.add(
        "orb",
        "#fffdf9",
        at.clone().add(v((j - 2) * 0.658, 0.15, 0).multiplyScalar(s)),
        v(r, r * r * 1.36, r).multiplyScalar(s),
      );
    }
    const r = 2 + rand() * 4;
    const p = v(Math.sin(a) * d, -0.97, Math.cos(a) * d);
    b.add("bush", i % 2 ? "#28a693" : "#288d97", p, v(r, r * rand() * 0.76, r));
  }
  const clouds = sky.build(false);
  scene.add(clouds);
  for (const [x, z, r, h] of [
    [-2.67, -2.82, 1.91, -0.386],
    [3.73, -4.43, 2.1, -0.28],
    [-1.85, 3.89, 0.92, -0.366],
    [1.94, 3.22, 0.96, -0.31],
    [2.39, 0.38, 1.29, -0.46],
    [-6.75, -1.95, 2.51, -0.14],
    [-1.36, -11, 2.45, -0.2],
  ]) {
    b.add("orb", "#ffd06a", v(x, -0.86, z), v(r, h + 0.85, r * 0.925));
    b.add("orb", "#ffec9f", v(x, -0.767, z), v(r * 0.86, h + 0.805, r * 0.82));
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8,
        r1 = 0.095 + rand() * 0.193;
      b.add(
        "bush",
        ["#9ace1d", "#239f4a", "#68b72c"][j % 3],
        v(x + 0.52 * r * Math.cos(a), h - 0.05, z + 0.52 * r * Math.sin(a)),
        v(r1 * 1.23, r1 * 0.83, r1),
      );
    }
  }
  lighthouse(b, v(3.83, -0.31, -4.63), 2.29);
  for (const [x, y, z, h, lean] of [
    [-1.85, -0.44, 3.94, 1.29, 0.19],
    [2.14, -0.38, 3.06, 1.48, -0.234],
    [1.87, -0.37, 3.59, 0.98, -0.28],
    [-2.034, -0.423, -1.15, 1.084, 0.34],
    [-3.73, -0.47, -1.46, 1.36, 0.18],
    [2.69, -0.39, -4.47, 1.46, -0.28],
    [4.67, -0.39, -3.93, 1.79, -0.08],
    [-5.58, -0.35, -1.3, 1.96, 0.28],
    [-1.85, -0.27, -10.65, 1.58, -0.21],
  ])
    palm(b, cloth, v(x, y, z), h, lean);
  parasol(b, cloth, v(1.94, -0.49, 0.77), 0.79, red);
  parasol(b, cloth, v(2.74, -0.45, 0.58), 0.68, gold);
  parasol(b, cloth, v(-1.61, -0.389, 4.23), 0.53, "#fe5759");
  for (const s of [-1, 1])
    for (const z of [1.71, 4.86, 5.64]) {
      b.add("taper", brown, v(s * 1.101, -0.217, z), v(0.184, 0.289, 0.184));
      b.add("cylinder", "#f49033", v(s * 1.101, -0.089, z), v(0.169, 0.071, 0.169));
      flowers(b, v(s * 1.101, -0.085, z), s === 1 ? 138 : 97, 0.507);
    }
  scene.add(b.build(false), cloth.mesh());
  const boats = [
    sailboat(v(1.87, -0.6, -1.74), gold, 0.93),
    sailboat(v(-1.29, -0.59, 0.06), teal, 0.68),
    sailboat(v(-5.4, -0.61, -5.7), red, 1.82),
  ];
  scene.add(...boats);
  return (t: number) => {
    rotate(t);
    waves(t);
    clouds.position.x = Math.sin(0.14 * t) * 0.72;
    boats.forEach((boat, i) => {
      boat.rotation.z = Math.sin(t * 1.27 + i * 3) * 0.07;
      boat.rotation.y = 0.29 * Math.cos(t * 0.44 + i * 4);
      boat.position.y = -0.63 + 0.032 * Math.sin(1.6 * t + i);
    });
  };
}

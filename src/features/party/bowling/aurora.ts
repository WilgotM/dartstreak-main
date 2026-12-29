import { isTV } from "@/tv";
import {
  BackSide,
  Fog,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  Quaternion,
  SphereGeometry,
  type Scene,
  type Vector3,
} from "three/webgpu";
import { Batch, paint, randomSource, tau, v } from "../miniGolf3d/art";

const snow = "#d6ebff",
  pine = "#135569",
  wood = "#883d30",
  gold = "#ffbe56";
function fir(batch: Batch, p: Vector3, h: number) {
  const at = (y: number) => p.clone().add(v(0, h * y));
  batch.add("cylinder", wood, at(0.16), v(0.06, 0.32, 0.06).multiplyScalar(h));
  for (let i = 0; i < 3; i++) {
    const width = 0.31 - i * 0.045;
    batch.add("pine", pine, at(0.37 + i * 0.235), v(width, 0.53, width).multiplyScalar(h));
    batch.add(
      "pine",
      i === 2 ? "#f3faff" : snow,
      at(0.427 + i * 0.235),
      v(width * 0.97, 0.494, width * 0.97).multiplyScalar(h),
    );
  }
}
function lodge(b: Batch, lights: Batch, p: Vector3, size: number, colour: string) {
  const point = (x: number, y: number, z: number) =>
    p.clone().add(v(x, y, z).multiplyScalar(size));
  const box = (
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) =>
    (c === gold || c === "#ffda71" || c === "#ffeb94" ? lights : b).add(
      "box",
      c,
      point(x, y, z),
      v(w, h, d).multiplyScalar(size),
      new Quaternion().setFromAxisAngle(v(0, 0, 1), angle),
    );
  box(colour, 0, 0.32, 0, 1, 0.65, 0.76);
  box(colour, 0, 0.621, 0, 0.65, 0.65, 0.756, Math.PI * 0.25);
  box(wood, 0.32, 0.97, -0.16, 0.128, 0.448, 0.207);
  box(snow, 0.32, 1.19, -0.16, 0.174, 0.075, 0.243);
  box(wood, 0, 0.205, 0.394, 0.174, 0.411, 0.04);
  box(gold, 0.04, 0.224, 0.427, 0.036, 0.036, 0.017);
  box("#ffeb94", 0, 0.755, 0.392, 0.136, 0.132, 0.026);
  for (const s of [-1, 1]) {
    box("#562432", s * 0.31, 0.815, 0, 0.905, 0.118, 1.024, -s * 0.737);
    box(snow, s * 0.31, 0.89, 0, 0.937, 0.106, 1.066, -s * 0.737);
    box(wood, s * 0.3, 0.332, 0.397, 0.287, 0.348, 0.056);
    box("#ffda71", s * 0.3, 0.33, 0.428, 0.229, 0.287, 0.036);
    box(wood, s * 0.3, 0.33, 0.457, 0.022, 0.28, 0.015);
    box(wood, s * 0.3, 0.34, 0.459, 0.221, 0.019, 0.016);
    box(snow, s * 0.3, 0.164, 0.427, 0.319, 0.053, 0.098);
    for (let i = 0; i < 6; i++)
      lights.add(
        "orb",
        i % 2 ? "#fff6b8" : gold,
        point(s * (i + 0.48) * 0.098, 1.029 - i * 0.091, 0.532),
        v(0.028, 0.03, 0.028).multiplyScalar(size),
      );
  }
}

// A cylindrical sky painted once at load. Overlapping translucent folds
// drift behind the mountains, independent of the snow moving in the foreground.
function northernSky(scene: Scene) {
  const rand = randomSource(409);
  const texture = paint(1536, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 830);
    g.addColorStop(0, "#030e29");
    g.addColorStop(0.64, "#0a1e5d");
    g.addColorStop(0.83, "#203b8d");
    g.addColorStop(0.96, "#71549a");
    g.addColorStop(1, "#e99684");
    c.fillStyle = g;
    c.fillRect(0, 0, 1536, 1536);
    for (let i = 0; i < 1960; i++) {
      const x = rand() * 1536,
        y = rand() * 740,
        r = rand() ** 5 * 1.14 + 0.24;
      c.fillStyle = i % 2 ? "#dbffff" : "#a4ddff";
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fill();
    }
    c.globalCompositeOperation = "screen";
    for (let b = 0; b < 3; b++) {
      for (let x = 0; x < 1536; x++) {
        const a = (tau * x) / 1536;
        const y =
          712 -
          b * 48 +
          26 * Math.sin(6 * a + b) +
          19 * Math.sin(13 * a + 2 * b) +
          7 * Math.cos(a * 31);
        const length = 75 + 38 * Math.sin(a * 8 + b) + rand() * 28;
        const shade = c.createLinearGradient(0, y - length, 0, y + 26);
        shade.addColorStop(0, "#24edc000");
        shade.addColorStop(0.48, b === 1 ? "#646cfe55" : "#37ffbb3c");
        shade.addColorStop(0.74, b === 1 ? "#a289ff8e" : "#1dffbaac");
        shade.addColorStop(0.8, b === 1 ? "#d888ffc8" : "#63ffdae3");
        shade.addColorStop(1, "#19f1cd00");
        c.fillStyle = shade;
        c.fillRect(x, y - length, 1, length + 26);
      }
    }
  });
  const sky = new Mesh(
    new SphereGeometry(95, isTV ? 36 : 72, isTV ? 24 : 48),
    new MeshBasicMaterial({ map: texture, fog: false, side: BackSide }),
  );
  const moon = new Mesh(
    new SphereGeometry(0.635, 32, 20),
    new MeshBasicMaterial({ color: "#fff8cb", fog: false }),
  );
  moon.position.set(4.41, 2.64, -11);
  if (isTV) sky.renderOrder = 10;
  scene.add(sky, moon);
  return (time: number) => {
    sky.rotation.y = 0.016 * time;
  };
}

export function aurora(scene: Scene) {
  scene.fog = new Fog("#4c6dbc", 9, 24);
  const drift = northernSky(scene),
    b = new Batch(),
    lights = new Batch(),
    flakes = new Batch(),
    rand = randomSource(679);
  const lake = new Mesh(new PlaneGeometry(61, 62), new MeshBasicMaterial({ color: "#477fb4" }));
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = -0.419;
  scene.add(lake);
  for (let i = 0; i < 35; i++) {
    const a = (tau * i) / 35,
      d = 11 + 10 * rand(),
      x = d * Math.cos(a),
      z = d * Math.sin(a),
      h = 1.6 + rand() * 2.9;
    b.add("pine", i % 2 ? "#334491" : "#223266", v(x, -0.9, z), v(4.1, h * 1.67, 4.1));
    b.add("pine", "#a8ccff", v(x, -0.9 + h * 0.657, z), v(0.97, h * 0.373, 0.97));
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 23; i++) {
      const x = sign * (2.1 + rand() * 3.55),
        z = -6 + i * 0.528;
      b.add("orb", snow, v(x, -0.524, z), v(1.17, 0.321, 1.23));
      if (z < -2.95 || Math.abs(x) > 3.75 || z > 1.3)
        fir(b, v(x, -0.26, z), 0.53 + rand() * 0.91);
    }
    for (let i = 0; i < 9; i++) {
      const z = 5.56 - i * 0.769;
      b.add("orb", snow, v(sign * 1.217, -0.369, z), v(0.38, 0.284, 0.591));
      if (i % 3 === 0) fir(b, v(sign * 1.326, -0.209, z), 0.562);
      if (i % 3 === 1) {
        const x = sign * 1.101;
        b.add("cylinder", "#122855", v(x, 0.04, z), v(0.037, 0.484, 0.037));
        lights.add("box", "#ffed92", v(x, 0.333, z), v(0.106, 0.182, 0.106));
        b.add("cone", "#1a4063", v(x, 0.472, z), v(0.132, 0.156, 0.132));
        b.add("cone", snow, v(x, 0.514, z), v(0.11, 0.119, 0.11));
      }
    }
  }
  for (const [x, z, r] of [
    [-2.37, -1.34, 1.406],
    [2.72, -2.62, 1.476],
    [4.35, -4, 0.918],
    [-3.61, -3, 0.938],
  ]) {
    b.add("orb", snow, v(x, -0.564, z), v(r, 0.452, r));
    lodge(b, lights, v(x, -0.17, z), r, x < 0 ? "#ba3d33" : "#cf6626");
  }
  for (let i = 0; i < 520; i++) {
    const x = (rand() - 0.5) * 12;
    const r = 0.004 + rand() * 0.011;
    flakes.add(
      "petal",
      "#efffff",
      v(x + (x > 0 ? 0.94 : -0.94), rand() * 6, rand() * 12 - 6),
      v(r, r, r),
    );
  }
  const flurry = flakes.build(false),
    second = flurry.clone();
  const lit = lights.build(false);
  const bulbs = new MeshBasicMaterial();
  lit.traverse((o) => {
    if (o instanceof Mesh) {
      o.material.dispose();
      o.material = bulbs;
    }
  });
  const deckLight = new PointLight("#ffe4ab", 2.32, 2.52);
  deckLight.position.set(0, 1.065, 0.375);
  scene.add(b.build(false), flurry, second, lit, deckLight);
  return (time: number) => {
    drift(time);
    flurry.position.set(0.13 * Math.sin(time * 0.66), -((time * 0.53) % 6), 0);
    second.position.copy(flurry.position);
    second.position.y += 6;
  };
}

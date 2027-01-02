import {
  Euler, Mesh, PlaneGeometry, type Scene, type Texture,
} from "three/webgpu";
import { Model, lathe, randomSource, sceneryMaterial, v } from "./art";
import { halfWidth } from "./physics";
import { penguin } from "./penguin";

const snow = "#f8fbff", wood = "#853937", ledge = "#563347";
const paints = ["#fc3c46", "#12acb8", "#ffbe17", "#2c70d8"];
const bough = lathe([[0, -0.035], [0.85, 0], [1, 0.13], [0.74, 0.29], [0.06, 0.87]], 9);
const crown = lathe([[0, 0.04], [0.85, 0.18], [0.91, 0.27], [0.52, 0.57], [0.063, 1], [0, 1]], 9);
const drift = lathe([[0, -0.03], [1, 0], [0.92, 0.44], [0.61, 0.82], [0, 1]], 10);

function tree(b: Model, x: number, z: number, h: number, haze: number) {
  b.add(bough, "#624144", v(x, 0, z), v(h * 0.093, h * 0.45, h * 0.093), undefined, haze);
  for (let j = 0; j < 3; j++) {
    const p = v(x, h * (0.117 + j * 0.212), z);
    const w = h * (0.24 - j * 0.039);
    const scale = v(w, h * 0.477, w);
    const tilt = new Euler(0.026 * j, 1.52 * j, Math.sin(x + j) * 0.038);
    b.add(bough, j === 0 ? "#0d4160" : "#126774", p, scale, tilt, haze);
    b.add(crown, snow, p, scale, tilt, haze);
  }
}

function chalet(b: Model, x: number, z: number, w: number, paint: string, tower = false) {
  const h = w * (tower ? 2 : 0.55);
  const a = tower ? 0.85 : 0.53;
  const gable = Math.tan(a) * w * 0.5;
  b.box(paint, v(x, h * 0.47, z), v(w, h + 0.2, w * 0.74));
  b.box(wood, v(x, h - 0.05, z), v(w * 1.06, 0.16, w * 0.81));
  for (let j = 0; j < 6; j++)
    b.box(paint, v(x, h + gable * (j / 6), z), v(w * (1 - j / 6), gable / 5.7, w * 0.736));
  for (const s of [-1, 1]) {
    const roof = v(x + s * w * 0.303, h + gable * 0.39, z);
    const rot = new Euler(0, 0, -s * a);
    b.box(ledge, roof, v(w * 0.663 / Math.cos(a), 0.2, w * 0.93), rot);
    b.box(snow, roof.clone().add(v(0, 0.15, 0)), v(w * 0.67 / Math.cos(a), 0.31, w * 0.97), rot, true);
    b.box(wood, v(x + s * w * 0.47, h / 2, z), v(w * 0.065, h, w * 0.77));
  }
  const front = z + w * 0.375;
  for (const s of [-1, 1]) {
    const post = x + s * w * 0.44;
    b.rod(ledge, v(post, h * 0.68, front), v(post - s * w * 0.17, h - 0.04, front), 0.107, true);
    b.box(ledge, v(post, h / 2, front), v(0.15, h, 0.123));
  }
  if (tower) {
    b.orb("#233858", v(x, h * 0.75, front), v(w * 0.342, w * 0.342, 0.09));
    b.orb("#fff4d3", v(x, h * 0.75, front + 0.04), v(w * 0.29, w * 0.29, 0.085));
    const centre = v(x, h * 0.75, front + 0.14);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      b.box("#20355c", centre.clone().add(v(Math.sin(a) * w * 0.24, Math.cos(a) * w * 0.24)),
        v(0.034, i % 3 ? 0.057 : 0.118, 0.018), new Euler(0, 0, -a));
    }
    b.orb("#ffd452", centre.clone().add(v(0, 0, 0.03)), v(0.066, 0.066, 0.05));
    b.rod(ledge, centre, centre.clone().add(v(0.28, 0.25, 0)), 0.042);
    b.rod(ledge, centre, centre.clone().add(v(-0.2, 0.14, 0)), 0.05);
    b.rod(wood, v(x, h + gable, z), v(x, h + gable + 1.4, z), 0.058);
    b.box("#e73548", v(x + 0.53, h + gable + 1.05, z), v(1.05, 0.62, 0.044));
    return;
  }
  const pane = (x0: number, y: number, size: number) => {
    b.box(ledge, v(x0, y, front), v(size * 1.36, size * 1.3, 0.114));
    b.box("#ffcd68", v(x0, y, front + 0.07), v(size, size, 0.07));
    b.box(wood, v(x0, y, front + 0.115), v(0.063, size, 0.04));
    b.box(wood, v(x0, y, front + 0.115), v(size, 0.056, 0.04));
    b.box(snow, v(x0, y - 0.59 * size, front + 0.1), v(size * 1.44, 0.119, 0.243));
  };
  pane(x, h + gable * 0.22, w * 0.119);
  for (const s of [-1, 1]) pane(x + s * w * 0.263, h * 0.58, w * 0.159);
  b.box(wood, v(x, h * 0.268, front), v(w * 0.187, h * 0.59, 0.107));
  b.box(wood, v(x - w * 0.32, h + gable * 0.78, z), v(0.52, 1.16, 0.58));
  b.box(snow, v(x - w * 0.32, h + gable * 0.78 + 0.59, z), v(0.65, 0.137, 0.716));
}

function bunting(b: Model, side: number, lo: number, hi: number, height: number) {
  const cord = (t: number) =>
    v(side * 3.38, height - 1.84 * t * (1 - t), lo + t * (hi - lo));
  b.rod(wood, v(3.38 * side, 0, lo), cord(0), 0.051);
  b.orb("#ffcf21", cord(0), v(0.087, 0.087, 0.087), undefined, 0);
  for (let i = 0; i < 10; i++) {
    const p = cord((i + 0.5) / 10);
    b.rod("#394865", cord(i / 10), cord((i + 1) / 10), 0.012, true);
    b.orb(paints[i % 4], p, v(0.065, 0.078, 0.065), undefined, 0);
    if (i % 2 === 0) {
      const pennant = new Euler(0.46 * side, 0.14, 0.22 * side);
      b.add(bough, paints[(i / 2 + 1) % 4], p, v(0.021, -0.391, 0.21), pennant);
    }
  }
}

export function village(scene: Scene, alps: Texture, ice: Texture) {
  const rng = randomSource(6231);
  const sheet = new Mesh(new PlaneGeometry(halfWidth * 2, 15.6), sceneryMaterial(ice));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.z = 4.85;
  sheet.renderOrder = -3;
  const sky = new Mesh(new PlaneGeometry(264, 88), sceneryMaterial(alps));
  sky.position.set(0, 31, -100);
  sky.renderOrder = 5;
  scene.add(sheet, sky);
  const banks = new Model(), woods = new Model();
  banks.box("#edf4ff", v(0, -0.28, -5), v(116, 0.41, 58));
  for (let i = 0; i < 36; i++) {
    const x = (rng() - 0.5) * 61, z = -17 - 11 * rng();
    woods.add(drift, snow, v(x, -0.49, z), v(7, 2.5 * rng() + 1, 6), undefined, 0.34);
    tree(woods, x, z, 3.3 + rng() * 5, 0.35);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++)
      tree(woods, side * (4.8 + 5.3 * rng()), 13 - i * 1.98, 1.72 + rng() * 2.98, 0.1);
    for (let i = 0; i < 16; i++)
      banks.add(drift, snow, v(side * (4.13 + rng() * 0.75), -0.21, 12 - i * 1.37), v(1.4, 0.38 + rng() * 0.56, 1.9));
    for (let i = 0; i < 8; i++) {
      const z = i * 2 - 2;
      banks.box(i % 2 ? "#106ba2" : "#12578a", v(side * 2.77, 0.153, z), v(0.32, 0.31, 2));
      banks.box("#ffc544", v(side * 2.602, 0.083, z), v(0.018, 0.064, 2));
      banks.box("#db3b44", v(side * 2.77, 0.324, z), v(0.354, 0.08, 2));
      banks.box(snow, v(side * 2.8, 0.403, z), v(0.334, 0.092, 2));
      banks.box("#3463a4", v(side * 2.595, 0.18, z + 1), v(0.021, 0.36, 0.054));
    }
    for (let i = 0; i < 3; i++)
      bunting(banks, side, -4.1 + i * 6.55, -4.1 + (i + 1) * 6.55, 2.13);
    tree(woods, side * 4.12, -5.28, 3.37, 0.02);
    tree(woods, side * 10, -9.9, 6.11, 0.08);
    chalet(woods, side * 6.93, -10.6, 4.63, side > 0 ? "#e4413b" : "#ce5838");
    chalet(woods, side * 11, -15.85, 5.83, side > 0 ? "#159295" : "#f0ac49");
  }
  chalet(woods, -2.85, -14.57, 1.85, "#de5545", true);
  chalet(woods, 1.95, -17.48, 4.37, "#ec8c36");
  tree(woods, -0.99, -10.73, 2.47, 0.08);
  tree(woods, 3.61, -9.14, 3.34, 0.06);
  for (let i = -4; i <= 4; i++)
    banks.add(drift, snow, v(i, -0.31, -5.1 - rng()), v(1.4, 0.79 + 0.4 * rng(), 2.2));
  banks.box("#145681", v(0, 0.16, -3.1), v(5.35, 0.33, 0.32));
  banks.box("#e93647", v(0, 0.345, -3.1), v(5.37, 0.104, 0.34));
  banks.box(snow, v(0, 0.417, -3.125), v(5.367, 0.068, 0.35), undefined, true);
  for (const s of [-1, 1]) {
    const pole = v(s * 2.183, 1.71, -3.21);
    banks.rod("#163558", pole, v(pole.x, 0, pole.z), 0.048);
    banks.orb("#ffcc35", pole, v(0.083, 0.083, 0.083), undefined, 0);
    banks.box(s > 0 ? "#fc364b" : "#1382da", v(pole.x + s * 0.31, 1.416, pole.z), v(0.624, 0.439, 0.038));
    for (let i = 0; i < 3; i++)
      banks.box(snow, v(pole.x + s * 0.31, 1.416, pole.z + 0.022),
        v(0.047, 0.292, 0.01), new Euler(0, 0, i * Math.PI / 3));
  }
  // The gondola crosses the valley on a shallow catenary.
  const height = (x: number) => 6.7 + 0.0065 * x * x + x * 0.119;
  for (let i = -40; i < 40; i += 4)
    woods.rod("#475881", v(i, height(i), -25), v(i + 4, height(i + 4), -25), 0.055, true);
  const car = new Model();
  car.rod(ledge, v(0, 0.04), v(0, -0.87), 0.05);
  car.box("#ec2535", v(0, -1.46), v(1.52, 1.319, 1.214), undefined, true);
  car.box("#1c3e62", v(0, -1.28), v(1.581, 0.617, 1.25), undefined, true);
  car.box("#e4f8ff", v(0, -0.808), v(1.41, 0.157, 1.24), undefined, true);
  car.box("#cf302f", v(0, -1.259, 0.611), v(0.087, 0.719, 0.079));
  const gondola = car.build(), second = gondola.clone();
  const forest = woods.build();
  forest.renderOrder = 3;
  scene.add(forest, banks.build(), gondola, second);
  const fans = paints.map((colour, i) => {
    const bird = penguin(colour);
    const side = i % 2 === 0 ? 1 : -1;
    bird.root.rotation.y = -side * 0.97;
    bird.root.scale.setScalar(i < 2 ? 0.88 : 1.05);
    bird.root.position.set(side * 3.18, 0, i < 2 ? -1.47 + i * 1.91 : 7.61 + (i - 2) * 1.3);
    scene.add(bird.root);
    return bird;
  });
  const keeper = penguin("#ec294a", true);
  keeper.root.position.set(0.566, 0, -0.319);
  keeper.root.rotation.y = -0.34;
  keeper.root.scale.setScalar(0.963);
  scene.add(keeper.root);
  return (t: number, menu: boolean, cheer: number, close: boolean) => {
    // At the steep TV camera angle only the rink and its snow banks can be in shot.
    forest.visible = sky.visible = gondola.visible = second.visible = !close;
    keeper.root.visible = menu;
    if (menu) keeper.animate(t, 0);
    for (let i = 0; i < fans.length; i++) {
      fans[i].animate(t + i * 1.6, cheer);
      fans[i].root.position.y += 0.131;
    }
    const x = ((t * 0.84 + 24) % 60) - 30;
    gondola.position.set(x, height(x), -25);
    const x2 = ((t * 0.84 + 54) % 60) - 30;
    second.position.set(x2, height(x2), -25);
  };
}

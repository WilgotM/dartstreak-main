import { isTV } from "@/tv";
import {
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  type Texture,
} from "three/webgpu";
import { Batch, Ribbon, tau, v } from "../miniGolf3d/art";
import { halfLane } from "./lane";
import type { Venue } from "./view";

const butter = "#ffcf48",
  cream = "#ffefc1",
  walnut = "#88472c",
  honey = "#e4933a";
const palette = {
  cove: ["#039cb1", "#ff5736", "#054364"],
  islands: ["#36a648", "#e85a30", "#104840"],
  aurora: ["#3652a7", "#de3165", "#172e5a"],
};
const spin = (angle: number) => new Quaternion().setFromAxisAngle(v(0, 0, 1), angle);

function backboard(venue: Venue) {
  const [trim, accent, base] = palette[venue];
  const art = document.createElement("canvas");
  art.width = 1536;
  art.height = 768;
  const c = art.getContext("2d");
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string | CanvasGradient,
  ) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const circle = (x: number, y: number, r: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  };
  function crown(edge: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(edge, 768);
    c.lineTo(edge, 256);
    c.quadraticCurveTo(edge, 146 + edge, 120, 146 + edge);
    c.lineTo(421, 146 + edge);
    c.bezierCurveTo(610, 146 + edge, 599, edge, 768, edge);
    c.bezierCurveTo(937, edge, 926, 146 + edge, 1115, 146 + edge);
    c.lineTo(1416, 146 + edge);
    c.quadraticCurveTo(1536 - edge, 146 + edge, 1536 - edge, 256);
    c.lineTo(1536 - edge, 768);
    c.closePath();
    c.fill();
  }
  crown(0, base);
  crown(12, trim);
  crown(32, "#fff9c9");
  crown(41, "#fb9f24");
  crown(55, accent);
  for (let i = 0; i < 8; i++) {
    const x = 95 + i * 67;
    const y = 228 - 72 * Math.max(0, (x - 420) / 145) ** 1.68;
    for (const xx of [x, 1536 - x]) {
      circle(xx, y + 2, 20, "#c32c20");
      circle(xx, y, 16, "#ffc533");
      circle(xx, y - 2, 12, "#fff9c2");
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = 139 + i * 32;
      c.fillStyle = i === 1 ? butter : cream;
      c.beginPath();
      c.moveTo(768 + s * 120, y);
      c.lineTo(768 + s * (202 + i * 18), y - 6);
      c.lineTo(768 + s * (190 + i * 18), y + 17);
      c.lineTo(768 + s * 114, y + 22);
      c.fill();
    }
  }
  for (const [r, fill] of [
    [144, base],
    [134, "#f99e16"],
    [119, "#fff0ad"],
    [111, trim],
  ] as const)
    circle(768, 165, r, fill);
  for (const [r, y, col] of [
    [106, 174, "#982f12"],
    [102, 165, "#ffaf17"],
    [87, 161, "#fff38d"],
  ] as const) {
    c.fillStyle = col;
    c.beginPath();
    for (let j = 0; j < 10; j++) {
      const angle = (tau * j) / 10,
        rad = j % 2 ? r * 0.51 : r;
      c.lineTo(768 + Math.sin(angle) * rad, y - Math.cos(angle) * rad);
    }
    c.fill();
  }
  const shade = c.createLinearGradient(0, 289, 0, 702);
  shade.addColorStop(0, "#020e23");
  shade.addColorStop(0.9, base);
  rect(27, 293, 1482, 650, 55, cream);
  rect(36, 305, 1464, 639, 49, trim);
  rect(57, 321, 1422, 612, 38, shade);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = 768 + s * (598 - i * 48);
      c.fillStyle = trim;
      c.beginPath();
      c.moveTo(x, 417);
      c.lineTo(x - 26 * s, 459);
      c.lineTo(x, 501);
      c.lineTo(x - s * 26, 501);
      c.lineTo(x - s * 52, 459);
      c.lineTo(x - s * 26, 417);
      c.fill();
    }
  const map = new CanvasTexture(art);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new Mesh(
    new PlaneGeometry(1.86, 0.93),
    new MeshBasicMaterial({ map, alphaTest: 0.47, side: DoubleSide }),
  );
  mesh.position.set(0, 0.334, -1.34);
  return mesh;
}

function bunting(b: Batch, ribbon: Ribbon, side: number, z: number) {
  const x = side * 1.12;
  const top = (t: number) =>
    v(
      x + side * 0.035 * Math.sin(t * Math.PI),
      0.62 - 0.148 * Math.sin(t * Math.PI),
      z + 2.36 * t,
    );
  for (const t of [0, 1]) {
    const p = top(t);
    b.rod(walnut, p.clone().setY(-0.33), p, 0.029);
    b.add("orb", butter, p, v(0.054, 0.055, 0.054));
    b.add("cylinder", cream, p.clone().add(v(0, -0.093)), v(0.035, 0.081, 0.035));
  }
  for (let i = 0; i < 10; i++) {
    const a = top(i / 10),
      p = top((i + 1) / 10);
    b.rod(cream, a, p, 0.008);
    const point = top((i + 0.5) / 10).add(v(side * 0.058, -0.169, 0.012));
    const col = ["#ff4834", "#ffb421", "#fffcdb", "#11b7b3", "#ff6488"][i % 5];
    ribbon.start();
    ribbon.pair(a.clone().lerp(p, 0.06), p.clone().lerp(a, 0.06), 0, col);
    ribbon.pair(point, point, 1, col);
  }
}

// The translucent coat over a second layer of maple lets mirrored pins and
// the ball show through the lacquer. No second camera or full-screen pass.
export function alley(parent: Group, venue: Venue, maple: Texture) {
  const [trim, accent, base] = palette[venue];
  const b = new Batch(),
    posts = new Batch(),
    cloth = new Ribbon(),
    gutters = new Ribbon(),
    bumpers = new Batch();
  const floor = new PlaneGeometry(halfLane * 2, 9);
  floor.rotateX(-Math.PI / 2);
  const wood = new Mesh(
    floor,
    new MeshPhongMaterial({
      map: maple,
      specular: "#60503d",
      shininess: 47,
      transparent: true,
      opacity: 0.81,
    }),
  );
  wood.position.z = 3.5;
  wood.receiveShadow = true;
  // Only 19% of this second layer shows through the lit lacquer.
  const undercoat = new Mesh(
    floor,
    isTV ? new MeshBasicMaterial({ map: maple }) : new MeshLambertMaterial({ map: maple }),
  );
  undercoat.position.set(0, -0.436, 3.5);
  parent.add(wood, undercoat, backboard(venue));

  b.add("box", base, v(0, -0.511, 3.3), v(1.72, 0.14, 9.6));
  b.add("box", base, v(0, -0.27, -1.34), v(1.7, 0.73, 0.081));
  for (const s of [-1, 1]) {
    const stripe = (x: number, y: number, w: number, h: number, col: string) =>
      b.add("box", col, v(x * s, y, 3.37), v(w, h, 9.26));
    stripe(0.55, -0.26, 0.033, 0.495, walnut);
    stripe(0.837, -0.217, 0.177, 0.47, walnut);
    stripe(0.834, -0.041, 0.173, 0.155, honey);
    stripe(0.834, 0.028, 0.184, 0.023, cream);
    stripe(0.834, 0.049, 0.156, 0.025, trim);
    stripe(0.834, 0.063, 0.078, 0.008, base);
    stripe(0.936, -0.225, 0.02, 0.128, trim);
    stripe(0.935, -0.302, 0.02, 0.027, cream);
    // Concave return channels. The ball drops below the wood when it enters one.
    gutters.start();
    for (let j = 0; j <= 18; j++) {
      const a = (j * Math.PI) / 18;
      const x = s * (0.645 - Math.cos(a) * 0.112),
        y = -0.014 - 0.104 * Math.sin(a);
      const c =
        j < 2 || j >= 17
          ? "#49728b"
          : j === 4 || j === 14
            ? "#31608a"
            : j > 6 && j < 12
              ? "#122746"
              : "#203b60";
      gutters.pair(v(x, y, -1.15), v(x, y, 7.99), j / 18, c);
    }
    const railX = s * (halfLane + 0.026);
    bumpers.add("box", accent, v(railX, 0.063, 3.5), v(0.055, 0.122, 6.63));
    bumpers.rod(butter, v(railX, 0.132, 0.18), v(railX, 0.132, 6.83), 0.03);
    for (let z = 0.42; z < 6.88; z += 0.405) {
      bumpers.add("box", cream, v(railX, 0.068, z), v(0.059, 0.034, 0.24));
      b.add(
        "box",
        z % 1.62 < 0.42 ? butter : cream,
        v(0.834 * s, 0.069, z),
        v(0.032, 0.006, 0.178),
      );
    }
    b.add("box", base, v(0.809 * s, 0.184, -0.65), v(0.122, 0.37, 1.58));
    b.add("box", trim, v(0.809 * s, 0.38, -0.65), v(0.134, 0.048, 1.6));
    b.add("box", accent, v(0.809 * s, 0.213, 0.16), v(0.151, 0.383, 0.059));
    b.add("cylinder", butter, v(0.809 * s, 0.425, 0.16), v(0.081, 0.042, 0.081));
    b.add("orb", cream, v(0.809 * s, 0.459, 0.16), v(0.06, 0.066, 0.06));
    for (let k = 0; k < 8; k++) {
      const z = 6.9 - k * 1.11;
      b.add("cylinder", walnut, v(s * 0.963, -0.483, z), v(0.108, 0.85, 0.108));
      b.add("cylinder", honey, v(s * 0.963, -0.03, z), v(0.117, 0.109, 0.117));
      b.add("cylinder", cream, v(s * 0.963, 0.022, z), v(0.1, 0.013, 0.1));
      b.add("cylinder", walnut, v(s * 0.963, 0.033, z), v(0.028, 0.016, 0.028));
      b.add("box", honey, v(s * 0.91, -0.345, z), v(0.072, 0.531, 0.079), spin(-s * 0.48));
    }
    bunting(posts, cloth, s, 0.32);
  }
  const guards = bumpers.build();
  const flags = cloth.mesh();
  flags.castShadow = false;
  parent.add(b.build(), guards, posts.build(false), flags, gutters.mesh());
  return guards;
}

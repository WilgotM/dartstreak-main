import { Group, Quaternion } from "three/webgpu";
import { Batch, tau, v } from "./art";
import { moverAt, type Mover, type SkyHole } from "./courses";

const pink = "#ff4385",
  cream = "#fff6dc",
  mint = "#28edcc",
  gold = "#ffbb27",
  ink = "#302351";
const rz = (a: number) => new Quaternion().setFromAxisAngle(v(0, 0, 1), a);
const disk = (b: Batch, color: string, y: number, r: number, h: number) =>
  b.add("cylinder", color, v(0, y), v(r, h, r));
function face(b: Batch) {
  for (const side of [-1, 1]) {
    b.add("orb", ink, v(0.35 * side, 0.72, 0.93), v(0.085, 0.124, 0.06));
    b.add("orb", pink, v(0.57 * side, 0.53, 0.819), v(0.145, 0.065, 0.037));
  }
  b.add("orb", ink, v(0, 0.52, 1), v(0.11, 0.055, 0.034));
}
function model(m: Mover) {
  const b = new Batch();
  switch (m.kind) {
    case "mallow":
      disk(b, "#ff9fc4", 0.24, 0.99, 0.31);
      disk(b, cream, 0.86, 1, 1.18);
      disk(b, pink, 1.4, 1.01, 0.14);
      disk(b, cream, 0.09, 0.91, 0.16);
      face(b);

      break;
    case "teacup":
      disk(b, pink, 0.12, 1, 0.21);
      disk(b, cream, 0.26, 0.74, 0.18);
      b.add("taper", "#ffafcf", v(0, 0.72), v(0.94, 0.89, 0.94), rz(Math.PI));
      disk(b, cream, 1.14, 0.99, 0.14);
      disk(b, "#984535", 1.214, 0.83, 0.03);
      for (let j = 0; j < 12; j++) {
        const a = (tau * j) / 12;
        b.add(
          "orb",
          gold,
          v(1 + 0.36 * Math.sin(a), 0.8 + 0.36 * Math.cos(a)),
          v(0.113, 0.113, 0.113),
        );
      }
      for (let j = 0; j < 8; j++)
        b.add(
          "orb",
          cream,
          v(0.83 * Math.sin((j * tau) / 8), 0.75, 0.83 * Math.cos((j * tau) / 8)),
          v(0.12, 0.12, 0.12),
        );
      break;
    case "scarab":
      b.add("orb", "#13405c", v(0, 0.56), v(1, 0.54, 0.99));
      b.add("orb", gold, v(0, 0.68), v(1.02, 0.37, 1));
      for (const side of [-1, 1]) {
        b.add("orb", "#13bfaf", v(0.365 * side, 0.86), v(0.55, 0.41, 0.81));
        b.add("orb", cream, v(0.32 * side, 0.68, 0.84), v(0.155, 0.155, 0.14));
        b.add("orb", ink, v(0.32 * side, 0.68, 0.95), v(0.085, 0.085, 0.085));
        for (let j = 0; j < 3; j++)
          b.rod(
            "#764039",
            v(0.64 * side, 0.59, (j - 1) * 0.52),
            v(1.12 * side, 0.08, (j - 1) * 0.64),
            0.078,
          );
      }
      b.add("rock", gold, v(0, 1.26), v(0.24, 0.18, 0.38));
      break;
    case "boulder":
      b.add("bush", "#915132", v(), v(1, 1, 1));
      for (let j = 0; j < 11; j++) {
        const a = (j * tau) / 11;
        b.add(
          "rock",
          j % 2 ? "#cb7945" : "#ab603b",
          v(0.69 * Math.sin(a), 0.69 * Math.cos(a), 0.36 * Math.sin(5 * a)),
          v(0.36, 0.39, 0.45),
        );
      }
      break;
    case "drone":
      disk(b, ink, 0.49, 1, 0.36);
      disk(b, mint, 0.41, 1.025, 0.075);
      b.add("orb", "#785eff", v(0, 0.67), v(0.82, 0.66, 0.82));
      b.add("orb", ink, v(0, 0.8, 0.55), v(0.75, 0.35, 0.32));
      for (const side of [-1, 1])
        b.add("orb", mint, v(0.29 * side, 0.82, 0.84), v(0.128, 0.17, 0.07));
      for (let i = 0; i < 10; i++)
        b.add(
          "orb",
          pink,
          v(0.94 * Math.sin((i * tau) / 10), 0.63, 0.94 * Math.cos((i * tau) / 10)),
          v(0.098, 0.098, 0.098),
        );
      break;
    case "piston":
      disk(b, "#392665", 0.78, 1, 1.53);
      for (const y of [0.11, 0.31, 1.39]) disk(b, "#ff337f", y, 1.017, 0.1);
      for (let j = 0; j < 12; j++) {
        const a = (tau * j) / 12;
        b.add(
          "box",
          gold,
          v(0.98 * Math.sin(a), 0.83, 0.98 * Math.cos(a)),
          v(0.16, 0.67, 0.17),
          rz(0.32),
        );
      }
  }
  const mesh = b.build();
  mesh.scale.set(m.radius, m.kind === "boulder" ? m.radius : 1, m.radius);
  return mesh;
}
export function attractions(h: SkyHole, group: Group) {
  const moving = h.movers.map((m) => {
    const mesh = model(m);
    group.add(mesh);
    if (m.kind !== "boulder") mesh.rotation.y = -h.heading;
    const shaft = new Batch();
    const press = m.kind === "mallow" || m.kind === "piston";
    if (press) {
      for (let j = 0; j < 7; j++)
        disk(
          shaft,
          m.kind === "mallow" ? (j % 2 ? pink : cream) : j === 4 ? mint : ink,
          (j + 0.5) / 7,
          0.285,
          1.01 / 7,
        );
    }
    const rod = shaft.build();
    if (press) group.add(rod);
    return (t: number) => {
      moverAt(m, t, mesh.position);
      if (press) {
        rod.position.copy(mesh.position).y += 1.36;
        rod.scale.y = 4.52 - rod.position.y;
      }
      if (m.kind === "boulder") {
        mesh.position.y += m.radius;
        mesh.rotation.z = -(mesh.position.x - m.origin.x) / m.radius;
      }
      if (m.kind === "teacup") mesh.rotation.y = m.phase + m.speed * t;
    };
  });
  const scenery = new Batch();
  for (const m of h.movers) {
    if (m.kind !== "piston" && m.kind !== "mallow") continue;
    const anchor = m.origin.clone().add(v(0, 4.52));
    scenery.add(
      "cylinder",
      m.kind === "mallow" ? pink : ink,
      anchor,
      v(m.radius * 0.6, 0.38, m.radius * 0.6),
    );
    scenery.add(
      "cylinder",
      m.kind === "mallow" ? cream : mint,
      anchor.clone().add(v(0, -0.17)),
      v(m.radius * 0.62, 0.08, m.radius * 0.62),
    );
  }
  for (const pad of h.pads) {
    const { origin: p, kind, radius: r } = pad;
    const b = new Batch();
    if (kind === "sand") {
      scenery.add("cylinder", "#ebaa54", p.clone().add(v(0, 0.017)), v(r, 0.032, r));
      for (let j = 0; j < 64; j++) {
        const a = j * 2.4,
          d = r * Math.sqrt(j / 65);
        scenery.add(
          "rock",
          j % 2 ? "#f8d48c" : "#bf813e",
          p.clone().add(v(d * Math.cos(a), 0.036, d * Math.sin(a))),
          v(0.061, 0.026, 0.041),
        );
      }
      continue;
    }
    const wind = kind === "twister",
      magnet = kind === "magnet";
    const color = wind ? "#fff0ad" : magnet ? "#ff3eae" : kind === "turbo" ? mint : pink;
    if (magnet) {
      // Flat inlaid horseshoe, with contrasting poles and orbiting sparks.
      const dir = Math.sign(p.x);
      for (let j = 0; j <= 22; j++) {
        const a = (j * Math.PI) / 22;
        scenery.add(
          "cylinder",
          j < 11 ? "#ff3eae" : "#34eaff",
          p.clone().add(v(dir * 1.03 * Math.sin(a), 0.018, 1.03 * Math.cos(a))),
          v(0.245, 0.035, 0.245),
        );
      }
      for (const side of [-1, 1]) {
        scenery.add(
          "box",
          side > 0 ? "#ff3eae" : "#34eaff",
          p.clone().add(v(-dir * 0.59, 0.02, side * 1.03)),
          v(1.2, 0.04, 0.48),
        );
        scenery.add(
          "box",
          cream,
          p.clone().add(v(-dir * 1.29, 0.02, side * 1.03)),
          v(0.34, 0.04, 0.48),
        );
      }
    }
    if (wind || magnet) {
      for (let j = 0; j < 56; j++) {
        const a = j * 0.45,
          height = wind ? 0.055 * j : 0.05;
        const d = r * (wind ? 0.08 + j * 0.01 : 0.44 + (j % 14) * 0.032);
        b.add(
          "orb",
          j % 3 ? color : cream,
          v(Math.sin(a) * d, height, Math.cos(a) * d),
          v(0.09, 0.058, 0.09),
        );
        if (wind) {
          const arc = (angle: number) =>
            v(Math.sin(angle) * d, height, Math.cos(angle) * d);
          b.rod(j % 3 ? "#ffdc87" : "#f29a32", arc(a), arc(a + 0.36), 0.065);
        }
      }
      for (let j = 0; j < 24; j++) {
        const a = (j * tau) / 24;
        scenery.add(
          "cylinder",
          color,
          p.clone().add(v(Math.sin(a) * r, 0.02, Math.cos(a) * r)),
          v(0.072, 0.034, 0.072),
        );
      }
    } else {
      for (const [ratio, c] of [
        [1, color],
        [0.9, cream],
        [0.81, ink],
      ] as const)
        scenery.add(
          "cylinder",
          c,
          p.clone().add(v(0, 0.045 - 0.035 * ratio)),
          v(r * ratio, 0.022, r * ratio),
        );
      for (let i = -1; i <= 1; i++)
        for (const side of [-1, 1]) {
          const z = r * (i * 0.32 - 0.14);
          const along = h.name === "express" && p.x < -1;
          const point = (x: number, z: number) =>
            p.clone().add(along ? v(z, 0.057, x) : v(x, 0.057, z));
          scenery.rod(
            i === 0 ? cream : color,
            point(0, z),
            point(side * r * 0.39, z + 0.23 * r),
            0.11,
            false,
          );
        }
      for (let i = 0; i < 16; i++)
        b.add(
          "orb",
          cream,
          v(
            r * 0.955 * Math.sin((i * tau) / 16),
            0.05,
            r * 0.955 * Math.cos((i * tau) / 16),
          ),
          v(0.065, 0.065, 0.065),
        );
    }
    const mesh = b.build(false);
    mesh.position.copy(p);
    group.add(mesh);
    moving.push((t) => {
      mesh.rotation.y = t * (wind ? 3.4 : 1.55) * Math.sign(p.x || 1);
    });
  }
  group.add(scenery.build());
  return (t: number) => moving.forEach((update) => update(t));
}

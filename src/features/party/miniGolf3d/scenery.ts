import { isTV } from "@/tv";
import { shadeBackdrop } from "./sky";
import {
  BackSide,
  BufferAttribute,
  Color,
  Fog,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  type Scene,
  type Vector3,
} from "three/webgpu";
import { Ribbon, Batch, randomSource, tau, v } from "./art";
import { at, type SkyHole } from "./courses";

const milk = "#fff3db",
  pink = "#ff5187",
  toffee = "#a34e32",
  gold = "#ffc641",
  cyan = "#33eaff",
  violet = "#492780",
  night = "#211749";
const ry = (a: number) => new Quaternion().setFromAxisAngle(v(0, 1, 0), a);

const candy = ["#fc508d", "#34e8cd", "#ffb835", "#ab63ee", "#ff824e"];

export function atmosphere(scene: Scene, h: SkyHole) {
  const [top, sky, horizon, low] = {
    candy: ["#8364ff", "#fb9fcf", "#ffdbbb", "#ff92bd"],
    desert: ["#218dd3", "#74d6f5", "#ffdfa1", "#e78950"],
    neon: ["#0c0937", "#431685", "#f24db3", "#251151"],
    jurassic: h.table
      ? ["#702460", "#ed5648", "#ffbe65", "#9c3541"]
      : ["#007dc4", "#53dbe7", "#fff6bd", "#66c98b"],
    carnival:
      h.name === "haunt"
        ? ["#171438", "#543385", "#eb89ab", "#291448"]
        : ["#353186", "#dc608e", "#ffcb87", "#783874"],
    toybox: ["#519fe4", "#b5ebff", "#fff0bb", "#df8756"],
    pirate: ["#147ce0", "#4bdafa", "#fff1c7", "#0eafbf"],
    sky: ["", "", "", ""],
  }[h.world].map((c) => new Color(c));
  const dome = new SphereGeometry(150, isTV ? 24 : 48, isTV ? 32 : 64),
    points = dome.getAttribute("position"),
    colors = [];
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i) / 150;
    const c =
      y < 0
        ? horizon.clone().lerp(low, Math.min(1, -y * 2))
        : horizon
            .clone()
            .lerp(sky, Math.min(1, y * 4))
            .lerp(top, Math.min(1, y * 1.35));
    colors.push(c.r, c.g, c.b);
  }
  dome.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  const background = new Mesh(
    dome,
    new MeshBasicMaterial({ side: BackSide, vertexColors: true, fog: false }),
  );
  shadeBackdrop(background, 10);
  scene.add(background);
  scene.fog = new Fog(h.world === "neon" ? 0x47206f : horizon, 30, 88);
}

function cake(b: Batch, p: Vector3, r: number, seed: number) {
  for (let j = 0; j < 4; j++) {
    const y = -j * r * 0.42;
    const d = r * (1 - j * 0.07);
    b.add(
      "cylinder",
      j % 2 ? toffee : "#f8a052",
      p.clone().add(v(0, y - r * 0.22)),
      v(d, r * 0.45, d),
    );
    b.add(
      "cylinder",
      j % 2 ? milk : candy[seed % 5],
      p.clone().add(v(0, y - 0.06 * r)),
      v(d * 1.03, r * 0.12, d * 1.03),
    );
  }
  for (let i = 0; i < 21; i++) {
    const a = (i * tau) / 21;
    b.add(
      isTV ? "petal" : "orb",
      milk,
      p.clone().add(v(Math.sin(a) * r, -r * 0.085, Math.cos(a) * r)),
      v(0.17, 0.14 + 0.081 * Math.sin(i * 4), 0.17).multiplyScalar(r),
    );
  }
}
function lolly(b: Batch, p: Vector3, size: number, seed: number, angle: number) {
  const q = ry(angle),
    top = p.clone().add(v(0, size * 2.7));
  b.rod(milk, p, top, size * 0.078);
  const axis = new Quaternion().setFromUnitVectors(v(0, 1), v(0, 0, 1).applyQuaternion(q));
  b.add("cylinder", candy[seed % 5], top, v(size, 0.36 * size, size), axis);
  for (let j = 0; j < 52; j++) {
    const a = j * 0.318,
      r = size * (0.018 + j * 0.017);
    b.add(
      isTV ? "petal" : "orb",
      milk,
      top.clone().add(v(Math.cos(a) * r, Math.sin(a) * r, 0.19 * size).applyQuaternion(q)),
      v(0.126, 0.126, 0.126).multiplyScalar(size),
    );
  }
}
function palm(b: Batch, p: Vector3, s: number) {
  const crown = p.clone().add(v(0.23, s, 0));
  b.rod("#965532", p, crown, s * 0.067);
  for (let j = 0; j < 9; j++) {
    const a = (j * tau) / 9,
      dir = v(Math.cos(a), 0, Math.sin(a));
    const bend = crown
      .clone()
      .addScaledVector(dir, s * 0.31)
      .add(v(0, s * (0.19 + 0.11 * Math.sin(5 * j))));
    const end = crown
      .clone()
      .addScaledVector(dir, s * 0.59)
      .add(v(0, -s * 0.13));
    const c = j % 2 ? "#339358" : "#75bc36";
    b.rod(c, crown, bend, s * 0.13, false);
    b.add(
      "pine",
      c,
      bend.clone().lerp(end, 0.5),
      v(0.11, 0.49, 0.11).multiplyScalar(s),
      new Quaternion().setFromUnitVectors(v(0, 1), end.sub(bend).normalize()),
    );
    if (j % 3 === 0)
      b.add(
        "orb",
        "#90442c",
        crown.clone().addScaledVector(dir, 0.1 * s),
        v(0.08, 0.095, 0.08).multiplyScalar(s),
      );
  }
}
function pyramid(b: Batch, p: Vector3, s: number) {
  for (let j = 0; j < 15; j++) {
    const d = s * (1 - j / 15);
    b.add(
      "box",
      j === 14 ? gold : j % 3 ? "#ffb151" : "#e79245",
      p.clone().add(v(0, s * j * 0.053)),
      v(d, s * 0.055, d),
      ry(0.32),
    );
  }
}
function tower(b: Batch, p: Vector3, r: number, height: number, i: number) {
  const top = p.clone().add(v(0, height));
  const c = [cyan, "#ff48be", "#9b6aff", "#ffe140"][i % 4];
  b.add("box", i % 2 ? night : "#372364", p.clone().add(v(0, height / 2)), v(r, height, r));
  b.add("box", c, top, v(r * 1.015, 0.15, r * 1.015));
  b.add("box", violet, top.clone().add(v(0, 0.35)), v(r * 0.78, 0.68, r * 0.78));
  if (i % 3 === 0) {
    b.rod("#7363de", top, top.clone().add(v(0, 3)), 0.075);
    b.add("orb", pink, top.clone().add(v(0, 3)), v(0.19, 0.19, 0.19));
  }
  for (let side = 0; side < 4; side++) {
    const q = ry((side * tau) / 4);
    for (let j = 1; j < height - 0.8; j += 1.24) {
      if (Math.sin(j * i + side) < -0.6) continue;
      b.add(
        "box",
        j % 3 < 1 ? "#634597" : c,
        top.clone().add(v(0, -j, r * 0.504).applyQuaternion(q)),
        v(r * 0.77, 0.21, 0.045),
        q,
      );
    }
  }
}

// Anchor the terrain to the playable mesh. Scenic props stay off the
// driving line, even on bends where a later section returns to the tee.
export function scenery(scene: Scene, h: SkyHole) {
  atmosphere(scene, h);
  const b = new Batch(),
    distant = new Batch(),
    moving: ((t: number) => void)[] = [];
  const rand = randomSource([...h.name].reduce((n, c) => n * 31 + c.charCodeAt(0), 11));
  const origin = h.route[Math.floor(h.route.length / 2)].centre.clone();
  const sweet = h.world === "candy",
    city = h.world === "neon";
  const clear = (p: Vector3, margin: number) =>
    h.route.every((s) => Math.hypot(s.centre.x - p.x, s.centre.z - p.z) > s.width + margin);
  const floor = h.floor - 3.1;
  distant.add(
    "cylinder",
    city ? "#20133e" : sweet ? "#97473c" : "#f5ac60",
    v(origin.x, floor - 0.5, origin.z),
    v(93, 1, 93),
  );
  for (let j = 0; j < 54; j++) {
    const a = j * 2.4,
      r = 12 + rand() * 43,
      size = 2 + rand() * 4;
    const p = origin
      .clone()
      .add(v(r * Math.sin(a), 0, r * Math.cos(a)))
      .setY(floor);
    if (!clear(p, size + 6)) continue;
    if (sweet) {
      p.y += rand() * 13;
      cake(distant, p, size, j);
      if (j % 2) lolly(distant, p, size * 0.51, j, a + Math.PI);
      else
        for (let k = 0; k < 3; k++)
          distant.add(
            "orb",
            candy[(k + j) % 5],
            p.clone().add(v((k - 1) * size * 0.48, 0)),
            v(0.31, 0.59, 0.31).multiplyScalar(size),
          );
    } else if (city) {
      tower(distant, p, size, 5 + rand() * (r < 23 ? 8 : 27), j);
    } else if (j % 3 === 0) pyramid(distant, p, size * 3.4);
    else {
      for (let k = 0; k < 4; k++)
        distant.add(
          "taper",
          ["#b95533", "#cc6839", "#eb8b46", "#ffb257"][k],
          p.clone().add(v(0, k * size * 0.62)),
          v(1 - k * 0.13, 0.68, 1 - k * 0.13).multiplyScalar(size),
        );
    }
  }
  for (let j = 0; j < 38; j++) {
    const a = (j * tau) / 38,
      p = origin.clone().add(v(Math.sin(a) * 51, 3 + rand() * 18, Math.cos(a) * 51));
    if (city) {
      for (let i = 0; i < 6; i++)
        distant.add(
          "orb",
          milk,
          p.clone().add(v(rand() * 12, rand() * 13, rand() * 7)),
          v(0.087, 0.087, 0.087),
        );
    } else
      for (let i = 0; i < 4; i++)
        distant.add(
          "orb",
          sweet ? (i % 2 ? milk : "#ffa6cc") : "#fff7dd",
          p.clone().add(v(i * 2, -Math.abs(i - 2) * 0.79)),
          v(3, 1 + rand() * 2.2, 2.4),
        );
  }
  // Extend each section into a continuous layered foundation. Curves,
  // banking and gaps share the exact same edges as the playable surface.
  const base = new Ribbon();
  const layers = sweet
    ? [milk, pink, "#fab367", milk, toffee, "#f29056", toffee]
    : city
      ? [violet, cyan, night, violet, night]
      : ["#f2ad5b", "#d67d45", "#eda456", "#d86d37", "#b95634", "#d7713e", "#ab472f"];
  const levels = city
    ? [0.17, 0.29, 0.41, 0.88, 1.05, 1.36]
    : [0.17, 0.42, 0.6, 1.32, 1.51, 2.38, 3.8, 20];
  for (const strip of h.strips) {
    const path = strip.sections;
    for (const side of [-1, 1]) {
      base.start();
      for (const s of path)
        base.pair(
          at(s, s.width * side, -0.17),
          at(s, (s.width + 1.75) * side, -0.17),
          0,
          layers[0],
        );
    }
    for (let layer = 0; layer < layers.length; layer++) {
      base.start();
      for (const [i, section] of [...path, ...path.slice().reverse(), path[0]].entries()) {
        const sign = i < path.length || i === path.length * 2 ? 1 : -1;
        const point = (k: number) =>
          at(section, sign * (section.width + 1.75), -0.17).add(v(0, 0.17 - levels[k]));
        base.pair(point(layer), point(layer + 1), 0, layers[layer]);
      }
    }
    if (sweet)
      for (let k = 0; k < path.length; k += 3)
        for (const side of [-1, 1]) {
          const s = path[k];
          b.add(
            "orb",
            milk,
            at(s, (s.width + 1.71) * side, -0.36),
            v(0.39, 0.28 + 0.16 * rand(), 0.45),
          );
          b.add(
            "petal",
            candy[k % 5],
            at(s, (s.width + 0.79) * side, -0.14),
            v(0.065, 0.056, 0.17),
            ry(k),
          );
        }
  }
  scene.add(base.mesh());
  // Supports under the bridges, plus the landmarks seen close up from the tee.
  let last = -10;
  for (const [index, s] of h.route.entries()) {
    if (s.s - last < 4.4 && index !== h.route.length - 1) continue;
    last = s.s;
    const p = s.centre.clone().add(v(0, -1.2));

    if (city) {
      const foot = p.clone().setY(floor);
      b.rod(violet, p, foot, 1.42);
      b.rod(cyan, p.clone().add(v(0, -1)), p.clone().add(v(0, -1.16)), 1.44);
    }
    const side = Math.floor(s.s / 4.4) % 2 ? 1 : -1;
    const edge = at(s, side * (s.width + 1.15), -0.36);
    if (!clear(edge, 0.68)) continue;
    const farSide = side * Math.sin(h.heading) > 0;
    if (sweet) {
      if (farSide) lolly(b, edge, 1 + rand() * 0.63, index, -h.heading);
      else
        for (let k = 0; k < 3; k++)
          b.add(
            "orb",
            candy[(index + k) % 5],
            edge.clone().addScaledVector(s.forward, (k - 1) * 0.52),
            v(0.34, 0.32 + 0.43 * rand(), 0.34),
          );
    } else if (!city) {
      if (farSide) palm(b, edge, 2.8 + rand() * 2.3);
      else
        for (let k = 0; k < 5; k++)
          b.add(
            "rock",
            "#c87b48",
            edge.clone().addScaledVector(s.forward, (k - 2) * 0.36),
            v(0.35, 0.47 * rand() + 0.17, 0.37),
          );
    } else {
      const cap = edge.clone().add(v(0, farSide ? 3.4 : 1.55));
      b.rod(violet, edge, cap, 0.18);
      b.rod(index % 3 ? cyan : pink, cap, cap.clone().add(v(0, 0.93)), 0.14);
    }
  }
  if (city) {
    for (let i = -8; i <= 8; i++) {
      distant.add(
        "box",
        "#503692",
        origin
          .clone()
          .setY(floor + 0.018)
          .add(v(4 * i)),
        v(0.065, 0.032, 72),
      );
      distant.add(
        "box",
        "#503692",
        origin
          .clone()
          .setY(floor + 0.018)
          .add(v(0, 0, 4 * i)),
        v(72, 0.032, 0.065),
      );
    }
    for (let i = 0; i < 9; i++) {
      const car = new Batch();
      car.add("box", i % 2 ? pink : cyan, v(), v(2.4, 0.42, 0.98));
      car.add("box", night, v(0, 0.32), v(1.37, 0.37, 0.87));
      car.add("box", milk, v(1.22), v(0.06, 0.27, 0.87));
      const mesh = car.build(false);
      scene.add(mesh);
      moving.push((t) =>
        mesh.position.set(
          origin.x + ((i * 17 + t * 7) % 68) - 34,
          floor + 1 + (i % 3),
          origin.z + (i - 4) * 4,
        ),
      );
    }
  } else if (!sweet) {
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14,
        p = origin
          .clone()
          .add(v(16 * Math.sin(a), 0, 16 * Math.cos(a)))
          .setY(floor + 0.04);
      if (i % 3 === 0) distant.add("cylinder", "#35c9ba", p, v(5, 0.07, 5));
      else palm(distant, p, 4.8);
    }
  }
  landmarks(h, b);
  scene.add(b.build(), distant.build(false));
  return (t: number) => moving.forEach((f) => f(t));
}

// Landmarks align with track-local axes, so a gate can span a bend
// without clipping the bank or lying across a neighbouring lane.
function landmarks(h: SkyHole, b: Batch) {
  const sweet = h.world === "candy",
    city = h.world === "neon";
  const section = (distance: number) =>
    h.route.find((s) => s.s >= distance) ?? h.route.at(-1);
  if (h.name === "press" || h.name === "circuit") {
    for (const m of h.movers) {
      const candyPress = m.kind === "mallow";
      if (candyPress && m.origin.x !== 0) continue;
      const s = section(2 - m.origin.z);
      const reach = s.width + 0.74;
      for (const side of [-1, 1]) {
        const foot = at(s, side * reach, -0.2);
        b.rod(candyPress ? milk : night, foot, foot.clone().add(v(0, 4.92)), 0.19);
        for (let i = 0; i < 8; i++)
          b.add(
            "cylinder",
            candyPress ? pink : cyan,
            foot.clone().add(v(0, 0.35 + i * 0.59)),
            v(0.196, 0.16, 0.196),
          );
      }
      b.rod(
        candyPress ? pink : violet,
        at(s, -reach, 4.61),
        at(s, reach, 4.61),
        0.38,
        false,
      );
      b.rod(candyPress ? milk : cyan, at(s, -reach, 4.83), at(s, reach, 4.83), 0.09);
    }
  }
  if (h.name === "express" || h.name === "skyline" || h.name === "ribbon") {
    const distances =
      h.name === "express"
        ? [4, 7, 10, 23, 26, 29, 32]
        : sweet
          ? [5, 12, 18, 24, 30]
          : [7, 10, 17];
    for (const [j, d] of distances.entries()) {
      const s = section(d);
      const point = (i: number) =>
        at(
          s,
          (s.width + 0.53) * Math.cos((i * Math.PI) / 12),
          -0.18 + 3.6 * Math.sin((i * Math.PI) / 12),
        );
      for (let k = 0; k < 12; k++) {
        b.rod(
          sweet ? candy[(j + k) % 5] : j % 2 ? pink : cyan,
          point(k),
          point(k + 1),
          sweet ? 0.15 : 0.074,
        );
        if (sweet) b.add("orb", milk, point(k), v(0.19, 0.19, 0.19));
      }
    }
  }
  if (h.name === "soda") {
    for (const side of [-1, 1]) {
      const foot = v(side * 4.2, -0.18, -8.6);
      const color = side < 0 ? "#31b8ff" : pink;
      for (const [y, r, height, c] of [
        [0.28, 0.72, 0.56, color],
        [1.14, 0.72, 1.17, milk],
        [1.8, 0.72, 0.29, color],
        [2.12, 0.54, 0.42, color],
        [2.67, 0.33, 0.79, color],
        [3.1, 0.42, 0.18, gold],
      ] as const) {
        b.add("cylinder", c, foot.clone().add(v(0, y)), v(r, height, r));
      }
      for (let i = 0; i < 11; i++) {
        const r = 0.084 + 0.07 * Math.sin(i * 3.5);
        b.add(
          "orb",
          i % 2 ? color : milk,
          foot.clone().add(v(0.48 * Math.sin(i * 2), 3.34 + i * 0.19, 0.28 * Math.cos(i))),
          v(r, r, r),
        );
      }
    }
  }
  if (!city && !sweet) {
    const points =
      h.name === "canyon"
        ? [5, 26, 39, 54]
        : h.name === "pharaoh"
          ? [6, 17, 28, 37]
          : h.name === "dunes"
            ? [7, 18, 26]
            : [4, 19];
    for (const d of points) {
      const s = section(d);
      for (const side of [-1, 1]) {
        const p = at(s, side * (s.width + 0.94), -0.25);
        if (h.name === "dunes" || h.name === "beetles") {
          const c = "#359961";
          b.rod(c, p, p.clone().add(v(0, 2.1)), 0.29);
          b.add("orb", c, p.clone().add(v(0, 2.1)), v(0.29, 0.31, 0.29));
          for (const dir of [-1, 1]) {
            const a = p.clone().add(v(0, dir > 0 ? 0.73 : 1.04)),
              end = a.clone().addScaledVector(s.forward, dir * 0.51);
            b.rod(c, a, end, 0.157);
            b.rod(c, end, end.clone().add(v(0, 0.59)), 0.16);
            b.add("orb", pink, end.clone().add(v(0, 0.64)), v(0.13, 0.135, 0.13));
          }
        } else {
          const high = h.name === "pharaoh" ? 3.46 : 2.41;
          b.add("taper", "#da8641", p.clone().add(v(0, high * 0.5)), v(0.46, high, 0.46));
          for (const y of [0.23, 0.47, high - 0.48, high - 0.22, high])
            b.add(
              "cylinder",
              y === high ? gold : "#1ca29a",
              p.clone().add(v(0, y)),
              v(0.48, 0.16, 0.48),
            );
          b.add("cone", gold, p.clone().add(v(0, high + 0.46)), v(0.48, 0.84, 0.48));
        }
      }
    }
  }
  if (h.table) {
    const s = section(h.route.at(-1).s - 6.75);
    for (const side of [-1, 1]) {
      const p = at(s, side * (s.width + 0.71));
      const c = city ? cyan : sweet ? pink : gold;
      b.rod(c, p, p.clone().add(v(0, 2.84)), 0.106);
      for (let i = 0; i < 5; i++) {
        const a = (tau * i) / 5;
        b.rod(
          c,
          p.clone().add(v(0, 3)),
          p
            .clone()
            .add(v(0, 3 + Math.cos(a) * 0.67))
            .addScaledVector(s.forward, Math.sin(a) * 0.67),
          0.21,
          false,
        );
      }
      b.add("orb", milk, p.clone().add(v(0, 3)), v(0.32, 0.32, 0.32));
    }
  }
}

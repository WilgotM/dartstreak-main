import { isTV } from "@/tv";
import {
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Scene,
  type Vector3,
} from "three/webgpu";
import { Batch, randomSource, Ribbon, tau, v } from "./art";
import { at, ease, type SkyHole } from "./courses";
import { atmosphere } from "./scenery";
import { show, assembly, mount, pi, tilt, yaw, gold, cream, red, type Stage } from "./show";
import { egg, hatchling, jungleActor, longneck, pterosaur, tyrant } from "./dinosaurs";
import { ridePoint } from "./rides";

function canopy(stage: Stage, h: SkyHole) {
  const { scene, b, floor, ticks } = stage;
  const lava = !!h.table;
  const rand = randomSource(830 + h.route.length);
  const leaves = new Ribbon();
  const water = new Mesh(
    new PlaneGeometry(230, 230),
    new MeshBasicMaterial({ color: lava ? "#ff6024" : "#1cabc0" }),
  );
  water.rotation.x = -pi / 2;
  water.position.y = floor;
  if (isTV) water.renderOrder = 8;
  scene.add(water);
  function fern(p: Vector3, r: number) {
    for (let j = 0; j < 8; j++) {
      const a = 2.4 * j,
        dx = Math.sin(a),
        dz = Math.cos(a);
      const length = r * (0.78 + rand() * 0.45);
      leaves.start();
      for (let i = 0; i < 5; i++) {
        const u = i / 4,
          w = Math.sin(pi * u) * r * 0.23;
        const mid = p
          .clone()
          .add(
            v(dx * u * length, r * (Math.sin(u * 2.85) * 0.41 + 0.34 * u), dz * u * length),
          );
        leaves.vertex(mid.clone().add(v(-dz * w, -w * 0.53, dx * w)), 0, u, "#087642");
        leaves.vertex(mid, 0.5, u, j % 2 ? "#a5e83e" : "#5fc837");
        leaves.vertex(mid.clone().add(v(dz * w, -w * 0.53, -dx * w)), 1, u, "#138941");
        leaves.next();
      }
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = (i * tau) / 26,
      r = 29 + rand() * 12;
    const x = 2 + r * Math.sin(a),
      z = -14 + r * Math.cos(a);
    if (h.route.some((s) => (x - s.centre.x) ** 2 + (z - s.centre.z) ** 2 < 15 ** 2))
      continue;
    const height = 7 + rand() * 17;
    b.add(
      "taper",
      lava ? "#573453" : "#326567",
      v(x, floor + height * 0.31, z),
      v(6.7, height, 6.1),
    );
    b.add(
      "rock",
      lava ? "#753f42" : "#46955d",
      v(x, floor + height * 0.76, z),
      v(5.9, height * 0.18, 5.3),
    );
    for (let j = 0; j < 3; j++)
      b.add(
        "bush",
        cream,
        v(x * 1.35 + j * 4, 16 + (i % 4) * 3, z * 1.38),
        v(7, j === 1 ? 4 : 2.1, 4),
      );
  }
  // Vegetation clusters sit outside the swept width of every lane.
  for (let i = 0; i < 86; i++) {
    const x = rand() * 54 - 24,
      z = rand() * 56 - 43;
    if (
      h.route.some(
        (s) => (x - s.centre.x) ** 2 + (z - s.centre.z) ** 2 < (s.width + 3.45) ** 2,
      )
    )
      continue;
    const near =
      h.route.some((s) => (x - s.centre.x) ** 2 + (z - s.centre.z) ** 2 < 16 ** 2) ||
      (Math.sign(x) !== stage.side && Math.abs(x) < 20);
    const y = floor + rand() * 2.2;
    b.add("bush", lava ? "#4a3246" : "#786147", v(x, y, z), v(3.2, 2.4, 3.55));
    if (lava) {
      b.add("rock", "#fe9628", v(x, y + 1, z), v(1.64, 1.9, 1.81));
      continue;
    }
    b.add("bush", "#68a633", v(x, y + 1.23, z), v(3.12, 1.61, 3.51));
    if (!near && i % 3) {
      const high = 4 + rand() * 6.4;
      b.add("taper", "#73422f", v(x, y + high * 0.5, z), v(0.65, high, 0.64));
      for (let j = 0; j < 4; j++)
        b.add(
          "bush",
          ["#127456", "#0c9557", "#48bc46", "#99d930"][j],
          v(x + 1.7 * Math.sin(2.4 * j), y + high + 0.55 * j, z + 1.68 * Math.cos(2.4 * j)),
          v(2.67, 1.96, 2.48),
        );
      for (let j = 0; j < 3; j++)
        b.rod(
          "#126b38",
          v(x + j - 1, y + high, z + 1.54),
          v(x + j - 1, y + high * 0.54 + rand(), z + 1.54),
          0.085,
          false,
        );
    } else fern(v(x, y + 2.42, z), 1.85);
  }
  for (let i = 0; i < h.route.length; i += 6) {
    const s = h.route[i];
    for (const side of [-1, 1]) {
      const p = at(s, side * (s.width + 0.79), -0.84);
      b.add("rock", lava ? "#673345" : "#8c5440", p, v(1.21, 1.1, 1.31));
      b.add(
        "rock",
        lava ? "#fa6428" : "#66aa31",
        p.clone().add(v(0, 0.61)),
        v(1.1, 0.46, 1.25),
      );
      if (i % 12 === 0 && !lava) {
        fern(p.clone().add(v(0, 0.94)), 0.82 + rand() * 0.52);
        if (rand() > 0.36)
          for (let k = 0; k < 4; k++)
            b.add(
              "petal",
              k % 2 ? gold : "#ff4d61",
              p.clone().add(v(0.19 * Math.sin(k * 1.57), 1.68, 0.19 * Math.cos(k * 1.57))),
              v(0.19, 0.27, 0.19),
            );
      }
    }
  }
  scene.add(leaves.mesh());
  const ripples = new Batch();
  for (let j = 0; j < 160; j++)
    ripples.add(
      "petal",
      j % 3 ? (lava ? gold : "#44d7be") : cream,
      v(rand() * 48 - 22, floor + 0.04, rand() * 51 - 42),
      v(0.26 + rand(), 0.036, 0.12),
    );
  const current = mount(scene, ripples);
  ticks.push((t) => {
    current.position.x = 0.72 * Math.sin(t * 0.8);
    current.position.z = 0.22 * Math.cos(t * 1.2);
  });
}
function fossils(stage: Stage, h: SkyHole) {
  const { b, scene, ticks } = stage;
  for (let i = 6; i < 94; i += 9) {
    const s = h.route[i];
    for (const side of [-1, 1]) {
      let p = at(s, side * (s.width + 0.55));
      for (let j = 1; j <= 6; j++) {
        const a = (j * pi) / 14;
        const q = at(s, side * (s.width + 0.55) * Math.cos(a), 4.6 * Math.sin(a));
        b.rod(cream, p, q, 0.24);
        p = q;
      }
      b.add("bush", "#fff6da", p, v(0.34, 0.32, 0.32));
    }
  }
  const ride = h.pads[0].ride;
  const stream = new Ribbon(),
    foam = new Batch();
  for (let i = 0; i <= 60; i++) {
    const u = i / 60,
      p = ridePoint(ride, u, v());
    p.y -= 0.16;
    const w = Math.min(1, Math.sin(pi * u) * 4);
    for (const x of [-1.4, -1.16, 0, 1.16, 1.4])
      stream.vertex(
        p.clone().add(v(x * w, 0.05 * x * x, -x * w * 0.37)),
        x,
        u,
        Math.abs(x) > 1.2 ? cream : x === 0 ? "#26fff4" : "#139ad4",
      );
    stream.next();
  }
  scene.add(stream.mesh());
  for (let j = 0; j < 11; j++) {
    const p = v(-17 + j * 0.66, -1, -13);
    b.rod(j % 2 ? "#50ebef" : "#39c5fd", p, p.clone().add(v(0, -8, 0)), 0.77, false);
    b.add("box", "#5e5446", p.clone().add(v(0, -3.96, -1.3)), v(1, 8, 1.91));
    for (let i = 0; i < 4; i++)
      foam.add(
        "bush",
        i % 2 ? "#bafff7" : cream,
        p.clone().add(v(0, -7 + 0.31 * i, i * 0.46)),
        v(0.81, 0.8, 0.86),
      );
  }
  const spray = mount(scene, foam);
  ticks.push((t) => {
    spray.position.y = 0.26 * Math.sin(5.4 * t);
  });
}
function volcano(stage: Stage, h: SkyHole) {
  const { scene, floor, b, ticks } = stage;
  const p = v(h.cup.x + 4, floor, h.cup.z - 12);
  for (let i = 0; i < 7; i++) {
    const r = 11 - i * 1.23;
    b.add(
      "taper",
      i === 6 ? "#fe5725" : i % 2 ? "#5d3448" : "#763c42",
      p.clone().add(v(0, 1.44 * i)),
      v(r, 2.4, r),
    );
  }
  for (let i = 0; i < 9; i++) {
    const d = v(Math.sin(i * 2.4), 0, Math.cos(i * 2.4));
    b.rod(
      gold,
      p.clone().addScaledVector(d, 2.6).add(v(0, 9)),
      p.clone().addScaledVector(d, 11),
      0.28,
    );
  }
  const blast = new Batch();
  for (let i = 0; i < 34; i++)
    blast.add(
      "rock",
      i % 2 ? gold : red,
      v(2.2 * Math.sin(i * 2.4), 1 + (i % 6), 2.2 * Math.cos(i * 2.4)),
      v(0.41, 0.72, 0.44),
    );
  const plume = mount(scene, blast, p.clone().add(v(0, 8)));
  const rock = new Batch();
  rock.add("bush", "#683246", v(), v(2.3, 2.3, 2.3));
  for (let j = 0; j < 6; j++)
    rock.add(
      "cone",
      j % 2 ? gold : red,
      v(-j * 0.74, j * 0.95),
      v(2 - j * 0.21, 4.7, 2 - j * 0.21),
      tilt(0.72),
    );
  const meteor = mount(scene, rock);
  ticks.push((t, phase, ball, view) => {
    const finish = view.mode === "play" && view.sunk;
    const u = finish ? ease((phase - 1) / 2) : (t * 0.13) % 1;
    meteor.position.set(p.x - 21 + u * 24, p.y + 31 - u * 24, p.z - 3);
    plume.scale.y = 0.48 + 1.42 * Math.max(0, Math.sin(t * 2.7)) ** 3;
    plume.rotation.y = t;
  });
}
export function jungle(scene: Scene, h: SkyHole) {
  atmosphere(scene, h);
  const stage = show(scene, h),
    { b, ticks } = stage;
  canopy(stage, h);
  stage.actors(jungleActor);
  if (h.name === "valley") {
    longneck(stage);
    for (const foot of h.movers) {
      const p = foot.origin.clone();
      p.y = 0.013;
      b.add("petal", "#639b34", p, v(0.81, 0.021, 0.78));
      for (let i = -1; i <= 1; i++)
        b.add("petal", "#639b34", p.clone().add(v(0.56 * i, 0, 1)), v(0.23, 0.021, 0.28));
    }
    const palm = new Batch();
    palm.rod("#a76a34", v(), v(0, 5), 0.26);
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8;
      palm.add(
        "petal",
        j % 2 ? "#47ba3c" : "#a8e337",
        v(1.15 * Math.sin(a), 5.18, 1.15 * Math.cos(a)),
        v(0.54, 0.18, 1.76),
        yaw(a),
      );
    }
    const tree = mount(scene, palm, v(-5.3, -0.56, -17));
    ticks.push((t, phase, ball, view) => {
      const u = view.mode === "menu" ? t % 5 : phase;
      tree.rotation.z = -1.58 * ease((u - 0.35) / 0.8);
    });
  }
  if (h.name === "eggs") {
    for (const [x, y, z] of [
      [7, -1.34, -5],
      [7, -2, -13],
      [21, -4, -7],
    ]) {
      b.add(
        "taper",
        "#8d573a",
        v(x, (stage.floor + y) / 2, z),
        v(2.42, y - stage.floor, 2.42),
      );
      b.add("cylinder", "#b4d453", v(x, y, z), v(2.13, 0.37, 2.13));
      for (let j = 0; j < 19; j++) {
        const a = (j * tau) / 19;
        b.add(
          "box",
          j % 2 ? "#cc772d" : "#a54b30",
          v(x + 2 * Math.cos(a), y + 0.4 + 0.16 * (j % 3), z + 2 * Math.sin(a)),
          v(0.45, 0.64, 2),
          yaw(-a),
        );
      }
      for (let j = 0; j < 3; j++)
        egg(b, v(x - 1 + j, y + 1.18, z - 0.71), 0.62, j % 2 ? red : gold);
      const cap = new Batch();
      cap.add("orb", cream, v(), v(1.18, 0.63, 1.12));
      for (let j = 0; j < 8; j++)
        cap.add(
          "cone",
          cream,
          v(Math.sin((j * pi) / 4), -0.27, Math.cos((j * pi) / 4)),
          v(0.34, 0.79, 0.34),
          tilt(pi),
        );
      const top = mount(scene, cap, v(x, y + 1, z + 0.41));
      b.add("orb", cream, v(x, y + 0.46, z + 0.41), v(1.22, 0.96, 1.13));
      ticks.push((t) => {
        const open = ease((Math.sin(t * 2.3 + z) + 0.21) * 2);
        top.position.y = y + 1.26 + 2.93 * open;
        top.rotation.z = 0.51 * open;
      });
      const baby = hatchling(scene, v(x, y + 1, z + 0.41));
      baby.rotation.y = -1.1;
      baby.scale.setScalar(0.78);
      ticks.push((t) => {
        baby.position.y = y + 0.12 + 1.63 * Math.max(0, Math.sin(2.3 * t + z));
        baby.rotation.z = 0.16 * Math.sin(3 * t);
      });
    }
  }
  if (h.name === "fossils") fossils(stage, h);
  if (h.name === "rex") {
    tyrant(stage);
    for (let i = 0; i < 3; i++)
      for (const s of [-1, 1]) {
        const p = v(0, 0.034, -6 - i * 1.45);
        b.rod(i === 1 ? red : gold, p, p.clone().add(v(s * 3, 0, 1.28)), 0.23, false);
      }
    for (const side of [-1, 1]) {
      const debris = new Batch();
      for (let j = 0; j < 11; j++)
        debris.add(
          "rock",
          j % 2 ? "#97533d" : "#d49354",
          v(Math.sin(j), j % 3, -j * 0.41),
          v(0.61, 0.67, 0.67),
        );
      const rocks = mount(scene, debris, v(side * 5.9, 0, -13));
      ticks.push((t, phase, ball, view) => {
        const u = view.mode === "menu" ? (t * 0.38) % 1 : ease((-ball.z - 4) / 13);
        rocks.position.y = 1 - 7 * u * u;
        rocks.rotation.x = u * 3;
      });
    }
  }
  if (h.table) volcano(stage, h);
  stage.transport((g, ride) => {
    if (ride.kind === "shell") {
      const shell = new Batch();
      shell.add("orb", cream, v(0, 0.11), v(1.14, 0.79, 1.17));
      shell.add("orb", "#1a9974", v(0, 0.51), v(1.1, 0.49, 1.14));
      for (let i = 0; i < 10; i++) {
        const a = (tau * i) / 10;
        shell.add("cone", cream, v(Math.sin(a), 0.69, Math.cos(a)), v(0.35, 0.82, 0.35));
      }
      mount(g, shell, v(0, -0.52));
    }
    if (ride.kind === "bird") {
      const wings = pterosaur(assembly(g, v(0, 1.03)));
      ticks.push(wings);
    }
  });
  if (!h.table) {
    const bird = assembly(scene),
      wings = pterosaur(bird);
    bird.scale.setScalar(0.68);
    ticks.push((t) => {
      wings(t);
      bird.position.set(
        -14 * Math.cos(0.28 * t),
        7.4 + Math.cos(1.4 * t),
        -26 + 7 * Math.sin(0.28 * t),
      );
      bird.rotation.y = 0.28 * t + pi;
    });
  }
  return stage.finish();
}

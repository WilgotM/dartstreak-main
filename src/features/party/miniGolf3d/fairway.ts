import {
  CircleGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
} from "three/webgpu";
import {
  armAngle,
  bowlDepth,
  depression,
  at,
  cupRadius,
  radius,
  railHeight,
  type Section,
  type SkyHole,
} from "./courses";
import { Batch, paint, randomSource, Ribbon, tau, v } from "./art";

function grassTexture(world: SkyHole["world"]) {
  const [a, b] = {
    sky: ["#70c941", "#8cd949"],
    candy: ["#36ccaf", "#5edcbc"],
    desert: ["#ffcb71", "#ffe094"],
    neon: ["#323677", "#41498d"],
  }[world];
  const rand = randomSource(182);
  return paint(512, (ctx) => {
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = b;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillRect(256, 256, 256, 256);
    if (world === "neon") {
      ctx.strokeStyle = "#5262a5";
      ctx.lineWidth = 4;
      for (let i = 0; i < 512; i += 128)
        for (let j = 0; j < 512; j += 128) ctx.strokeRect(i, j, 128, 128);
      return;
    }
    for (let i = 0; i < 43000; i++) {
      const x = rand() * 512,
        y = rand() * 512;
      ctx.fillStyle = rand() > 0.46 ? "#efff9035" : "#12663a21";
      ctx.fillRect(x, y, 0.65 + rand() * 1.3, 1 + rand() * 3);
    }
    for (let i = 0; i < 600; i++) {
      const x = rand() * 512,
        y = rand() * 512;
      ctx.strokeStyle = i % 2 ? "#29732d38" : "#faff7a38";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2, y + 3);
      ctx.lineTo(x + 3, y - 1);
      ctx.stroke();
    }
  });
}

function woodTexture() {
  const rand = randomSource(43);
  return paint(256, (ctx) => {
    ctx.fillStyle = "#ffca94";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 68; i++) {
      const a = rand() * 256,
        phase = rand() * tau;
      ctx.strokeStyle = rand() > 0.4 ? "#79362529" : "#fffbd340";
      ctx.lineWidth = rand() ** 3 * 7 + 0.45;
      ctx.beginPath();
      for (let y = -4; y <= 260; y += 2) {
        const x =
          a + 3 * Math.sin((y * tau) / 256 + phase) + Math.cos((y * tau) / 64 + phase);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "#68311c70";
    ctx.fillRect(0, 0, 256, 2);
    ctx.fillStyle = "#ffeabc";
    ctx.fillRect(0, 2, 256, 2);
  });
}

function surface(hole: SkyHole, group: Group, detail: Batch) {
  const turf = new Ribbon(),
    timber = new Ribbon(),
    trim = new Ribbon();
  const palette = {
    candy: ["#e53676", "#fff9dd", "#fb579c"],
    desert: ["#90452a", "#ffd276", "#e78746"],
    neon: ["#452589", "#36e6ff", "#ec3ca2"],
    sky: null,
  }[hole.world];
  const beams = [
    // distance from inside rail, height, paint on face leading to next point
    [0, -0.07, "#b47251"],
    [0, railHeight - 0.07, "#febb72"],
    [0.048, railHeight, "#f7ba77"],
    [0.31, railHeight, "#ea9252"],
    [0.38, railHeight - 0.075, "#c9784d"],
    [0.38, -0.12, "#753d37"],
    [0.32, -0.22, "#754736"],
    [0, -0.22, "#733e38"],
  ] as const;
  function rail(sections: Section[], side: number) {
    for (let i = 0; i < beams.length; i++) {
      const [x0, y0, colour] = beams[i],
        [x1, y1] = beams[(i + 1) % beams.length];
      timber.start();
      for (const s of sections) {
        timber.pair(
          at(s, side * (s.width + x0), y0),
          at(s, side * (s.width + x1), y1),
          s.s / 2.5,
          palette ? palette[i === 2 ? 1 : i === 3 || i === 1 ? 2 : 0] : colour,
        );
      }
    }
    // A continuous pale inlay helps read the inside of a loop from the tee.
    trim.start();
    for (const s of sections)
      trim.pair(
        at(s, side * (s.width - 0.003), 0.32),
        at(s, side * (s.width - 0.003), 0.37),
        0,
        palette?.[1] ?? "#ffeaa9",
      );

    let lastPost = -100;
    for (const [i, s] of sections.entries()) {
      if (palette) continue;
      if (s.s - lastPost < 3.2 && i !== sections.length - 1) continue;
      if (s.surface === "loop" || s.surface === "slide") continue;
      lastPost = s.s;
      const q = new Quaternion().setFromUnitVectors(v(0, 1, 0), s.normal);
      const x = side * (s.width + 0.21);
      detail.add("cylinder", "#975033", at(s, x, 0.1), v(0.25, 0.88, 0.25), q);
      detail.add("cylinder", "#ffc270", at(s, x, 0.548), v(0.205, 0.022, 0.205), q);
      detail.add("cylinder", "#71372c", at(s, x, 0.562), v(0.067, 0.032, 0.067), q);
      detail.add("cylinder", "#ffc847", at(s, x, 0.39), v(0.255, 0.069, 0.255), q);
    }
  }
  function cap(s: Section, sign: number) {
    const q = new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(s.right, s.normal, s.forward.clone().negate()),
    );
    detail.add(
      "box",
      palette?.[0] ?? "#b56336",
      at(s, 0, 0.09).addScaledVector(s.forward, 0.16 * sign),
      v(s.width * 2 + 0.45, 0.62, 0.32),
      q,
    );
    detail.add(
      "box",
      palette?.[1] ?? "#f7ad5a",
      at(s, 0, 0.41).addScaledVector(s.forward, 0.16 * sign),
      v(s.width * 2 + 0.45, 0.06, 0.32),
      q,
    );
  }
  for (const strip of hole.strips) {
    const { sections } = strip;
    if (strip.startRail) cap(sections[0], -1);
    if (strip.endRail) cap(sections.at(-1), 1);
    turf.start();
    timber.start();
    const across = Array.from({ length: 63 }, (_, i) => (i - 31) / 32);
    for (const s of sections) {
      const w = s.width;
      const shade = s.surface === "loop" ? "#dcffcf" : "#ffffff";
      for (const x of [
        -w,
        -w + 0.13,
        -w + 0.35,
        ...across.map((f) => f * (w - 0.35)),
        w - 0.35,
        w - 0.13,
        w,
      ]) {
        const colour =
          Math.abs(x) === w ? "#829d9b" : w - Math.abs(x) < 0.2 ? "#d4dfcb" : shade;
        const point = at(s, x);
        const drop = depression(hole, point);
        point.y -= drop;
        turf.vertex(
          point,
          x / 2.15,
          s.s / 2.15,
          drop > 0 ? (drop > 0.39 ? "#95c77a" : "#eeffae") : colour,
        );
      }
      turf.next();
      const base = s.centre.distanceTo(hole.cup) < 3 ? -0.82 : -0.21;
      timber.pair(at(s, w, base), at(s, -w, base), s.s / 0.8, "#a26548");
    }
    for (const side of [-1, 1]) rail(sections, side);
    for (const edge of [sections[0], sections.at(-1)]) {
      trim.start();
      trim.pair(at(edge, -edge.width - 0.37), at(edge, edge.width + 0.37), 0, "#bb6d43");
      trim.pair(
        at(edge, -edge.width - 0.37, -0.22),
        at(edge, edge.width + 0.37, -0.22),
        0,
        "#81402e",
      );
      if (edge === sections.at(-1) && !strip.endRail && hole.name === "leap") {
        const q = new Quaternion().setFromUnitVectors(v(0, 1, 0), edge.normal);
        for (let i = -4; i <= 4; i++) {
          detail.add(
            "box",
            i % 2 ? "#fffcea" : "#ff7041",
            at(edge, (i * edge.width) / 4.5, 0.008).addScaledVector(edge.forward, -0.095),
            v(edge.width / 4.5, 0.012, 0.19),
            q,
          );
        }
      }
    }
  }

  const material = (map: ReturnType<typeof paint>) =>
    new MeshLambertMaterial({
      map,
      side: DoubleSide,
      vertexColors: true,
    });
  group.add(
    turf.mesh(material(grassTexture(hole.world))),
    timber.mesh(material(woodTexture())),
    trim.mesh(),
  );
}

function boost(group: Group) {
  const arrows = paint(256, (ctx) => {
    ctx.fillStyle = "#176478";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "#26c9b3";
    ctx.fillRect(3, 5, 250, 246);
    ctx.fillStyle = "#104e52";
    ctx.fillRect(8, 12, 240, 232);
    for (let i = 0; i < 3; i++) {
      const y = 24 + i * 70;
      ctx.fillStyle = ["#fff470", "#ffcb28", "#ff903a"][i];
      ctx.beginPath();
      ctx.moveTo(20, y + 33);
      ctx.lineTo(128, y);
      ctx.lineTo(236, y + 33);
      ctx.lineTo(236, y + 66);
      ctx.lineTo(128, y + 33);
      ctx.lineTo(20, y + 66);
      ctx.fill();
    }
  });
  const mat = new MeshLambertMaterial({ map: arrows });
  const pad = new Mesh(new PlaneGeometry(3.43, 2.25), mat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.012, -7.375);
  pad.receiveShadow = true;
  group.add(pad);
}

function flag(hole: SkyHole, group: Group, detail: Batch) {
  const c = hole.cup.clone().setY(hole.cup.y - radius - bowlDepth);
  for (const [inner, outer, h, color] of [
    [0, cupRadius, 0.01, "#142529"],
    [cupRadius * 0.79, cupRadius, 0.016, "#304544"],
    [cupRadius, cupRadius + 0.052, 0.017, "#fffce7"],
  ] as const) {
    const geo = inner ? new RingGeometry(inner, outer, 56) : new CircleGeometry(outer, 56);
    const rim = new Mesh(geo, new MeshBasicMaterial({ color }));
    rim.position.copy(c).y += h;
    rim.rotation.x = -Math.PI / 2;
    group.add(rim);
  }
  for (let i = 0; i < 9; i++) {
    detail.add(
      "cylinder",
      i % 2 ? "#e83d33" : "#fff9e7",
      c.clone().add(v(0, 0.17 + i * 0.32)),
      v(0.041, 0.321, 0.041),
    );
  }
  detail.add("orb", "#fff4d8", c.clone().add(v(0, 2.92)), v(0.102, 0.102, 0.102));
  const fabric = new PlaneGeometry(1, 1, 20, 2);
  const position = fabric.getAttribute("position");
  const mesh = new Mesh(
    fabric,
    new MeshLambertMaterial({ color: "#ff3426", side: DoubleSide, emissive: "#590909" }),
  );
  mesh.position.copy(c).y += 2.49;
  mesh.castShadow = true;
  group.add(mesh);
  const update = (t: number) => {
    for (let i = 0; i < position.count; i++) {
      const u = (i % 21) / 20;
      const y = (1 - Math.floor(i / 21)) * (1 - u * 0.93);
      position.setXYZ(
        i,
        u * 1.28 * Math.cos(hole.heading),
        0.39 * y + 0.065 * Math.sin(6 * u - 3 * t) * u,
        u * 1.28 * Math.sin(hole.heading) + 0.16 * Math.sin(7 * u - 4 * t) * u,
      );
    }
    position.needsUpdate = true;
    fabric.computeVertexNormals();
  };
  update(0);
  return update;
}

export function fairway(hole: SkyHole, group: Group, bridge: Group) {
  const detail = new Batch();
  if (hole.name === "spiral") {
    const sections = hole.route;
    const seam = sections.findIndex((s) => s.s >= 23);
    const top = new Batch();
    surface(
      {
        ...hole,
        strips: [
          { sections: sections.slice(0, seam + 1), startRail: true, endRail: false },
        ],
      },
      bridge,
      top,
    );
    bridge.add(top.build());
    surface(
      {
        ...hole,
        strips: [{ sections: sections.slice(seam), startRail: false, endRail: true }],
      },
      group,
      detail,
    );
  } else surface(hole, group, detail);
  const animate = obstacles(hole, group, detail);
  const wave = flag(hole, group, detail);
  if (hole.route.some((s) => s.surface === "boost")) boost(group);
  for (const { centre: p, radius: r, kind } of hole.posts) {
    if (kind === "pier") continue;
    if (hole.table || hole.world !== "sky") {
      const colour =
        hole.world === "desert"
          ? p.x < 0
            ? "#10bbb1"
            : "#ff8b23"
          : p.x < 0
            ? "#fa3261"
            : "#168dfb";
      for (const [h, width, height, c] of [
        [0.15, 0.82, 0.3, "#422568"],
        [0.35, 1, 0.19, colour],
        [0.48, 1.02, 0.08, "#fffbbb"],
        [0.59, 0.97, 0.14, colour],
        [0.68, 0.77, 0.06, "#611d75"],
      ] as const) {
        detail.add("cylinder", c, p.clone().add(v(0, h)), v(width * r, height, width * r));
      }
      for (let j = 0; j < 5; j++) {
        const a = (j * tau) / 5;
        detail.rod(
          "#ffdf35",
          p.clone().add(v(0, 0.73)),
          p.clone().add(v(Math.sin(a) * r * 0.61, 0.73, Math.cos(a) * r * 0.61)),
          0.109,
          false,
        );
      }
      continue;
    }
    detail.add("cylinder", "#69412c", p.clone().add(v(0, 0.22)), v(r * 0.8, 0.45, r * 0.8));
    detail.add("cylinder", "#e83550", p.clone().add(v(0, 0.4)), v(r, 0.36, r));
    detail.add("cylinder", "#ffcc44", p.clone().add(v(0, 0.56)), v(r, 0.1, r));
    detail.add("orb", "#ff4f55", p.clone().add(v(0, 0.58)), v(r * 0.96, 0.23, r * 0.96));
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5;
      detail.add(
        "orb",
        "#fffddf",
        p.clone().add(v(0.34 * Math.cos(a), 0.755, 0.34 * Math.sin(a))),
        v(0.105, 0.028, 0.105),
      );
    }
  }
  group.add(detail.build());
  return (time: number, phase: number) => {
    wave(time);
    animate(phase);
  };
}

function obstacles(hole: SkyHole, group: Group, detail: Batch) {
  if (hole.name === "leap") {
    const p = v(0, -0.74375, -16);
    for (const [r, y, c] of [
      [1.55, 0.008, "#fa3771"],
      [1.34, 0.018, "#ffcf39"],
      [1.18, 0.028, "#25557e"],
      [0.83, 0.038, "#27d3df"],
      [0.48, 0.048, "#ffffd6"],
    ] as const) {
      detail.add("cylinder", c, p.clone().add(v(0, y)), v(r, 0.012, r));
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16;
      detail.add(
        "orb",
        "#fffce9",
        p.clone().add(v(1.43 * Math.sin(a), 0.044, 1.43 * Math.cos(a))),
        v(0.076, 0.05, 0.076),
      );
    }
  }
  if (hole.table) {
    // Scalloped light rails follow the table's slopes.
    for (const side of [-1, 1]) {
      for (let i = 0; i < hole.route.length - 2; i += 2) {
        const s = hole.route[i],
          next = hole.route[i + 2];
        const a = at(s, side * (s.width + 0.18), 0.53);
        const b = at(next, side * (next.width + 0.18), 0.53);
        detail.rod("#522565", a, b, 0.145);
        detail.add(
          "orb",
          ["#fff9b4", "#ff4585", "#61ffff"][(i / 2) % 3],
          a.clone().add(v(0, 0.105)),
          v(0.14, 0.14, 0.14),
        );
      }
    }
    for (const post of hole.posts) {
      for (let i = 0; i < 16; i++) {
        const a = (i * tau) / 16;
        const r = post.radius + 0.32;
        detail.add(
          "cylinder",
          i % 2 ? "#fff1c1" : "#ffba21",
          post.centre.clone().add(v(r * Math.sin(a), 0.01, r * Math.cos(a))),
          v(0.09, 0.02, 0.09),
        );
      }
    }
  }
  const arms = hole.arms.map((arm) => {
    const batch = new Batch();
    const length = arm.length;
    const colour = arm.spinner ? "#ff7b24" : "#fc2861";
    batch.add("box", colour, v(length / 2, 0.23), v(length, 0.43, 0.46));
    batch.add("box", "#fff4d7", v(length / 2, 0.45), v(length, 0.04, 0.24));
    for (const x of [0, length]) {
      batch.add("cylinder", colour, v(x, 0.23), v(0.23, 0.43, 0.23));
      batch.add("cylinder", "#ffce20", v(x, 0.46), v(0.17, 0.06, 0.17));
    }
    const mesh = batch.build();
    mesh.position.copy(arm.pivot);
    group.add(mesh);
    return (t: number) => {
      mesh.rotation.y = armAngle(arm, t);
    };
  });
  return (t: number) => arms.forEach((update) => update(t));
}

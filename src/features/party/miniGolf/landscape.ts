import {
  clamp,
  depth,
  distance,
  mix,
  nearestSegment,
  type Course,
  type World,
  type Point,
} from "./courses";
import { puttRadius, turn } from "./physics";

type Ctx = CanvasRenderingContext2D;
const names = ["crag", "peak", "spire", "ivy", "stone"] as const;
type ImageSet = Partial<Record<(typeof names)[number], HTMLImageElement>>;
let loaded: Promise<ImageSet> | undefined;
export function preloadLandscape() {
  if (!loaded) {
    const assets: ImageSet = {};
    loaded = Promise.all(
      names.map(async (name) => {
        const image = new Image();
        image.src = `/mini-golf/${name}.webp`;
        try {
          await image.decode();
          assets[name] = image;
        } catch {
          // A missing texture must never prevent play.
        }
      }),
    ).then(() => assets);
  }
  return loaded;
}

export function terrainBounds(c: Course) {
  const xs = c.path.map((p) => p.x),
    ys = c.path.map((p) => p.y);
  const left = Math.min(...xs) - c.radius,
    top = Math.min(...ys) - c.radius * depth;
  const right = Math.max(...xs) + c.radius,
    bottom = Math.max(...ys) + c.radius * depth;
  return { left, right, top, bottom, width: right - left, height: bottom - top };
}
// The field starts to the right of the player column. On a portrait screen
// the course has its own area above a full-size, one-handed dart control.
export function camera(
  course: Course,
  focus: Point,
  w: number,
  h: number,
  stacked: boolean,
  info: { width: number; height: number },
  board = puttRadius(course, focus),
) {
  if (board) {
    // The full board and flag share the course on phones as well. Allow
    // extra room for a number outside the lip and for the raised flag.
    const bottom = stacked ? h : h - Math.min(64, h * 0.1);
    // On a narrow landscape phone more space is available below the
    // hole panel than between it and the player column.
    const below = !stacked && bottom - info.height > w - info.width;
    const width = stacked || below ? w : w - info.width;
    const offset = below ? info.height : 0;
    const side = board * 1.37;
    const top = Math.max(side, focus.y - course.cup.y + 88);
    const right = Math.max(side, course.cup.x - focus.x + 56);
    const scale = Math.max(
      0.04,
      Math.min((width - 12) / (side + right), (bottom - offset - 12) / (top + side)),
    );
    return {
      x: (width + (side - right) * scale) / 2 - focus.x * scale,
      y: (bottom + offset + (top - side) * scale) / 2 - focus.y * scale,
      scale,
      wheel: board * scale,
      dial: focus,
    };
  }
  const b = terrainBounds(course);
  const midX = (b.left + b.right) / 2,
    midY = (b.top + b.bottom) / 2;
  const table = !!course.table;
  if (stacked) {
    // On short windows with a horizontal roster the field can be too
    // shallow for a legible dial below the course. Put it beside the turf.
    const beside = w > h * 1.4;
    const wheel = beside ? Math.min(w * 0.166, h * 0.36) : Math.min(w * 0.365, h * 0.217);
    const turfWidth = beside ? w - wheel * 2.52 - 8 : w;
    const turfHeight = beside ? h : h - wheel * 2.52;
    const scale = Math.max(
      0.04,
      Math.min(
        (turfWidth - 22) / b.width,
        (turfHeight - 12) / (b.height + (table ? 32 : 228)),
      ),
    );
    const x = turfWidth / 2 - midX * scale;
    const y = turfHeight / 2 - (midY + (table ? 0 : 72)) * scale;
    const dial = beside
      ? { x: (w - wheel * 1.25 - 6 - x) / scale, y: (h / 2 - y) / scale }
      : { x: midX, y: (h - wheel * 1.25 - y) / scale };
    return { x, y, scale, wheel, dial };
  }

  const u = Math.min(w / 1100, h / 742);
  const gap = Math.min(8, h * 0.02);
  const wheel = Math.max(
    16,
    Math.min(w * 0.173, h * 0.25, (h - info.height - 2 * gap) / 2.44),
  );
  const clearance = wheel * 1.22;
  const rightCup = course.cup.x > midX;
  // A return leg can run behind the hole panel even when the flag is on
  // the left. Reserve headroom for the upper-right bank at the tee.
  const upperBank =
    table &&
    course.path.some(
      (p) => p.x > midX && p.y - course.radius * depth < b.top + b.height * 0.2,
    );
  const bankTop = upperBank ? info.height + gap : 0;
  const overview = Math.min(
    upperBank ? (h - bankTop - gap - clearance) / (course.path[0].y - b.top) : Infinity,
    upperBank ? (h - bankTop - gap) / (b.height + 32) : Infinity,
    (w - clearance - 29 * u) / (b.width - course.radius),
    (h - clearance - 16 * u) / (b.height - course.radius * depth),
    (h - (rightCup ? info.height : 18 * u)) / (b.height + (table ? 34 : 148)),
    (table ? 1.14 : 1.04) * u,
  );
  // Start with the entire table in view. As the ball rounds the first bend
  // move closer, framing the remaining bank shots between ball and flag.
  const leg = nearestSegment(focus, course.path);
  const approach = table ? clamp((leg.index + leg.u - 0.1) / 0.7, 0, 1) : 0;
  const dx = course.cup.x - focus.x,
    dy = course.cup.y - focus.y;
  const roomX = w - 2 * gap - clearance,
    roomY = h - 2 * gap - clearance;
  const zoom = mix(overview, 1.13 * u, approach);
  let scale = Math.max(0.04, Math.min(zoom, roomX / (Math.abs(dx) + 56)));

  // Keep the entire flag and all 20 numbers in view even with a long
  // translated course name. Shrinking can move the flag under the HUD,
  // so check the new horizontal position before placing it vertically.
  const centre = h * (table ? 0.51 : 0.565);
  const anchorX = mix(focus.x - midX, -dx * 0.48, approach);
  const anchorY = mix(focus.y - midY, -dy * 0.49, approach);
  let cx = 0,
    cy = 0;
  for (let i = 0; i < 3; i++) {
    cx = clamp(
      w / 2 + anchorX * scale,
      gap + Math.max(clearance, (34 - dx) * scale),
      w - gap - Math.max(clearance, (dx + 56) * scale),
    );
    const underInfo = (right: number) => (right > w - info.width - gap ? info.height : 0);
    const ballTop = underInfo(cx + clearance);
    const flagTop = underInfo(cx + (dx + 56) * scale);
    const fit = Math.max(
      0.04,
      Math.min(
        scale,
        (roomY - flagTop) / Math.max(1, 86 - dy),
        (roomY - ballTop) / Math.max(1, 24 + dy),
      ),
    );
    if (fit < scale && i < 2) {
      scale = fit;
      continue;
    }
    cy = clamp(
      centre + anchorY * scale,
      Math.max(
        gap + Math.max(ballTop + clearance, flagTop + (86 - dy) * scale),
        upperBank ? (bankTop + (focus.y - b.top) * scale) * (1 - approach) : 0,
      ),
      h - gap - Math.max(clearance, (24 + dy) * scale),
    );
    break;
  }
  return { x: cx - focus.x * scale, y: cy - focus.y * scale, scale, wheel, dial: focus };
}
function randomFor(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function oval(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, turn);
  ctx.fill();
}
function ribbon(
  ctx: Ctx,
  course: Course,
  dr: number,
  dy: number,
  colour: string | CanvasGradient | CanvasPattern,
) {
  ctx.save();
  ctx.translate(0, dy);
  ctx.scale(1, depth);
  ctx.beginPath();
  course.path.forEach((v, i) =>
    i === 0 ? ctx.moveTo(v.x, v.y / depth) : ctx.lineTo(v.x, v.y / depth),
  );
  ctx.lineWidth = (course.radius + dr) * 2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = colour;
  ctx.stroke();
  ctx.restore();
}

function texturedGrass(ctx: Ctx, seed: number) {
  const rng = randomFor(seed);
  const tile = document.createElement("canvas");
  tile.width = 512;
  tile.height = 512;
  const brush = tile.getContext("2d");
  brush.fillStyle = ["#98d632", "#88d73b", "#a2dc33"][seed % 3];
  brush.fillRect(0, 0, 512, 512);
  brush.fillStyle = "rgba(238,255,124,.31)";
  for (let i = 0; i < 512; i += 128) brush.fillRect(i, 0, 64, 512);
  for (let i = 0; i < 16000; i++) {
    brush.fillStyle = i % 2 ? "rgba(43,93,13,.08)" : "rgba(253,255,175,.15)";
    brush.fillRect(rng() * 512, rng() * 512, 0.6 + rng() * 1.7, 0.7 + rng() * 2.5);
  }
  const pattern = ctx.createPattern(tile, "repeat");
  pattern.setTransform(new DOMMatrix().rotate(58 + (seed % 12)));
  return pattern;
}

// The same swept path defines the silhouette. Use the farthest visible lip
// in each column to hang the cliff faces and ivy, without stretching one
// background image across courses with different turns.
function frontEdge(course: Course, side = 1) {
  const b = terrainBounds(course);
  const xs = new Float32Array(Math.ceil(b.width) + 1).fill(-Infinity);
  const r = course.radius;
  for (let i = 1; i < course.path.length; i++) {
    const a = course.path[i - 1],
      z = course.path[i];
    const steps = Math.ceil(distance(a, z) / 2);
    for (let n = 0; n <= steps; n++) {
      const centre = mix(a.x, z.x, n / steps) - b.left,
        y = mix(a.y, z.y, n / steps);
      for (let x = Math.ceil(centre - r); x <= Math.floor(centre + r); x++) {
        const edge = side * y + Math.sqrt(Math.max(0, r * r - (x - centre) ** 2)) * depth;
        if (edge > xs[x]) xs[x] = edge;
      }
    }
  }
  return (x: number) =>
    side * xs[Math.max(0, Math.min(xs.length - 2, Math.round(x - b.left)))];
}

function flower(ctx: Ctx, x: number, y: number, rad: number, petal: string) {
  oval(ctx, x, y + 1.6, rad * 1.4, rad * 0.92, "#37651699");
  for (let k = 0; k < 6; k++) {
    const a = (turn * k) / 6;
    oval(
      ctx,
      x + Math.cos(a) * rad * 0.79,
      y + Math.sin(a) * rad * 0.55,
      rad * 0.55,
      rad * 0.48,
      petal,
    );
  }
  oval(ctx, x, y, rad * 0.43, rad * 0.33, "#ffbe16");
}

function cliffs(ctx: Ctx, c: Course, images: ImageSet, seed: number) {
  const rng = randomFor(seed);
  const front = frontEdge(c);
  const { left, right, width } = terrainBounds(c);
  const n = Math.max(5, Math.round(width / 164));
  const span = width / n;
  ctx.fillStyle = "#543226";
  ctx.beginPath();
  for (let x = left + 14; x < right - 12; x += 2) ctx.lineTo(x, front(x) - 16);
  for (let x = right - 14; x >= left + 14; x -= 2)
    ctx.lineTo(x, front(x) + 42 * Math.min(1, (x - left) / 65, (right - x) / 65));
  ctx.closePath();
  ctx.fill();

  for (let k = 0; k < n; k++) {
    const small = k === 0 || k === n - 1;
    const sprite = small ? images.crag : k % 2 ? images.peak : images.spire;
    const centre = Math.sin((Math.PI * (k + 0.5)) / n);
    const x = left + span * (k + 0.5 + (small ? 0 : (rng() - 0.5) * 0.24));
    const w = span * (small ? 0.95 : 1.53 + rng() * 0.15);
    const h = small ? 178 + rng() * 38 : 196 + centre * 107 + rng() * 52;
    const y = front(x) - h * (small ? 0.24 : 0.28);
    ctx.save();
    ctx.translate(x, y);
    if (k % 3 === 0) ctx.scale(-1, 1);
    if (sprite) ctx.drawImage(sprite, -w / 2, 0, w, h);
    else {
      ctx.fillStyle = "#a16039";
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, 0);
      ctx.lineTo(w * 0.44, 0);
      ctx.lineTo(0, h);
      ctx.fill();
    }
    ctx.restore();
  }

  const ivy = images.ivy;
  if (ivy) {
    for (let x = left + 6; x < right - 6; x += 2) {
      const offset = (Math.round((x - left) * 2) + seed * 13) % (ivy.width - 4);
      const h =
        (76 + Math.sin(x * 0.027) * 21) * Math.min(1, (x - left) / 76, (right - x) / 76);
      ctx.drawImage(ivy, offset, 0, 4, ivy.height, x, front(x) - 6, 2.4, h);
    }
  }
  ribbon(ctx, c, -1, 7, "#456f15");
  ribbon(ctx, c, 0, 4, "#83ad21");
  ribbon(ctx, c, 1, 1, "#eaff93");
  ribbon(ctx, c, -3, 1, "#b7ed54");
  ribbon(ctx, c, -13, 0, "#487e15");
  ribbon(ctx, c, -16, 3, texturedGrass(ctx, seed));
  const { top, bottom } = terrainBounds(c);
  const light = ctx.createLinearGradient(0, top / depth, 0, bottom / depth);
  light.addColorStop(0, "#69860631");
  light.addColorStop(0.52, "#f4fc8107");
  light.addColorStop(1, "#f7ff8b38");
  ribbon(ctx, c, -16, 3, light);

  // Clusters grow along the rim, outside the ball's path.
  for (let i = 0; i < n + 3; i++) {
    const x = left + 53 + rng() * (width - 106);
    const y = front(x) + 6;
    for (let j = 0; j < 20; j++) {
      const start = x + rng() * 32 - 16;
      ctx.fillStyle = ["#598c11", "#3a771a", "#96cb20", "#bcd92b"][j % 4];
      ctx.beginPath();
      ctx.moveTo(start - 2, y + 5);
      ctx.quadraticCurveTo(start - 5, y, start + (rng() - 0.5) * 27, y - 6 - rng() * 12);
      ctx.lineTo(start + 3, y + 3);
      ctx.fill();
    }
    if (i % 3 !== 0) {
      flower(ctx, x - 4, y - 8, 5, "#fff9ee");
      flower(ctx, x + 5, y - 3, 4, i % 2 ? "#ffe36f" : "#ff9b8a");
    }
  }
}

function sand(ctx: Ctx, p: Point, r: number, seed: number, world: World = "sky") {
  const rng = randomFor(seed);
  oval(
    ctx,
    p.x,
    p.y,
    r + 2,
    r * depth + 1,
    world === "sky" ? "#699429" : materials[world].inset,
  );
  oval(ctx, p.x, p.y, r, r * depth, world === "neon" ? "#861a84" : "#b17f3b");
  oval(
    ctx,
    p.x,
    p.y + 2,
    r - 2,
    r * depth - 2,
    { sky: "#f6d280", candy: "#fff1b7", desert: "#e18c43", neon: "#bb37a3" }[world],
  );
  for (let i = 0; i < 105; i++) {
    const angle = rng() * turn,
      rad = Math.sqrt(rng()) * (r - 5);
    oval(
      ctx,
      p.x + Math.cos(angle) * rad,
      p.y + Math.sin(angle) * rad * depth + 2,
      0.65 + rng(),
      0.9,
      i % 2 ? "#b977398c" : "#fff8cd",
    );
  }
}

export const neon = {
  supernova: { rim: "#65faff", star: "#ff58d6", base: "#49217e", dark: "#101042" },
  gravity: { rim: "#35ecff", star: "#ff378b", base: "#421439", dark: "#111445" },
  orbit: { rim: "#ffe55a", star: "#16efff", base: "#32195f", dark: "#0d2441" },
  voltage: { rim: "#b4ff43", star: "#ff5ac7", base: "#33154f", dark: "#0c2249" },
};

const palettes = {
  candy: { rim: "#59fff0", star: "#f32978", base: "#963769", dark: "#521952" },
  desert: { rim: "#63f8e4", star: "#dd4727", base: "#963c29", dark: "#482337" },
  sky: { rim: "#d5ff71", star: "#237edc", base: "#23778b", dark: "#124062" },
};

export function devicePalette(c: Course) {
  if (c.world !== "neon") return palettes[c.world];
  const table = c.table;
  return table === "orbit" || table === "voltage" || table === "gravity"
    ? neon[table]
    : neon.supernova;
}

function cabinet(ctx: Ctx, c: Course) {
  const b = terrainBounds(c);
  const { rim, star, base, dark } = devicePalette(c);
  if (c.world === "neon") {
    const surface = ctx.createLinearGradient(
      b.left,
      b.top / depth,
      b.right,
      b.bottom / depth,
    );
    surface.addColorStop(0, base);
    surface.addColorStop(0.63, dark);
    surface.addColorStop(1, "#15103c");
    ribbon(ctx, c, 5, 20, star);
    ribbon(ctx, c, 5, 17, "#0c092e");
    ribbon(ctx, c, 4, 6, "#291454");
    ribbon(ctx, c, 4, 0, "#d4cfff");
    ribbon(ctx, c, 2, 0, "#171432");
    ribbon(ctx, c, -9, 0, rim);
    ribbon(ctx, c, -11, 0, "#fff");
    ribbon(ctx, c, -12, 0, rim);
    ribbon(ctx, c, -16, 0, "#282050");
    ribbon(ctx, c, -20, 0, rim + "66");
    ribbon(ctx, c, -21, 0, surface);
    ribbon(ctx, c, -31, 0, star + "77");
    ribbon(ctx, c, -32, 0, surface);
    ribbon(ctx, c, -41, 0, star + "40");
    ribbon(ctx, c, -42, 0, surface);
  }
  const ink = c.world === "neon" ? rim : dark;
  // Inlaid finish checks, concentric arcs and floor chevrons preserve a
  // readable line through the moving features of each table.
  ctx.save();
  const cup = c.cup;
  const last = c.path[c.path.length - 2];
  const a = Math.atan2((cup.y - last.y) / depth, cup.x - last.x);
  ctx.translate(cup.x, cup.y);
  ctx.scale(1, depth);
  ctx.rotate(a);
  for (const radius of [92, 123]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, -Math.PI * 0.6, Math.PI * 0.6);
    ctx.strokeStyle = star + "96";
    ctx.lineWidth = 1.35;
    ctx.stroke();
  }
  ctx.fillStyle = "#fed86066";
  for (const side of [-1, 1])
    for (let i = 0; i < 18; i++)
      ctx.fillRect(-i * 11, side * (118 + (i % 2) * 10) - 5, 10, 10);
  ctx.restore();
  for (let i = 1; i < c.path.length; i++) {
    const prev = c.path[i - 1],
      next = c.path[i];
    const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    const length = distance(next, prev);
    for (let n = 64; n < length - 48; n += 150) {
      const x = mix(prev.x, next.x, n / length),
        y = mix(prev.y, next.y, n / length);
      if (c.features.some((f) => distance(f, { x, y }) < 60)) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.lineWidth = 2;
      ctx.strokeStyle = ink + "60";
      for (let j = 0; j < 3; j++) {
        ctx.beginPath();
        ctx.moveTo(j * 10 - 12, -9);
        ctx.lineTo(j * 10 - 3, 0);
        ctx.lineTo(j * 10 - 12, 9);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  const bulbs: Point[] = [];
  const led = (x: number, y: number) => {
    if (nearestSegment({ x, y }, c.path).distance < c.radius - 4) return;
    if (bulbs.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 81)) return;
    const shade = [rim, rim, "#ffdc69", star][bulbs.length % 4];
    bulbs.push({ x, y });
    ctx.shadowBlur = c.world === "neon" ? 6 : 0;
    ctx.shadowColor = shade;
    oval(ctx, x, y, 3.2, 2.4, shade);
    oval(ctx, x, y, 1.3, 1.1, "white");
    ctx.shadowBlur = 0;
  };
  const r = c.radius - 3;
  c.path.forEach((p, i) => {
    for (let j = 0; j < 72; j++) {
      const a = (turn * j) / 72;
      led(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * depth);
    }
    if (!i) return;
    const prev = c.path[i - 1];
    const steps = Math.ceil(distance(p, prev) / 15);
    const a = Math.atan2((p.y - prev.y) / depth, p.x - prev.x) + Math.PI / 2;
    for (let j = 0; j < steps; j++)
      for (const side of [-1, 1]) {
        led(
          mix(prev.x, p.x, j / steps) + side * r * Math.cos(a),
          mix(prev.y, p.y, j / steps) + side * r * depth * Math.sin(a),
        );
      }
  });
}

function cup(ctx: Ctx, c: Course) {
  const { x, y } = c.cup;
  const r = c.cupRadius;
  if (c.table || c.world === "neon") {
    ctx.shadowBlur = 25;
    ctx.shadowColor = "#ffdc46";
    oval(ctx, x, y, r + 3, r * depth + 3, "#ffe861");
    ctx.shadowBlur = 0;
  } else {
    oval(
      ctx,
      x,
      y,
      r + 8,
      r * depth + 5,
      c.world !== "sky" ? materials[c.world].inset + "55" : "#618b2155",
    );
    oval(
      ctx,
      x,
      y,
      r + 4,
      r * depth + 2,
      c.world !== "sky" ? materials[c.world].inset : "#6e9e23",
    );
  }
  oval(ctx, x, y, r, r * depth, "#193733");
  oval(ctx, x, y - 1, r - 3, r * depth - 2, c.table ? "#080527" : "#081f23");
  oval(ctx, x, y - 5, r * 0.62, r * depth * 0.45, "#071415");
}

export function paintGround(ctx: Ctx, c: Course, images: ImageSet) {
  const seed = Array.from(c.name).reduce((n, k) => n + k.charCodeAt(0), 0);
  if (!c.table && c.world === "sky") cliffs(ctx, c, images, seed);
  else if (!c.table || c.world !== "neon") island(ctx, c, seed);
  if (c.table) cabinet(ctx, c);
  for (const [i, f] of c.features.entries()) {
    if (f.kind === "sand") sand(ctx, f, f.radius, seed + i, c.world);
    if (f.kind === "rock") {
      const r = f.radius;
      if (c.world !== "sky") {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.scale(r, r);
        oval(ctx, 0.1, 0.12, 1, depth, "#38143766");
        if (c.world === "candy") {
          ctx.fillStyle = gradient(ctx, -1, 1, "#e26995", "#ff447b", "#ac185c");
          ctx.fill(new Path2D("M-1 0Q-1-1.3 0-1.3T1 0C1 .73-1 .73-1 0"));
          oval(ctx, -0.4, -0.8, 0.24, 0.14, "#fff8");
          const sugar = randomFor(seed + i);
          for (let j = 0; j < 20; j++) {
            const x = Math.sin(j * 13) * 0.75;
            oval(ctx, x, 0.26 - sugar() * 0.28 - (j % 4) * 0.23, 0.036, 0.036, "#fff9");
          }
        } else if (c.world === "neon") {
          crystal(ctx, 1.44, 0.68, true);
          ctx.rotate(0.55);
          crystal(ctx, 1, 0.43, false);
        } else {
          ctx.fillStyle = "#a3432b";
          ctx.fill(new Path2D("M-1 .15-.78-.76-.27-1.12 .61-.94 1-.22 .88 .28 .1 .56Z"));
          ctx.fillStyle = "#ee8244";
          ctx.fill(new Path2D("M-1 .15-.78-.76 .22-.48 .1 .56Z"));
          ctx.fillStyle = "#ffb765";
          ctx.fill(new Path2D("M-.78-.76-.27-1.12 .61-.94 .22-.48Z"));
        }
        ctx.restore();
        continue;
      }
      oval(ctx, f.x + 3, f.y + 4, r, r * depth, "#45661788");
      if (images.stone)
        ctx.drawImage(images.stone, f.x - r * 1.08, f.y - r * 1.36, r * 2.15, r * 1.9);
      else oval(ctx, f.x, f.y, r, r * 0.75, "#a16a4a");
    }
  }
  cup(ctx, c);
}

const materials = {
  candy: {
    layers: [
      "#8b355e",
      "#c95a78",
      "#f79793",
      "#ffe4b9",
      "#d95778",
      "#fa9591",
      "#fff1cf",
      "#fa588d",
    ],
    lip: "#fffbe9",
    rail: "#ff92ba",
    inset: "#bc397c",
    floor: "#ffb3cf",
  },
  desert: {
    layers: [
      "#632f42",
      "#8c3730",
      "#b94c2b",
      "#ea763d",
      "#a73f2b",
      "#d76031",
      "#fc9850",
      "#d2682f",
    ],
    lip: "#fff1af",
    rail: "#efa248",
    inset: "#a95028",
    floor: "#ffcf74",
  },
  neon: {
    layers: [
      "#110e38",
      "#382176",
      "#1a1042",
      "#fc4aca",
      "#371967",
      "#221557",
      "#5130ad",
      "#160f3f",
    ],
    lip: "#9affff",
    rail: "#432287",
    inset: "#24eafa",
    floor: "#221651",
  },
  sky: {
    layers: [
      "#453948",
      "#765337",
      "#ac6739",
      "#ca8552",
      "#97603e",
      "#609321",
      "#426e22",
      "#82b421",
    ],
    lip: "#f5ffb7",
    rail: "#b1ee50",
    inset: "#477623",
    floor: "#93d935",
  },
};

function surfaceTile(ctx: Ctx, world: World, seed: number) {
  if (world === "sky") return texturedGrass(ctx, seed);
  const rng = randomFor(seed);
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const brush = tile.getContext("2d");
  brush.fillStyle = materials[world].floor;
  brush.fillRect(0, 0, 256, 256);
  if (world === "neon") {
    brush.fillStyle = "#846aff54";
    for (let i = 0; i < 256; i += 32) {
      brush.fillRect(i, 0, 1, 256);
      brush.fillRect(0, i, 256, 1);
      for (let j = 0; j < 256; j += 32) {
        brush.fillStyle = "#b9a2ff99";
        brush.fillRect(i, j, 2, 2);
        brush.fillStyle = "#846aff54";
      }
    }
  } else {
    brush.fillStyle = "#fff8de36";
    for (let i = 0; i < 256; i += 64) {
      if (world === "candy") {
        for (let j = 0; j < 256; j += 32) brush.fillRect(i + (j % 64), j, 32, 32);
      } else {
        brush.beginPath();
        brush.moveTo(0, i + 21);
        brush.bezierCurveTo(85, i - 16, 171, i + 58, 256, i + 21);
        brush.bezierCurveTo(171, i + 65, 85, i + 10, 0, i + 21);
        brush.fill();
      }
    }
    for (let i = 0; i < 2600; i++) {
      brush.fillStyle = i % 2 ? "#fffad748" : "#97353d12";
      brush.fillRect(rng() * 256, rng() * 256, 1 + rng() * 2, 1.5);
    }
  }
  const pattern = ctx.createPattern(tile, "repeat");
  pattern.setTransform(new DOMMatrix().rotate(world === "desert" ? -12 : 45));
  return pattern;
}

function gradient(ctx: Ctx, x: number, x2: number, ...colors: string[]) {
  const g = ctx.createLinearGradient(x, 0, x2, 0);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}

function crystal(ctx: Ctx, height: number, width: number, bright: boolean) {
  ctx.save();
  ctx.scale(width, height);
  ctx.fillStyle = bright ? "#63fffc" : "#ff93ec";
  ctx.fill(new Path2D("M-1 0V-.68L0-1 1-.7V0Z"));
  ctx.fillStyle = bright ? "#1775e9" : "#7235d7";
  ctx.fill(new Path2D("M0 0V-.54L1-.7V0Z"));
  ctx.fillStyle = bright ? "#25d7ee" : "#da48ed";
  ctx.fill(new Path2D("M-1 0V-.68L0-.54V0Z"));
  ctx.restore();
}

function sweet(ctx: Ctx, colour: string) {
  ctx.fillStyle = "#eeac9a";
  ctx.fillRect(-2, -27, 5, 28);
  ctx.fillStyle = "white";
  ctx.fillRect(-2, -27, 3, 27);
  oval(ctx, 1, -28, 15, 15, "#b82d69");
  oval(ctx, 0, -30, 15, 15, "#fffceb");
  ctx.save();
  ctx.translate(0, -30);
  ctx.fillStyle = colour;
  const swirl = new Path2D("M0 0Q1-12 15 0A15 15 0 0 1 13 7.5Q3-6 0 0");
  for (let i = 0; i < 6; i++) {
    ctx.fill(swirl);
    ctx.rotate(turn / 6);
  }
  oval(ctx, -5, -9, 5, 2, "#ffffffaa");
  ctx.restore();
}

function cactus(ctx: Ctx) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [d, size] of [
    ["M0-12Q-15-11-15-21V-29M0-20Q14-20 14-29V-34", 8],
    ["M0 0V-41", 13],
  ] as const) {
    ctx.strokeStyle = gradient(ctx, -size / 2, size / 2, "#69ce71", "#25a861", "#096554");
    ctx.lineWidth = size;
    ctx.stroke(new Path2D(d));
  }
  ctx.fillStyle = "#d6f691";
  for (let i = 0; i < 6; i++) ctx.fillRect(-4 + (i % 2) * 4, -39 + i * 6, 1.3, 3);
  flower(ctx, 1, -46, 4, "#ff4264");
  ctx.restore();
}

function island(ctx: Ctx, c: Course, seed: number) {
  const world = c.world;
  const m = materials[world];
  const rng = randomFor(seed);
  const { left, right, top, bottom } = terrainBounds(c);
  const front = frontEdge(c);
  const back = frontEdge(c, -1);
  const height = c.table ? 32 : world === "neon" ? 64 : 100;
  // Faceted columns break up the underside of the mesa and crystal shelf.
  if (!c.table && world !== "candy") {
    for (let x = left + 47; x < right - 46; x += 42) {
      ctx.save();
      ctx.translate(x, front(x) + 32);
      ctx.scale(1, -1);
      const h = 60 + rng() * 96;
      if (world === "neon") crystal(ctx, h * 0.65, 17, rng() > 0.5);
      else {
        ctx.scale(1, h);
        ctx.fillStyle = gradient(ctx, -39, 39, "#e07a42", "#a4402e", "#642840");
        ctx.fill(new Path2D("M-39 0H39L27 .6 17 .63 9 1 -18 .93 -28 .42Z"));
        ctx.fillStyle = "#56223970";
        ctx.fill(new Path2D("M4 0H39L27 .6 17 .63 9 1 0 .94Z"));
      }
      ctx.restore();
    }
  }
  m.layers.forEach((colour, i) => ribbon(ctx, c, -3, height * (1 - i / 9), colour));
  if (world === "candy") {
    for (let x = left + 18; x < right - 18; x += 19 + rng() * 14) {
      const y = front(x);
      const h = height * (0.18 + rng() * 0.27);
      oval(ctx, x, y, 13, h + 3, "#be416b");
      oval(ctx, x, y, 13, h, "#fff7e2");
      oval(ctx, x, y, 12, h - 4, "#fa588d");
    }
  }
  ribbon(ctx, c, 2, 6, m.inset);
  ribbon(ctx, c, 2, 0, m.lip);
  ribbon(ctx, c, -2, 0, m.rail);
  ribbon(ctx, c, -13, 0, m.inset);
  ribbon(ctx, c, -16, 2, surfaceTile(ctx, world, seed));
  const shine = ctx.createLinearGradient(0, top / depth, 0, bottom / depth);
  shine.addColorStop(0, world === "neon" ? "#ff229933" : "#fffbd84a");
  shine.addColorStop(1, world === "neon" ? "#00eaff26" : "#a73b491c");
  ribbon(ctx, c, -16, 2, shine);

  if (!c.table) {
    ctx.save();
    ctx.lineCap = "round";
    for (let x = left + 18; x < right - 18; x += 8 + rng() * 8) {
      const y = front(x) - 3;
      if (nearestSegment({ x, y }, c.path).distance < c.radius - 11) continue;
      if (world === "candy") {
        ctx.strokeStyle = ["#fffaf5", "#ffda32", "#ed2273", "#1ac8bf"][
          Math.floor(rng() * 4)
        ];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 2, y + 1);
        ctx.lineTo(x + 2, y + rng() * 7 - 3);
        ctx.stroke();
      } else if (world === "neon") {
        oval(ctx, x, y, 3, 1.8, "#ff8be5");
      } else {
        oval(ctx, x, y, 3, 1.7, "#b3522c");
        oval(ctx, x, y - 1, 2.5, 1.3, "#ffdc86");
      }
    }
    ctx.restore();
  }

  for (let x = left + 52; x < right - 35; x += 104 + rng() * 96) {
    const y = back(x) + 3;
    if (Math.abs(back(x - 18) - back(x + 18)) > 22) continue;
    if (x > c.cup.x - 26 && x < c.cup.x + 76 && y > c.cup.y - 94) continue;
    ctx.save();
    ctx.translate(x, y);
    const scale = Math.min(0.82 + rng() * 0.56, (y - top + 39) / 55);
    ctx.scale(scale, scale);
    oval(ctx, 3, 1, 16, 3, "#3813394d");
    if (world === "desert") cactus(ctx);
    if (world === "sky") flower(ctx, 0, -3, 7, "#fff7dc");
    if (world === "neon") {
      crystal(ctx, 49, 8, true);
      ctx.rotate(0.42);
      crystal(ctx, 29, 6, false);
    }
    if (world === "candy") {
      ctx.rotate(-0.2);
      sweet(ctx, rng() > 0.5 ? "#ff356b" : "#18bfc7");
      ctx.rotate(0.6);
      ctx.scale(0.58, 0.58);
      sweet(ctx, "#a357f3");
    }
    ctx.restore();
  }
}

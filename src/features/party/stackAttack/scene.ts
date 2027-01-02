import {
  BoxGeometry,
  Float32BufferAttribute,
  Color,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  OrthographicCamera,
  Scene,
  SRGBColorSpace,
  TextureLoader,
} from "three/webgpu";
import { isTV } from "@/tv";
import { gameRenderer } from "../renderer";
import { createTVPacing } from "../renderPacing";
import type { Move } from "./game";

export type View = {
  move?: Move;
  height: number;
  player: number;
  idle: boolean;
};
const paint = [
  "#ff5868",
  "#ff9f35",
  "#36cbb9",
  "#5885fc",
  "#a87cff",
  "#ff75ac",
];
export function mount(
  host: HTMLElement,
  read: () => View,
  ready: () => void,
  error: () => void,
) {
  const renderer = gameRenderer(!isTV),
    scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
  const canvas = renderer.domElement as HTMLCanvasElement;
  const pace = isTV ? createTVPacing(900) : null;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const geo = new BoxGeometry(),
    mat = new MeshBasicMaterial({ vertexColors: true });
  // Bake directional light into the shared box, including softer blue shadows.
  const light: number[] = [];
  const normals = geo.getAttribute("normal");
  for (let i = 0; i < normals.count; i++) {
    const k = normals.getY(i) > 0 ? 1 : normals.getZ(i) > 0 ? 0.86 : 0.55;
    light.push(k, k + (1 - k) * 0.15, k + (1 - k) * 0.36);
  }
  geo.setAttribute("color", new Float32BufferAttribute(light, 3));
  // Floors, cornices, lit windows, crane and particles share one draw call.
  const batch = new InstancedMesh(geo, mat, 768);
  batch.frustumCulled = false;
  scene.add(batch);
  const temp = new Object3D();
  const colors = new Map<string, Color>();
  let fixedCount = 0,
    fixedStart = -1,
    fixedEnd = -1,
    owner = -1;

  let count = 0;
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: string,
    angle = 0,
  ) {
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    temp.rotation.z = angle;
    temp.updateMatrix();
    batch.setMatrixAt(count, temp.matrix);
    let color = colors.get(tint);
    if (!color) {
      color = new Color(tint);
      colors.set(tint, color);
    }
    batch.setColorAt(count++, color);
  }
  function floor(i: number, y: number, x: number, player: number) {
    const tint = paint[(i + player) % paint.length];
    box(x, y, 0, 4, 0.91, 3, tint);
    box(x, y - 0.43, 0, 4.14, 0.14, 3.12, "#114c78");
    box(x, y + 0.4, 0, 4.16, 0.14, 3.14, "#fff0d3");
    box(x, y + 0.48, 0, 3.8, 0.03, 2.77, "#70c7eb");
    box(x, y + 0.506, 0, 3.5, 0.025, 2.45, "#a4def0");
    box(x + 2.01, y, 0, 0.03, 0.69, 3, "#21699c");
    for (let j = 0; j < 5; j++) {
      const a = x + (j - 2) * 0.75;
      box(a, y, 1.51, 0.55, 0.57, 0.06, "#174379");
      box(
        a,
        y + 0.04,
        1.56,
        0.43,
        0.38,
        0.05,
        (i + j) % 3 ? "#50bbf7" : "#ffda73",
      );
      box(a, y + 0.14, 1.6, 0.43, 0.065, 0.04, "#e6f9ff");
    }
    for (let j = -1; j <= 1; j++)
      box(
        x + 2.04,
        y,
        j,
        0.04,
        0.45,
        0.58,
        (i + j) % 4 ? "#ffe09b" : "#83cbf5",
      );
  }
  let alive = true,
    dirty = true,
    raf = 0,
    previous: View,
    stamp = 0,
    initialized = false,
    shown = false;
  const resize = new ResizeObserver(() => {
    dirty = true;
  });
  // On mobile the transparent canvas uses the same CSS backdrop as the menu.
  // TV draws the city directly into the opaque full-HD buffer.
  const sky = isTV
    ? new TextureLoader().load(
        "/stack-attack/city.webp",
        () => {
          scene.background = sky;
          dirty = true;
        },
        undefined,
        fail,
      )
    : null;
  if (sky) sky.colorSpace = SRGBColorSpace;

  function stop() {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(raf);
    resize.disconnect();
    canvas.removeEventListener("webglcontextlost", fail);
    canvas.remove();
    sky?.dispose();
    batch.dispose();
    geo.dispose();
    mat.dispose();
    if (initialized) renderer.dispose();
  }
  function fail() {
    if (alive) {
      stop();
      error();
    }
  }
  let aspect = 1;
  function frame(now: number) {
    if (!alive) return;
    try {
      raf = requestAnimationFrame(frame);
      const view = read(),
        changed = previous !== view;
      if (changed) {
        if (view.move !== previous?.move || view.player !== previous?.player) {
          stamp = now;
          pace?.beginShot();
        }
        previous = view;
      }
      if (pace && !pace.due(now, view.idle, changed || dirty)) return;
      if (dirty) {
        const w = host.clientWidth,
          h = host.clientHeight;
        if (!w || !h) return;
        aspect = w / h;
        renderer.setPixelRatio(
          pace?.ratio(w, h) ?? Math.min(2, devicePixelRatio),
        );
        renderer.setSize(w, h, false);
        const span = Math.max(14, 10.4 / aspect);
        camera.left = (-span * aspect) / 2;
        camera.right = -camera.left;
        camera.top = span / 2;
        camera.bottom = -span / 2;
        camera.updateProjectionMatrix();
        sky?.repeat.set(
          Math.min(1, (aspect * 9) / 16),
          Math.min(1, 16 / 9 / aspect),
        );
        sky?.offset.set((1 - sky.repeat.x) * 0.5, (1 - sky.repeat.y) * 0.5);
        dirty = false;
      }
      const move = view.move,
        t = reduced.matches ? 2 : (now - stamp) / 1000;
      const height = view.height,
        before = move?.before ?? height;
      const p = Math.min(1, t / 0.68),
        follow = before + (height - before) * p * p * (3 - 2 * p);
      const center = Math.max(3.1, follow - 0.25) + (aspect < 0.85 ? 0.4 : 0);
      camera.position.set(13, center + 10, 29);
      camera.lookAt(0, center, 0);
      // Keep the settled part of the tower in the instance buffer. Only
      // rebuild it after a landing, a player change or a camera boundary.
      const first = Math.max(0, Math.floor(center) - 12);
      const settled = t >= 0.74 ? height : Math.min(height, before);
      if (
        first !== fixedStart ||
        settled !== fixedEnd ||
        owner !== view.player
      ) {
        fixedStart = first;
        fixedEnd = settled;
        owner = view.player;
        count = 0;
        if (first === 0) {
          box(0, -2.05, 0, 5, 4, 4, "#1e527b");
          box(0, -0.17, 0, 5.3, 0.32, 4.3, "#ffe7b0");
          for (let j = -4; j <= 4; j++)
            box(j * 0.53, -0.55, 2.02, 0.29, 0.35, 0.05, "#ffbf35", -0.35);
        }
        for (let i = first; i < settled; i++) floor(i, i + 0.5, 0, view.player);
        fixedCount = count;
      }
      count = fixedCount;
      const swing = reduced.matches ? 0 : Math.sin(now * 0.0018) * 0.76;
      for (let i = settled; i < height; i++) {
        const u = Math.min(1, Math.max(0, (t - (i - before) * 0.08) / 0.41));
        const drop = 1 - u * u;
        floor(
          i,
          i + 0.5 + drop * (2.15 + swing * 0.19),
          drop * swing,
          view.player,
        );
      }
      if (height < before && t < 0.8)
        floor(height, height + 0.5 - 13 * t * t, 8 * t, view.player);

      if (view.idle) {
        // Finish the winning tower with a checkered pennant.
        box(0, height + 1.6, 0, 0.085, 3.2, 0.085, "#144675");
        box(0, height + 3.23, 0, 0.17, 0.17, 0.17, "#ffbe31");
        for (let row = 0; row < 4; row++)
          for (let col = 0; col < 7; col++) {
            const z = reduced.matches
              ? 0
              : Math.sin(col * 0.83 - now * 0.003) * col * 0.028;
            box(
              0.17 + col * 0.3,
              height + 2.96 - row * 0.29,
              z,
              0.31,
              0.3,
              0.075,
              (col + row) % 2 ? "#143663" : "#ffffff",
            );
          }
      } else {
        const lift = move ? Math.max(0, 1 - Math.max(0, t - 0.65) / 0.48) : 0;
        const hook = follow + 4.65 + swing * 0.19 + lift * 4.6;
        if (t > 0.56 || !move) {
          const y = hook - 2;
          floor(height, y, swing, view.player);
          for (let j = -1; j <= 1; j += 2) {
            box(
              swing + j * 0.82,
              y + 1.04,
              0,
              0.045,
              1.98,
              0.045,
              "#173355",
              j * 0.96,
            );
            box(swing + j * 1.6, y + 0.53, 0, 0.18, 0.19, 0.2, "#f39514");
          }
        }
        box(swing, hook + 9, 0, 0.055, 18, 0.055, "#342458");
        box(swing, hook, 0, 0.86, 0.48, 0.56, "#ffbe31");
        for (let j = -1; j <= 1; j++)
          box(swing + j * 0.25, hook, 0.29, 0.11, 0.44, 0.03, "#39264b", -0.34);
        box(swing, hook - 0.36, 0, 0.13, 0.27, 0.12, "#413052");
        box(swing + 0.09, hook - 0.51, 0, 0.31, 0.11, 0.12, "#413052");
      }
      if (height > before && t > 0.4 && t < 1.32) {
        const u = t - 0.4;
        for (let j = 0; j < 32; j++) {
          const v = j * 2.4;
          box(
            Math.cos(v) * (2 + u * 4),
            height + u * (4 + (j % 6)) - 10 * u * u,
            Math.sin(v) * 3,
            0.12,
            0.24,
            0.1,
            paint[j % 6],
            v + u * 7,
          );
        }
      }
      batch.count = count;
      batch.instanceMatrix.needsUpdate = true;
      batch.instanceColor.needsUpdate = true;
      renderer.render(scene, camera);
      if (pace) dirty = pace.adapt(view.idle);
      if (!shown && (!sky || sky.image)) {
        shown = true;
        ready();
      }
    } catch {
      fail();
    }
  }
  if ("onDeviceLost" in renderer) renderer.onDeviceLost = fail;
  else canvas.addEventListener("webglcontextlost", fail);
  void ("init" in renderer ? renderer.init() : Promise.resolve())
    .then(() => {
      if (!alive) {
        renderer.dispose();
        return;
      }
      initialized = true;
      host.appendChild(canvas);
      resize.observe(host);
      raf = requestAnimationFrame(frame);
    })
    .catch(fail);
  return stop;
}

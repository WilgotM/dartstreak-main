import {
  Color, InstancedMesh, Mesh, Scene, SRGBColorSpace, Texture,
  TextureLoader, type Material,
} from "three/webgpu";
import { isTV } from "@/tv";
import { gameRenderer } from "../renderer";
import { createTVPacing } from "../renderPacing";
import { cameraRig } from "./camera";
import { village } from "./village";
import { ice } from "./ice";
import { stones } from "./stones";
import type { View } from "./view";

export function mountCurling(
  host: HTMLElement, read: () => View | null,
  onReady: () => void, onFailure: (reason: unknown) => void,
) {
  const renderer = gameRenderer();
  const canvas = renderer.domElement as HTMLCanvasElement;
  const scene = new Scene();
  scene.background = new Color("#85daff");
  const { camera, update } = cameraRig();
  const pacing = isTV ? createTVPacing(900) : null;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const invalidate = () => { dirty = true; };
  const resize = new ResizeObserver(invalidate);
  let alive = true, initialized = false, dirty = true, ready = false;
  let previous: View | null = null;
  let w = 0, h = 0, last = 0, t = 0, raf = 0;
  let move: ReturnType<typeof village>, draw: ReturnType<typeof stones>;
  let scatter: ReturnType<typeof ice>;
  const loader = new TextureLoader();
  const maps = ["alps", "ice", "granite"].map((name) => {
    const map = loader.load("/curling/" + name + ".webp", undefined, undefined, fail);
    if (!isTV || name === "granite") map.colorSpace = SRGBColorSpace;
    if (name === "ice") map.anisotropy = isTV ? 1 : 8;
    return map;
  });

  function stop() {
    if (!alive) return;
    alive = false;
    resize.disconnect();
    motion.removeEventListener("change", invalidate);
    cancelAnimationFrame(raf);
    canvas.removeEventListener("webglcontextlost", fail);
    const materials = new Set<Material>(), textures = new Set<Texture>(maps);
    scene.traverse((node) => {
      if (node instanceof InstancedMesh) node.dispose();
      if (node instanceof Mesh) {
        node.geometry.dispose();
        materials.add(node.material);
      }
    });
    for (const mat of materials) {
      for (const tex of Object.values(mat)) if (tex instanceof Texture) textures.add(tex);
      mat.dispose();
    }
    for (const tex of textures) tex.dispose();
    scene.clear();
    if (initialized) renderer.dispose();
    canvas.remove();
  }
  function fail(reason: unknown) {
    if (!alive) return;
    stop();
    onFailure(reason);
  }

  function frame(now: number) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const view = read();
    if (!view || document.hidden) return;
    const reduced = motion.matches;
    const preview = view.mode === "menu" || view.finished;
    const active = view.mode === "play" && !!view.flight;
    const changed = dirty || previous !== view;
    if (reduced && !changed) return;
    if (pacing) {
      if (active && (previous?.mode !== "play" || previous.flight !== view.flight || previous.started !== view.started))
        pacing.beginShot();
      if (!pacing.due(now, preview, changed)) return;
    } else if (preview && !changed && now - last < 31) return;
    try {
      if (!move) {
        if (maps.some((map) => !map.image)) return;
        move = village(scene, maps[0], maps[1]);
        draw = stones(scene, maps[2]);
        scatter = ice(scene);
      }
      if (dirty) {
        w = host.clientWidth;
        h = host.clientHeight;
        if (!w || !h) return;
        const ratio = pacing?.ratio(w, h) ??
          Math.min(devicePixelRatio || 1, 2.25, Math.sqrt(2700000 / (w * h)));
        renderer.setDrawingBufferSize(w, h, ratio);
        dirty = false;
      }
      if (!reduced) t += Math.min(0.06, (now - last) / 1000);
      const elapsed = active
        ? reduced ? view.revealed ? view.flight.duration : 0 : Math.max(0, now - view.started) * view.speed / 1000
        : 0;
      const stone = draw(view, elapsed);
      const cheer = active && !reduced && view.revealed && view.flight.delivered ? 1 : 0;
      const close = view.mode === "play" && w / h >= 1.5 && w / h <= 1.78 &&
        (view.overhead || view.finished || elapsed >= 1.7);
      move(t, view.mode === "menu", cheer, close);
      scatter(view, t, elapsed, reduced);
      update(view, w / h, stone, t, elapsed);
      renderer.render(scene, camera);
      if (pacing) dirty = pacing.adapt(preview, active);
      previous = view;
      last = now;
      if (!ready) {
        ready = true;
        onReady();
      }
    } catch (reason) {
      fail(reason);
    }
  }

  if ("onDeviceLost" in renderer) renderer.onDeviceLost = fail;
  else canvas.addEventListener("webglcontextlost", fail, { once: true });
  void ("init" in renderer ? renderer.init() : Promise.resolve()).then(() => {
    if (!alive) {
      renderer.dispose();
      return;
    }
    initialized = true;
    canvas.dataset.renderer =
      "backend" in renderer && "isWebGPUBackend" in renderer.backend ? "webgpu" : "webgl2";
    host.appendChild(canvas);
    motion.addEventListener("change", invalidate);
    resize.observe(host);
    raf = requestAnimationFrame(frame);
  }).catch(fail);
  return stop;
}

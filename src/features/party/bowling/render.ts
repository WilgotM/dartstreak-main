import { gameRenderer } from "../renderer";
import { isTV } from "@/tv";
import { createTVPacing } from "../renderPacing";
import {
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  PCFShadowMap,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  BasicShadowMap,
  type Material,
} from "three/webgpu";
import { v } from "../miniGolf3d/art";
import { shadeBackdrop } from "../miniGolf3d/sky";
import { createAction } from "./action";
import { alley } from "./alley";
import { cameraRig } from "./camera";
import { timing } from "./session";
import { surrounds } from "./surrounds";
import type { View, Venue } from "./view";

function world(venue: Venue, compact: boolean, maple: Texture, resin: Texture) {
  const scene = new Scene(),
    lane = new Group(),
    rig = cameraRig();
  const night = venue === "aurora";
  const sun = new DirectionalLight(night ? "#bbd7ff" : "#fff1d7", night ? 1.69 : 2.5);
  sun.target.position.set(0, 0, 2.77);
  sun.position.copy(sun.target.position).add(v(-3.3, 6.81, 2.18));
  sun.castShadow = true;
  const shadow = sun.shadow;
  shadow.autoUpdate = false;
  Object.assign(shadow.camera, {
    left: -4.3,
    right: 4.3,
    top: 4.7,
    bottom: -4.7,
    near: 1,
    far: 16,
  });
  shadow.camera.updateProjectionMatrix();
  shadow.mapSize.setScalar(isTV ? 512 : compact ? 1024 : 2048);
  shadow.normalBias = 0.0025;
  shadow.bias = -0.00023;
  shadow.radius = 2;
  scene.add(
    lane,
    new HemisphereLight(
      night ? "#a6c5ff" : "#fffdfa",
      night ? "#b199eb" : "#bedbff",
      night ? 1.59 : 1.94,
    ),
    sun,
    sun.target,
  );
  const drift = surrounds(scene, venue);
  const guards = alley(lane, venue, maple);
  if (isTV) {
    // Reuse golf's opaque vertex-colour pass for the surrounding scenery.
    // Keep the lacquer, reflections and moving pins on their own materials.
    scene.traverse((item) => {
      if (
        item instanceof InstancedMesh &&
        item.instanceColor &&
        "isMeshGouraudMaterial" in item.material
      ) {
        shadeBackdrop(item, item.renderOrder);
      }
    });
    lane.renderOrder = -1;
  }
  const act = createAction(lane, resin);
  return {
    venue,
    scene,
    shadow,
    camera: rig.camera,
    update(
      view: View,
      w: number,
      h: number,
      t: number,
      dt: number,
      now: number,
      reduced: boolean,
    ) {
      const menu = view.mode === "menu";
      guards.visible = menu ? view.easy : view.lane.difficulty === "easy";
      const shot = menu ? null : view.play;
      const elapsed = menu ? 0 : Math.max(0, now - view.started);
      let ms = 0;
      if (shot) {
        const { speed } = timing(shot, reduced);
        ms = reduced
          ? view.mode === "play" && view.revealed
            ? shot.flight.duration
            : 0
          : elapsed * speed;
      }
      drift(t);
      const ball = act(view, t, ms, reduced);
      rig.update(view, w, h, t, dt, ms, ball, reduced);
    },
    dispose() {
      const materials = new Set<Material>();
      scene.traverse((o) => {
        if (o instanceof InstancedMesh) o.dispose();
        if (o instanceof Mesh) {
          o.geometry.dispose();
          materials.add(o.material);
        }
      });
      for (const m of materials) {
        for (const tex of Object.values(m))
          if (tex instanceof Texture && tex !== maple && tex !== resin) tex.dispose();
        m.dispose();
      }
      shadow.dispose();
      scene.clear();
    },
  };
}

// A single device, canvas and pair of textures serve the selector, the game
// and replays. Only the scenery is replaced when the player changes venues.
export function mountBowling(
  host: HTMLElement,
  read: () => View | null,
  onReady: () => void,
  onFailure: (err: unknown) => void,
) {
  const renderer = gameRenderer();
  const canvas = renderer.domElement as HTMLCanvasElement;
  const pacing = isTV ? createTVPacing() : null;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const resize = new ResizeObserver(() => {
    dirty = true;
  });
  let world3d: ReturnType<typeof world>, seen: View, region: HTMLElement;
  let raf = 0,
    w = 0,
    h = 0,
    last = 0,
    clock = 0,
    slow = 0,
    scale = 1;
  let dirty = true,
    ready = false,
    alive = true,
    initialised = false;
  const loader = new TextureLoader();
  const maple = loader.load(
    "/bowling/maple.webp",
    () => {
      dirty = true;
    },
    undefined,
    fail,
  );
  maple.colorSpace = SRGBColorSpace;
  maple.anisotropy = isTV ? 1 : 8;
  const resin = loader.load(
    "/bowling/resin.webp",
    () => {
      dirty = true;
    },
    undefined,
    fail,
  );
  resin.wrapS = resin.wrapT = RepeatWrapping;
  function stop() {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(raf);
    resize.disconnect();
    world3d?.dispose();
    maple.dispose();
    resin.dispose();
    if (initialised) renderer.dispose();
    canvas.remove();
  }
  function fail(err: unknown) {
    if (!alive) return;
    stop();
    onFailure(err);
  }
  function frame(now: number) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const view = read();
    if (document.hidden || !view || !maple.image || !resin.image) return;
    const lens = view.mode === "menu" ? null : view.frame;
    if (lens !== region) {
      if (region) resize.unobserve(region);
      region = lens;
      if (lens) resize.observe(lens);
      dirty = true;
    }
    const reduced = motion.matches;
    const rolling = view.mode === "play" && !!view.play;
    const changed = dirty || view !== seen;
    const elapsed = now - last;
    if (!changed && reduced) return;
    if (pacing && world3d?.venue !== view.venue) pacing.beginShot(true);
    else if (pacing && view.mode === "play" && view.play &&
        (seen?.mode !== "play" || view.play !== seen.play)) pacing.beginShot();
    if (
      pacing ? !pacing.due(now, view.mode === "menu", changed) : !changed && !rolling && elapsed < 31
    )
      return;
    try {
      if (dirty) {
        w = host.clientWidth;
        h = host.clientHeight;
        if (!w || !h) return;
        const ratio =
          pacing?.ratio(w, h) ??
          scale * Math.min(devicePixelRatio || 1, 2.25, Math.sqrt(2350000 / (w * h)));
        renderer.setDrawingBufferSize(w, h, ratio);
        dirty = false;
      }
      if (!world3d || world3d.venue !== view.venue) {
        world3d?.dispose();
        world3d = world(view.venue, isTV || w < 800, maple, resin);
      }
      const dt = Math.min(0.06, elapsed / 1000);
      if (!reduced) clock += dt;
      world3d.update(view, w, h, clock, dt, now, reduced);
      world3d.shadow.needsUpdate = !!(changed || rolling);
      renderer.render(world3d.scene, world3d.camera);
      // Let the full lane calibrate before the first roll, but only use
      // frames with a moving ball as evidence for increasing resolution.
      if (pacing) dirty = pacing.adapt(view.mode === "menu", rolling);
      else if (rolling && !reduced && !changed && elapsed < 180) {
        slow = Math.max(0, slow + (elapsed > 31 ? 1 : -1));
        if (slow >= 20 && scale > 0.72) {
          slow = 0;
          scale *= 0.84;
          dirty = true;
        }
      }
      last = now;
      seen = view;
      if (!ready) {
        ready = true;
        onReady();
      }
    } catch (error) {
      fail(error);
    }
  }
  if ("onDeviceLost" in renderer) renderer.onDeviceLost = fail;
  else canvas.addEventListener("webglcontextlost", fail, { once: true });
  void ("init" in renderer ? renderer.init() : Promise.resolve())
    .then(() => {
      if (!alive) {
        renderer.dispose();
        return;
      }
      initialised = true;
      // The TV uses the moving contact shadows from action.ts. A second
      // depth pass for the entire lane misses the 50 Hz display deadline.
      renderer.shadowMap.enabled = !isTV;
      renderer.shadowMap.type = isTV ? BasicShadowMap : PCFShadowMap;
      canvas.dataset.renderer =
        "backend" in renderer && "isWebGPUBackend" in renderer.backend ? "webgpu" : "webgl2";
      host.appendChild(canvas);
      resize.observe(host);
      raf = requestAnimationFrame(frame);
    })
    .catch(fail);
  return stop;
}

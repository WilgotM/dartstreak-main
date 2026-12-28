import { gameRenderer } from "../renderer";
import { isTV } from "@/tv";
import { createTVPacing } from "../renderPacing";
import {
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  PCFShadowMap,
  Scene,
  Texture,
  BasicShadowMap,
  type Material,
} from "three/webgpu";
import { createCamera, type View } from "./camera";
import { type SkyHole } from "./courses";
import { v } from "./art";
import { golfBall } from "./ball";
import { fairway } from "./fairway";
import { foundations } from "./islands";
import { landmarks } from "./landmarks";
import { scenery } from "./scenery";
import { attractions } from "./attractions";
import { sky } from "./sky";

function world(hole: SkyHole, compact: boolean) {
  const scene = new Scene();
  const group = new Group();
  const sunlight = new DirectionalLight(
    hole.world === "neon" ? "#dfdbff" : "#fff1da",
    2.45,
  );
  const target = hole.path[0].clone().lerp(hole.cup, 0.5);
  const size = hole.table || hole.world !== "sky" ? 29 : 19;
  sunlight.target.position.copy(target);
  sunlight.position.copy(target).add(v(-16, 29, 11));
  sunlight.castShadow = true;
  sunlight.shadow.autoUpdate = !isTV;
  sunlight.shadow.needsUpdate = true;
  Object.assign(sunlight.shadow.camera, {
    left: -size,
    right: size,
    top: size,
    bottom: -size,
    near: 1,
    far: 73,
  });
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.mapSize.setScalar(isTV ? 512 : compact ? 1024 : 2048);
  sunlight.shadow.normalBias = 0.028;
  sunlight.shadow.bias = -0.00027;
  sunlight.shadow.radius = 2;
  scene.add(
    group,
    new HemisphereLight("#fffdf8", "#cfe0fc", 1.94),
    sunlight,
    sunlight.target,
  );
  const islands = hole.world === "sky";
  const drift = islands ? sky(scene, hole) : scenery(scene, hole);
  const move = attractions(hole, group);
  const bridge = new Group();
  group.add(bridge);
  const wave = fairway(hole, group, bridge);
  if (islands) foundations(hole, group, bridge);
  // Fade the upper deck out when the ball descends below the flyover.
  bridge.traverse((item) => {
    if (item instanceof Mesh) {
      item.material.transparent = true;
      item.material.depthWrite = false;
      item.castShadow = false;
    }
  });
  const spin = islands ? landmarks(hole, group) : null;
  const ball = golfBall(hole, group);
  const rig = createCamera();
  let elapsed = 0, shadowAt = 0;
  return {
    hole,
    scene,
    camera: rig.camera,
    update(view: View, now: number, dt: number, reduced: boolean) {
      if (!reduced) elapsed += dt;
      drift(elapsed);
      if (isTV && now >= shadowAt) {
        sunlight.shadow.needsUpdate = true;
        shadowAt = now + 250;
      }

      spin?.(elapsed);
      ball.update(view, now, reduced);
      rig.update(view, ball.pos, ball.ahead, elapsed, dt, reduced);
      if (hole.name === "spiral") {
        const height =
          view.mode === "play" && view.transition === "intro" ? rig.focus.y : ball.pos.y;
        const opacity =
          view.mode !== "play" ? 1 : Math.max(0, Math.min(1, (height + 7.7) / 1.8));
        bridge.visible = opacity > 0;
        bridge.traverse((item) => {
          if (item instanceof Mesh) {
            item.material.opacity = opacity;
            item.material.depthWrite = opacity === 1;
          }
        });
      }
      const phase = view.mode === "menu" ? elapsed : ball.phase;
      move(phase);
      wave(elapsed, phase);
      if (scene.fog instanceof Fog) {
        // Keep the entire route readable when overview pulls the lens back.
        const altitude = rig.camera.position.y - target.y;
        scene.fog.near = Math.max(27, altitude * 1.35);
        scene.fog.far = scene.fog.near + 59;
      }
      ball.align(rig.camera);
    },
    dispose() {
      const materials = new Set<Material>();
      scene.traverse((item) => {
        if (item instanceof InstancedMesh) item.dispose();
        if (item instanceof Mesh) {
          item.geometry.dispose();
          materials.add(item.material);
        }
      });
      for (const mat of materials) {
        for (const value of Object.values(mat))
          if (value instanceof Texture) value.dispose();
        mat.dispose();
      }
      sunlight.shadow.dispose();
      scene.clear();
    },
  };
}

// A single WebGPU device and canvas serve the menu, all five holes and
// replays. Three's renderer also provides the WebGL 2 compatibility backend.
export function mountSky(
  host: HTMLElement,
  read: () => View,
  onReady: () => void,
  onError: (reason: unknown) => void,
) {
  const renderer = gameRenderer();
  const canvas = renderer.domElement as HTMLCanvasElement;
  const pacing = isTV ? createTVPacing() : null;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const resize = new ResizeObserver(() => {
    dirty = true;
  });
  let active: ReturnType<typeof world>;
  let frame = 0,
    last = 0,
    initialized = false,
    running = true,
    dirty = true,
    ready = false;
  let previous: View;
  let lens: HTMLElement;
  let width = 0,
    height = 0;
  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(frame);
    resize.disconnect();
    active?.dispose();
    if (initialized) renderer.dispose();
    canvas.remove();
  }
  function fail(error: unknown) {
    if (!running) return;
    stop();
    onError(error);
  }
  function draw(now: number) {
    if (!running) return;
    frame = requestAnimationFrame(draw);
    const view = read();
    if (document.hidden || !view) return;
    const region = view.mode === "menu" ? null : view.frame;
    if (region !== lens) {
      if (lens) resize.unobserve(lens);
      lens = region;
      if (lens) resize.observe(lens);
      dirty = true;
    }
    const reduced = motion.matches;
    const changed = view !== previous || dirty;
    const idle = view.mode === "menu";
    if (!changed && reduced) return;
    if (pacing ? !pacing.due(now, idle, changed) : !changed && idle && now - last < 32)
      return;
    try {
      if (dirty) {
        width = host.clientWidth;
        height = host.clientHeight;
        if (!width || !height) return;
        const ratio =
          pacing?.ratio(width, height) ??
          Math.min(
            window.devicePixelRatio || 1,
            2,
            Math.sqrt(2700000 / (width * height)),
          );
        renderer.setDrawingBufferSize(width, height, ratio);
        dirty = false;
      }
      if (!active || active.hole !== view.hole) {
        active?.dispose();
        active = world(view.hole, isTV || width < 800);
      }
      // Extend the frustum behind the HUD rather than covering the ball
      // with the dartboard on a phone.
      if (lens) {
        active.camera.setViewOffset(
          width,
          Math.max(lens.clientHeight, 1),
          0,
          -lens.offsetTop,
          width,
          height,
        );
      } else {
        active.camera.clearViewOffset();
        active.camera.aspect = width / height;
      }
      active.update(view, now, Math.min(0.08, (now - last) / 1000), reduced);
      renderer.render(active.scene, active.camera);
      if (pacing) dirty = pacing.adapt(idle);
      last = now;
      previous = view;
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
      if (!running) {
        renderer.dispose();
        return;
      }
      initialized = true;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = isTV ? BasicShadowMap : PCFShadowMap;
      canvas.dataset.renderer =
        "backend" in renderer && "isWebGPUBackend" in renderer.backend ? "webgpu" : "webgl2";
      host.appendChild(canvas);
      resize.observe(host);
      frame = requestAnimationFrame(draw);
    })
    .catch(fail);
  return stop;
}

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
  BasicShadowMap,
  type Material,
} from "three/webgpu";
import { contacts } from "./collisions";
import { createCamera, type View } from "./camera";
import { type SkyHole } from "./courses";
import { GolfTextures, v } from "./art";
import { golfBall } from "./ball";
import { fairway } from "./fairway";
import { foundations } from "./islands";
import { landmarks } from "./landmarks";
import { scenery } from "./scenery";
import { attractions } from "./attractions";
import { jungle } from "./jungle";
import { carnivalPark } from "./carnival";
import { toyroom } from "./toyroom";
import { harbour } from "./harbour";
import { piracy } from "./piracy";
import { shadeBackdrop, sky } from "./sky";

function world(hole: SkyHole, compact: boolean, textures: GolfTextures) {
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
  // Bake the course shadow once on TV. The moving ball already carries
  // a separate contact shadow, updated against the fairway every frame.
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
  const pirate = hole.world === "pirate";
  const show =
    hole.world === "jurassic"
      ? jungle(scene, hole)
      : hole.world === "toybox"
        ? toyroom(scene, hole, textures)
        : hole.world === "carnival"
          ? carnivalPark(scene, hole)
          : null;
  const drift = show
    ? null
    : pirate
      ? harbour(scene, hole, textures)
      : islands
        ? sky(scene, hole)
        : scenery(scene, hole);
  const move = show ?? (pirate ? piracy(hole, group) : attractions(hole, group));
  const bridge = new Group();
  group.add(bridge);
  const wave = fairway(hole, group, bridge, textures);
  if (islands) foundations(hole, group, bridge);
  // Fade the upper deck out when the ball descends below the flyover.
  const deckMaterials = new Set<Material>();
  bridge.traverse((item) => {
    if (item instanceof Mesh) {
      deckMaterials.add(item.material);
      item.material.transparent = !isTV;
      item.material.depthWrite = true;
      item.castShadow = false;
    }
  });
  const spin = islands ? landmarks(hole, group) : null;
  const ball = golfBall(hole, group, textures);
  if (isTV) {
    // Opaque foreground first, including nested groups. Transparent props
    // retain their normal ordering in the renderer's separate blend pass.
    group.traverse((item) => {
      if (item instanceof Group) item.renderOrder = -1;
    });
    scene.traverse((item) => {
      if (
        item instanceof InstancedMesh &&
        item.instanceColor &&
        "isMeshGouraudMaterial" in item.material &&
        !item.material.transparent &&
        !deckMaterials.has(item.material)
      ) {
        item.receiveShadow = false;
        shadeBackdrop(item, item.renderOrder);
      }
    });
  }
  const rig = createCamera();
  const projected = v();
  const tagsAt = new WeakMap<HTMLElement, number>();
  const xs = new Float32Array(8),
    ys = new Float32Array(8);
  let elapsed = 0;
  let deckOpacity = 1;
  return {
    hole,
    scene,
    camera: rig.camera,
    update(view: View, now: number, dt: number, reduced: boolean) {
      if (!reduced) elapsed += dt;
      drift?.(elapsed);

      spin?.(elapsed);
      ball.update(view, now, reduced);
      rig.update(view, ball.pos, ball.ahead, elapsed, dt, reduced);
      if (hole.name === "spiral") {
        const height =
          view.mode === "play" && view.transition === "intro" ? rig.focus.y : ball.pos.y;
        const opacity =
          view.mode !== "play" ? 1 : Math.max(0, Math.min(1, (height + 7.7) / 1.8));
        if (deckOpacity !== opacity) {
          bridge.visible = opacity > 0;
          deckOpacity = opacity;
          // Only blend the upper deck while it actually fades. Otherwise
          // it can reject obscured fragments just like the rest of the track.
          for (const material of deckMaterials) {
            material.opacity = opacity;
            material.depthWrite = opacity === 1;
            const transparent = !isTV || opacity < 1;
            if (material.transparent !== transparent) {
              material.transparent = transparent;
              // Three compiles opaque shaders with alpha fixed at one.
              material.needsUpdate = true;
            }
          }
        }
      }
      const phase = view.mode === "menu" ? elapsed : ball.phase;
      move(phase, elapsed, view, ball.pos);
      wave(elapsed, phase, view.mode === "play" ? view.putt?.start : undefined);
      if (scene.fog instanceof Fog) {
        // Keep the entire route readable when overview pulls the lens back.
        const altitude = rig.camera.position.y - target.y;
        scene.fog.near = Math.max(27, altitude * 1.35);
        scene.fog.far = scene.fog.near + 59;
      }
      ball.align(rig.camera);
    },
    placeNames(view: View, width: number, height: number) {
      if (view.mode === "menu" || !view.labels || view.putt) return;
      const tags = view.labels.children;
      for (let i = 0; i < tags.length; i++) {
        const tag = tags[i] as HTMLElement;
        projected.copy(i ? view.others[i - 1].pos : ball.pos).project(rig.camera);
        const x = ((1 + projected.x) * width) / 2;
        let y = ((1 - projected.y) * height) / 2 - 22;
        const hidden =
          (!i && view.sunk && !view.play) ||
          Math.abs(projected.z) > 1 ||
          Math.abs(projected.x) > 1 ||
          Math.abs(projected.y) > 1;
        if (tag.hidden !== hidden) tag.hidden = hidden;
        xs[i] = hidden ? Infinity : x;
        if (hidden) continue;
        for (let j = 0; j < i; j++) {
          if (Math.abs(xs[j] - x) < 126 && Math.abs(ys[j] - y) < 28) {
            y = ys[j] - 29;
            j = -1;
          }
        }
        ys[i] = y;
        const left = Math.round(x);
        const top = Math.round(y);
        const position = top * 65536 + left;
        if (tagsAt.get(tag) === position) continue;
        tagsAt.set(tag, position);
        tag.style.transform = `translate3d(${left}px,${top}px,0) translate(-50%,-100%)`;
      }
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
      for (const mat of materials) mat.dispose();
      sunlight.shadow.dispose();
      scene.clear();
    },
  };
}

// A single renderer and canvas serve the menu, all eight tours and
// replays. Three's renderer also provides the WebGL 2 compatibility backend.
export function mountSky(
  host: HTMLElement,
  read: () => View,
  onReady: () => void,
  onError: (reason: unknown) => void,
) {
  const renderer = gameRenderer();
  const textures = new GolfTextures();
  const canvas = renderer.domElement as HTMLCanvasElement;
  const pacing = isTV ? createTVPacing() : null;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const resize = new ResizeObserver(() => {
    dirty = true;
  });
  let active: ReturnType<typeof world>;
  let outgoing: ReturnType<typeof world> | undefined;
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
    outgoing?.dispose();
    textures.dispose();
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
    const newHole = active?.hole !== view.hole;
    if (
      view.mode === "play" &&
      view.play &&
      (previous?.mode !== "play" || view.play !== previous.play)
    )
      pacing?.beginShot();
    if (pacing ? !pacing.due(now, idle, changed) : !changed && idle && now - last < 32)
      return;
    try {
      if (dirty) {
        width = host.clientWidth;
        height = host.clientHeight;
        if (!width || !height) return;
        const ratio =
          pacing?.ratio(width, height) ??
          Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2700000 / (width * height)));
        renderer.setDrawingBufferSize(width, height, ratio);
        dirty = false;
      }
      if (newHole) {
        const next = world(view.hole, isTV || width < 800, textures);
        // Keep shared shader programs referenced until the incoming materials
        // have acquired them on their first draw.
        outgoing = active;
        active = next;
        if (pacing && "compile" in renderer) {
          // Prepare the collision grid and hidden trail/impact materials
          // while loading, before the first physical throw.
          contacts(view.hole);
          renderer.compile(active.scene, active.camera);
        }
      }
      // Extend the frustum behind the HUD rather than covering the ball
      // with the dartboard on a phone.
      if (lens && (newHole || changed)) {
        active.camera.setViewOffset(
          Math.max(lens.clientWidth, 1),
          Math.max(lens.clientHeight, 1),
          -lens.offsetLeft,
          -lens.offsetTop,
          width,
          height,
        );
      } else if (!lens) {
        active.camera.clearViewOffset();
        active.camera.aspect = width / height;
      }
      const dt = last ? Math.min(0.08, (now - last) / 1000) : 0;
      active.update(view, now, dt, reduced);
      renderer.render(active.scene, active.camera);
      active.placeNames(view, width, height);
      outgoing?.dispose();
      outgoing = undefined;
      // Scene creation and the first shadow pass aren't camera travel time.
      if (newHole) pacing?.beginShot(true);
      // The flyover and SVG aim guide have different costs from ball
      // tracking. Only actual strokes can lower the next stroke's resolution.
      if (pacing) dirty = pacing.adapt(view.mode !== "play" || !view.play);
      last = newHole ? 0 : now;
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
        "backend" in renderer && "isWebGPUBackend" in renderer.backend
          ? "webgpu"
          : "webgl2";
      host.appendChild(canvas);
      resize.observe(host);
      frame = requestAnimationFrame(draw);
    })
    .catch(fail);
  return stop;
}

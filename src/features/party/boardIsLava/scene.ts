import { isTV } from "@/tv";
import { createTVPacing } from "../renderPacing";
import {
  AmbientLight,
  DirectionalLight,
  DoubleSide,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  TextureLoader,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { DARTBOARD_NUMBERS } from "@/lib/trainingDartbot";
import type { Hit } from "./game";
import { makeBoard, makeDart } from "./geometry";
import { makeEmbers, makeShards } from "./particles";
import { groundVertex, groundFragment, stoneVertex, stoneFragment } from "./shaders";

export interface SceneState {
  lava: number[];
  darts: Hit[];
  feedback: Hit | null;
  color: string;
}

export function mountScene(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  target: HTMLElement,
  initial: SceneState,
  onReady: (ready: boolean) => void,
  openedAt: number,
) {
  const renderer = new WebGLRenderer({ canvas, context });
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 5;
  const pacing = isTV ? createTVPacing() : null;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Both maps are local images. Match CSS and the lobby's image preload.
  const loader = new TextureLoader().setCrossOrigin(undefined);
  let disposed = false;
  let loaded = 0;
  let frame = 0;
  let paused = false;
  let dirty = true;
  let ready = false;
  const start = openedAt / 1000;
  let lastFrame = 0;
  let current = initial;
  let intro = !isTV && !initial.darts.length && initial.lava.length === 3;
  let quality = 1;
  let slowFrames = 0;
  const sink = new Float32Array(21);
  const started = new Float32Array(20).fill(-10);
  const impact = new Vector4(0, 0, 10, 0);
  const shadow = new Vector3();
  const uniforms = {
    crater: {
      value: loader.load("/board-is-lava/crater.webp", loadedTexture, undefined, lost),
    },
    noiseMap: {
      value: loader.load("/board-is-lava/noise.webp", loadedTexture, undefined, lost),
    },
    seconds: { value: 0 },
    impact: { value: impact },
    sink: { value: sink },
    shadows: { value: [new Vector4(), new Vector4(), new Vector4()] },
    shadowCount: { value: 0 },
  };
  uniforms.noiseMap.value.wrapS = uniforms.noiseMap.value.wrapT = RepeatWrapping;
  const floor = new Mesh(
    new PlaneGeometry(64, 64),
    new ShaderMaterial({
      uniforms,
      vertexShader: groundVertex,
      fragmentShader: groundFragment,
      precision: isTV ? "mediump" : null,
      depthWrite: true,
    }),
  );
  const board = new Mesh(
    makeBoard(),
    new ShaderMaterial({
      uniforms,
      vertexShader: stoneVertex,
      fragmentShader: stoneFragment,
      side: DoubleSide,
    }),
  );
  // The slow convection field has much less fine detail than the stone,
  // darts and debris. Cache only that layer, in its original display space.
  const lava = isTV ? new WebGLRenderTarget(1, 1, { depthBuffer: false }) : null;
  const background = new Scene();
  const surface = lava && new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: { field: { value: lava.texture } },
      vertexShader: `varying vec2 coord;
        void main() { coord = uv; gl_Position = vec4(position.xy, 1., 1.); }`,
      fragmentShader: `uniform sampler2D field; varying vec2 coord;
        void main() { gl_FragColor = texture2D(field, coord); }`,
      depthWrite: false,
    }),
  );
  let nextLava = 0;
  if (lava) background.add(floor);
  // Fill the depth buffer with opaque stone before sampling the background.
  if (isTV) board.renderOrder = -1;
  const embers = makeEmbers();
  const shards = makeShards();
  const key = new DirectionalLight(0xffefcf, 3.8);
  key.position.set(-2, 3, 4);
  const bounce = new DirectionalLight(0xff6226, 3.4);
  bounce.position.set(1, -2, 0.2);
  scene.add(
    board,
    surface ?? floor,
    embers,
    shards.mesh,
    key,
    bounce,
    new AmbientLight(0xffeee0, 1.3),
  );
  const { mesh: dart, setColor } = makeDart(current.color);
  const darts = [dart, dart.clone(), dart.clone()];
  scene.add(...darts);
  const now = () => performance.now() / 1000;
  let hitAt = -10;
  let activeUntil = 0;

  function loadedTexture() {
    if (disposed || ++loaded < 2) return;
    // Never rewind to an empty crater if the SVG is already in play.
    if (now() - start > 0.6) intro = false;
    if (isTV) {
      // The first impact otherwise compiles the instanced colour shader mid-throw.
      // Warm a single pixel behind the loading screen, including a coloured shard.
      shards.mesh.setColorAt(0, key.color);
      shards.mesh.count = 1;
      renderer.setScissor(0, 0, 1, 1);
      renderer.setScissorTest(true);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
      shards.mesh.count = 0;
    }
    // Calibrate during the opening view, before the first dart arrives.
    if (pacing) activeUntil = now() + 1.8;
    resize();
  }

  // The face is also the DOM hit target. Its CSS box defines world units
  // in every orientation, even on an asymmetric safe area or after F11.
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const face = target.getBoundingClientRect();
    const radius = face.width / 2;
    if (!radius || !rect.width || !rect.height) return;
    const dx = face.left - rect.left + radius;
    const dy = face.top - rect.top + radius;
    camera.left = -dx / radius;
    camera.right = (rect.width - dx) / radius;
    camera.top = dy / radius;
    camera.bottom = (dy - rect.height) / radius;
    camera.updateProjectionMatrix();
    dirty = true;
    const scale =
      pacing?.ratio(rect.width, rect.height) ??
      Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt(2300000 / (rect.width * rect.height)),
      ) * quality;
    renderer.setSize(
      Math.round(rect.width * scale),
      Math.round(rect.height * scale),
      false,
    );
    if (lava) {
      lava.setSize(Math.ceil(canvas.width / 2), Math.ceil(canvas.height / 2));
      nextLava = 0;
    }
    embers.material.uniforms.pixelSize.value = Math.max(0.54, (radius * scale) / 280);
    requestDraw();
  }

  function requestDraw() {
    if (!frame && !disposed && loaded === 2 && !document.hidden)
      frame = requestAnimationFrame(draw);
  }

  function update(next: SceneState, stopped: boolean) {
    if (disposed) return;
    const time = now();
    const elapsed = time - start;
    if (next.color !== current.color) setColor(next.color);
    const hit = next.feedback;
    if (hit && hit !== current.feedback) {
      intro = false;
      activeUntil = time + 2.4;
      pacing?.beginShot();
      hitAt = time;
      impact.set(hit.x, -hit.y, 0, hit.points ? 0 : 1);
      if (!motion.matches) {
        shards.burst(hit.x, -hit.y, elapsed + 0.11, hit.points ? 12 : 43, !hit.points);
      }
    }
    if (current.lava.length !== next.lava.length) {
      intro = false;
      activeUntil = time + 2.4;
      for (let k = 0; k < 20; k++) {
        const n = DARTBOARD_NUMBERS[k];
        if (!next.lava.includes(n) || current.lava.includes(n)) continue;
        started[k] = elapsed + (k % 3) * 0.075;
      }
    }
    current = next;
    dirty = true;
    paused = stopped;
    requestDraw();
  }

  function draw(timestamp: number) {
    frame = 0;
    const idle = timestamp / 1000 > activeUntil;
    if (pacing && !pacing.due(timestamp, idle, dirty || motion.matches || paused)) {
      requestDraw();
      return;
    }
    dirty = false;
    if (pacing?.adapt(idle)) resize();
    const time = now();
    const elapsed = time - start;
    const reduced = motion.matches;
    const t = reduced ? 0 : elapsed;
    const age = reduced ? 10 : time - hitAt;
    impact.z = age - 0.11 < 0 ? 10 : age - 0.11;
    uniforms.seconds.value = t;
    embers.visible = !reduced;
    embers.material.uniforms.seconds.value = t;
    shards.mesh.visible = !reduced;
    if (!reduced) shards.update(t);
    const opening = intro && !reduced && elapsed < 2.24;
    const rise = opening ? Math.min(1, Math.max(0, (1.17 - elapsed) / 0.9)) : 0;
    board.rotation.x = rise * -0.34;
    board.rotation.z = rise * rise * -0.11;
    board.position.z = 0.35 * rise;
    for (let i = 0; i < 21; i++) {
      const lava = current.lava.includes(DARTBOARD_NUMBERS[i]);
      const falls = opening ? 1.23 + (i % 3) * 0.064 : started[i];
      const dropping = lava
        ? reduced
          ? 1
          : Math.min(1, Math.max(0, (elapsed - falls) / 0.81))
        : 0;
      if (sink[i] < 0.25 && dropping >= 0.25 && dropping < 0.9) {
        for (const r of [0.36, 0.69, 0.92]) {
          shards.burst(
            r * Math.sin((i * Math.PI) / 10),
            r * Math.cos((i * Math.PI) / 10),
            falls + 0.24 + r * 0.24,
            12,
            true,
          );
        }
      }
      sink[i] = Math.max(dropping, rise);
    }
    uniforms.shadowCount.value = 0;
    darts.forEach((mesh, i) => {
      const hit = current.darts[i];
      const flight = hit && hit === current.feedback ? age : 10;
      mesh.visible = !!hit && (!!hit.points || flight < 0.38);
      if (!mesh.visible) return;
      const approach = Math.max(0, 1 - flight / 0.11);
      const bounce = Math.max(0, flight - 0.11);
      const wobble = Math.sin(bounce * 77) * 0.115 * Math.exp(-bounce * 10);
      const drop = hit.points ? 0 : bounce * 3.4;
      mesh.position.set(
        hit.x + 0.28 * approach,
        -hit.y - approach * 0.77,
        0.077 + 1.6 * approach - drop,
      );
      mesh.rotation.set(
        -0.28 + wobble + approach * 0.75,
        -0.194 + i * 0.19 + drop * 0.5,
        i * 1.1 + 0.36,
      );
      mesh.scale.setScalar(0.78 + approach * 1.8);
      if (hit.points && approach === 0) {
        // Project the shaft along the key light onto the board. The tip
        // stays planted while the flight wobbles on impact.
        shadow.set(0, 0, 0.54).applyQuaternion(mesh.quaternion);
        uniforms.shadows.value[uniforms.shadowCount.value++].set(
          hit.x,
          -hit.y,
          shadow.x + 0.5 * shadow.z,
          shadow.y - 0.75 * shadow.z,
        );
      }
    });
    if (lava && (timestamp >= nextLava || reduced || paused || (impact.w && impact.z < 0.68))) {
      renderer.setRenderTarget(lava);
      renderer.render(background, camera);
      renderer.setRenderTarget(null);
      // The splash follows the dart at full cadence. Otherwise reuse the
      // previous texture for one refresh during active play.
      nextLava = timestamp + 30;
    }
    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      onReady(true);
    }
    if (!reduced && !paused && !document.hidden) {
      if (!pacing) {
        // Ignore tab switches and one-off shader compilation. On sustained
        // frame pressure reduce pixel work without changing the hit geometry.
        const dt = time - lastFrame;
        slowFrames = dt > 0.026 && dt < 0.2 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
        if (quality > 0.65 && slowFrames > 35) {
          quality *= 0.8;
          slowFrames = 0;
          resize();
        }
        lastFrame = time;
      }
      requestDraw();
    }
  }

  function lost() {
    if (disposed) return;
    onReady(false);
    dispose();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  observer.observe(canvas);
  observer.observe(target);
  canvas.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", requestDraw);
  motion.addEventListener("change", requestDraw);
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    canvas.removeEventListener("webglcontextlost", lost);
    document.removeEventListener("visibilitychange", requestDraw);
    motion.removeEventListener("change", requestDraw);
    for (const mesh of [board, floor, dart, embers, shards.mesh]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    surface?.geometry.dispose();
    surface?.material.dispose();
    lava?.dispose();
    shards.mesh.dispose();
    uniforms.crater.value.dispose();
    uniforms.noiseMap.value.dispose();
    renderer.dispose();
    if (!context.isContextLost()) renderer.forceContextLoss();
  }
  return { update, dispose };
}

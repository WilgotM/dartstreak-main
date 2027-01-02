import { PerspectiveCamera } from "three/webgpu";
import { clamp, release, type Stone } from "./physics";
import { v } from "./art";
import type { View } from "./view";

function ease(t: number) {
  const v = clamp(t);
  return v * v * (3 - 2 * v);
}

export function cameraRig() {
  const camera = new PerspectiveCamera(43, 16 / 9, 0.047, 182);
  const eye = v(), target = v();
  function update(view: View, aspect: number, stone: Stone, t: number, elapsed: number) {
    const portrait = aspect < 0.92;
    const narrow = Math.max(0, 1 / aspect - 1);
    camera.aspect = aspect;
    camera.fov = portrait ? 54 : 43;
    if (view.mode === "menu") {
      const slide = 0.091 * Math.sin(t * 0.31);
      const room = portrait ? 0.38 + narrow * 1.03 : Math.max(0, 1.78 / aspect - 1) * 1.76;
      eye.set(0.17 + slide, 0.812 + 0.018 * Math.sin(t * 0.57), 2.29 + room);
      target.set(portrait ? 0.217 : -0.42, portrait ? -0.37 : 0.462, -0.064);
    } else if (view.overhead || view.finished || (view.flight && !view.flight.players.length)) {
      eye.set(0, 6.05 + narrow * 3.87, 0.25);
      target.set(0, 0, portrait ? 0.74 : 0);
    } else {
      const moving = !!view.flight;
      const z = moving ? stone.z : release;
      const x = moving ? stone.x : 0;
      const rise = moving ? ease((elapsed - 0.57) / 1.13) : 0;
      const close = moving ? ease(elapsed / 0.6) : 0;
      const centre = 1 - rise;
      // Track the delivery from behind, then rise over the house before contact.
      const dz = Math.max(0, z) * centre;
      eye.set(
        x * centre * 0.74,
        0.655 + close * 0.55 + rise * 3.73 + narrow * (0.32 + rise * 4.12),
        dz + 1.65 + 1.67 * rise + narrow * 0.99,
      );
      target.set(x * centre * 0.7, 0.097 * centre, dz - (3.05 - 0.58 * close) * centre + (portrait ? 0.67 : 0));
    }
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }
  return { camera, update };
}

import { PerspectiveCamera, type Vector3 } from "three/webgpu";
import { v } from "../miniGolf3d/art";
import { clamp } from "./lane";
import { smooth, type View } from "./view";

export function cameraRig() {
  const camera = new PerspectiveCamera(35, 1, 0.022, 188);
  const target = v(),
    eye = v();
  let overhead = 0;
  return {
    camera,
    update(
      view: View,
      w: number,
      h: number,
      clock: number,
      delta: number,
      ms: number,
      ball: Vector3,
      reduced: boolean,
    ) {
      const mobile = w <= h * 1.15;
      const menu = view.mode === "menu";
      const lens = menu ? null : view.frame;
      const height = menu ? (mobile ? h * 0.44 : h) : Math.max(lens?.clientHeight ?? h, 1);
      const top = menu ? (mobile ? h * 0.081 : 0) : (lens?.offsetTop ?? 0);
      const shift = menu && !mobile ? w * 0.175 : 0;
      const aspect = w / height;
      if (menu) {
        overhead = 0;
        const orbit = 0.2 + 0.085 * Math.sin(0.285 * clock);
        camera.fov = mobile ? 37 : 35;
        const zoom = Math.max(mobile ? 1.08 : 1.04, (mobile ? 1.32 : 1.54) / aspect);
        eye.set(
          -2.03 * zoom * Math.sin(orbit),
          0.34 * zoom + 0.013 * Math.sin(clock * 0.39),
          2.03 * zoom * Math.cos(orbit),
        );
        target.set(-0.036, 0.204, 0.015);
      } else {
        const play = view.play;
        const flight = play?.flight;
        const track = flight && !reduced && !flight.line.miss;
        const p = track ? clamp(ms / flight.approach) : 0;
        const close = track ? smooth((ms - flight.approach + 160) / 955) : 0;
        // Hold on the deck for the collision and gently return to the foul line.
        const home = track ? smooth((ms - flight.duration - 60) / 434) : 0;
        const follow = track
          ? (p < 0.8 ? p : p + (p - 0.8) ** 2 * (1 - p) * 25) * (1 - home)
          : 0;
        const detail = close * (1 - home);
        const zoom = clamp(1.3 / aspect, 1, 1.65);
        const offset = clamp((zoom - 1) / 0.65);
        const drag = track ? clamp(ball.x, -0.52, 0.52) * Math.sin(p * Math.PI) : 0;
        const pitch = 0.173 + 0.045 * follow + 0.016 * detail;
        eye.set(
          0.37 * drag,
          0.584 - 0.078 * Math.sin(p * Math.PI) + 0.011 * detail,
          7.88 - 6.055 * follow - 0.34 * detail + 0.36 * offset,
        );
        camera.fov = 34 + 5.23 * follow + 5 * offset;
        target.set(drag * 0.59, eye.y - Math.tan(pitch) * 1.57, eye.z - 1.57);
        if (play?.replay && track) {
          const s = flight.line.entry >= 0 ? -1 : 1;
          const arc = s * (0.88 - 1.21 * smooth(ms / flight.duration));
          eye.set(
            1.36 * Math.sin(arc),
            0.368 + 0.26 * close,
            1.51 * Math.cos(arc) + 0.4 * offset,
          );
          target.set(0, 0.162, -0.22 + 0.24 * (1 - p));
          camera.fov = 40 + 6 * offset;
        }
        const toTop = view.overhead && !play ? 1 : 0;
        overhead = reduced
          ? toTop
          : overhead + (toTop - overhead) * (1 - Math.exp(-delta * 9.7));
        if (overhead > 0.001) {
          eye.lerp(v(0, 6.52, 4.59), overhead);
          target.lerp(v(0, 0, 2.92), overhead);
          camera.fov += (62 - camera.fov) * overhead;
        }
      }
      camera.setViewOffset(w, height, -shift, -top, w, h);
      camera.position.copy(eye);
      camera.lookAt(target);
    },
  };
}

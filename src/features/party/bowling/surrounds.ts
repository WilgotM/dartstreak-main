import type { Scene } from "three/webgpu";
import { Batch, Ribbon, v } from "../miniGolf3d/art";
import { flowers, island, pine } from "../miniGolf3d/islands";
import { windmill } from "../miniGolf3d/landmarks";
import { skyBackdrop } from "../miniGolf3d/sky";
import { cove } from "./cove";
import { aurora } from "./aurora";
import type { Venue } from "./view";

function islands(scene: Scene) {
  const clouds = skyBackdrop(scene, v(0, 0, 2.4));
  const b = new Batch(),
    rim = new Ribbon();
  const g = windmill(scene, v(-2.87, -0.37, -2.62), 0.278, 0.49, false);
  for (const [x, y, z, r] of [
    [-2.85, -0.37, -2.64, 1.43],
    [2.12, -0.38, -1.69, 1.04],
    [3.61, -0.23, -4.29, 1.62],
    [-1.85, -0.31, 3.8, 0.82],
    [2.1, -0.38, 3.14, 0.91],
  ]) {
    island(b, rim, v(x, y, z), r, r, r * 1.16, Math.floor(42 * z));
    for (let i = 0; i < 4; i++) {
      const sign = Math.sign(x);
      pine(
        b,
        v(x + r * sign * (i * 0.38 - 0.28), y - 0.036, z - 0.41 * r),
        r * (i % 2 ? 0.91 : 1.26),
        i % 2 === 1,
      );
    }
    flowers(b, v(x, y, z + 0.58 * r), 97, 0.61);
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const p = v(side * 1.27, -0.157, 5.84 - j * 1.08);
      island(b, rim, p, 0.42, 0.611, 0.81, 32 + j);
      if (j % 2) pine(b, p, 0.58);
      else flowers(b, p, 37 + j, 0.58);
    }
  }
  scene.add(b.build(false), rim.mesh());
  return (time: number) => {
    clouds(time);
    g(time);
  };
}
export function surrounds(scene: Scene, venue: Venue) {
  return venue === "cove" ? cove(scene) : venue === "aurora" ? aurora(scene) : islands(scene);
}

import { InstancedMesh, MeshBasicMaterial, Object3D, OctahedronGeometry, type Scene } from "three/webgpu";
import { randomSource, tau } from "./art";
import type { View } from "./view";

// One batch for snow beyond the rails and the chips kicked up on contact.
export function ice(scene: Scene) {
  const random = randomSource(98);
  const flakes = Array.from({ length: 184 }, (_, i) => ({
    x: (random() - 0.5) * 22, z: i % 2 ? -3.1 - random() * 11 : -1 - random() * 3,
    height: random() * 8, speed: 0.31 + random() * 0.46, size: 0.009 + random() * 0.019,
  }));
  const pieces = new InstancedMesh(new OctahedronGeometry(1),
    new MeshBasicMaterial({ color: "#fcffff" }), flakes.length + 64);
  pieces.frustumCulled = false;
  scene.add(pieces);
  const model = new Object3D();
  function add(x: number, y: number, z: number, size: number) {
    model.position.set(x, y, z);
    model.scale.setScalar(size);
    model.updateMatrix();
    pieces.setMatrixAt(pieces.count++, model.matrix);
  }
  return (view: View, t: number, elapsed: number, reduced: boolean) => {
    pieces.count = 0;
    if (reduced) return;
    if (view.mode === "menu" || (!view.overhead && !view.finished && elapsed < 1.3)) {
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const h = 8 - (f.height + t * f.speed) % 8;
        if (h > 0.3) add(f.x + 0.32 * Math.sin(t + i), h, f.z, f.size);
      }
    }
    if (view.mode === "play" && view.flight) {
      for (const hit of view.flight.hits) {
        const age = elapsed - hit.time;
        if (age < 0 || age > 0.39 || hit.speed < 0.55) continue;
        const force = Math.min(1, hit.speed / 3.2);
        for (let i = 0; i < 10 && pieces.count < pieces.instanceMatrix.count; i++) {
          const y = 0.1 + (0.72 + (i % 3) * 0.46) * age - 5 * age * age;
          if (y < 0.01) continue;
          const a = i * tau / 10 + hit.time;
          const d = age * (0.8 + force + 0.25 * (i % 4));
          add(hit.x + Math.cos(a) * d, y, hit.z + Math.sin(a) * d, (0.014 + force * 0.017) * (1 - age / 0.39));
        }
      }
    }
    pieces.instanceMatrix.needsUpdate = true;
  };
}

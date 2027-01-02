import {
  CanvasTexture, InstancedMesh, Mesh, MeshBasicMaterial, Object3D,
  PlaneGeometry, SRGBColorSpace, type Scene,
} from "three/webgpu";
import { clamp, backLine, halfWidth, line, pathX, radius, release } from "./physics";
import type { View } from "./view";

function decal(paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d");
  paint(ctx);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}

// Use the same centre line as the simulation. Stop the trace at the first
// obstruction so a guard never appears to let a stone pass through it.
export function guide(scene: Scene) {
  const dot = decal((ctx) => {
    ctx.beginPath();
    ctx.arc(48, 48, 46, 0, 2 * Math.PI);
    ctx.fillStyle = "white";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(48, 48, 35, 0, 2 * Math.PI);
    ctx.fillStyle = "#09508a";
    ctx.fill();
  });
  const pointer = decal((ctx) => {
    ctx.beginPath();
    ctx.moveTo(11, 33);
    ctx.lineTo(48, 67);
    ctx.lineTo(85, 33);
    ctx.lineCap = ctx.lineJoin = "round";
    for (const [width, colour] of [[22, "white"], [13, "#0b3e6c"]] as const) {
      ctx.lineWidth = width;
      ctx.strokeStyle = colour;
      ctx.stroke();
    }
  });
  const trace = new InstancedMesh(new PlaneGeometry().rotateX(-Math.PI / 2), dot, 24);
  trace.frustumCulled = false;
  const pin = new Mesh(new PlaneGeometry(0.43, 0.43), pointer);
  scene.add(trace, pin);
  const transform = new Object3D();
  let previous: View | null = null;
  return (view: View) => {
    if (previous === view) return;
    previous = view;
    trace.count = 0;
    pin.visible = false;
    if (view.mode === "menu" || view.flight || !view.aim || view.aim.label === "MISS") return;
    const track = line(view.aim);
    const overhead = view.overhead;
    let fromX = 0, fromZ = release;
    for (let j = 1; j <= 24; j++) {
      const u = overhead ? j / 24 : (j / 24) ** 1.65;
      const x = pathX(track, u), z = release + (track.z - release) * u;
      if (Math.abs(x) + radius >= halfWidth || z < backLine) break;
      const dx = x - fromX, dz = z - fromZ;
      if (view.stones.some((s) => {
        const a = s.x - fromX, b = s.z - fromZ;
        const f = clamp((a * dx + b * dz) / (dx * dx + dz * dz));
        return (a - f * dx) ** 2 + (b - f * dz) ** 2 < 4 * radius ** 2;
      })) break;
      fromX = x;
      fromZ = z;
      const size = j === 24 ? 0.177 : 0.071 + 0.045 * u;
      transform.position.set(x, 0.006, z);
      transform.scale.set(size, 1, size * (overhead || j === 24 ? 1 : 1.95 + 2.4 * u));
      transform.updateMatrix();
      trace.setMatrixAt(trace.count++, transform.matrix);
      if (j === 24 && !overhead) {
        pin.position.set(x, 0.18, z);
        pin.visible = true;
      }
    }
    trace.instanceMatrix.needsUpdate = true;
  };
}

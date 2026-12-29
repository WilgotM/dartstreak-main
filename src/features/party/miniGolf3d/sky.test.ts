import { describe, expect, it, vi } from "vitest";
import { InstancedMesh, Mesh, Scene } from "three/webgpu";
import { Batch, v } from "./art";
import { contacts } from "./collisions";
import { at, radius, skyIslands } from "./courses";
import { pine } from "./islands";
import { adventure, tours, worlds } from "./adventure";
import { atmosphere } from "./scenery";
import { sky } from "./sky";

vi.mock("@/tv", () => ({ isTV: true }));

describe("TV island scenery", () => {
  it("keeps all three coloured tiers while reducing distant tree geometry", () => {
    function tree(distant: boolean) {
      const batch = new Batch();
      pine(batch, v(), 2, false, distant);
      let triangles = 0;
      let instances = 0;
      batch.build(false).traverse((mesh) => {
        if (!(mesh instanceof InstancedMesh)) return;
        expect(mesh.instanceColor).toBeTruthy();
        instances += mesh.count;
        triangles += (mesh.geometry.index.count / 3) * mesh.count;
      });
      return { instances, triangles };
    }
    const far = tree(true);
    expect(far.instances).toBe(4);
    expect(far.triangles).toBeLessThan(tree(false).triangles / 2);
  });

  it("draws opaque scenery before the sky and keeps clouds moving", () => {
    const scene = new Scene();
    const update = sky(scene, skyIslands[0]);
    const dome = scene.children.find((item) => item.renderOrder === 10);
    expect(dome).toBeInstanceOf(Mesh);
    const clouds: InstancedMesh[] = [];
    scene.traverse((item) => {
      if (item instanceof InstancedMesh && item.parent?.renderOrder === 8)
        clouds.push(item);
    });
    expect(clouds.reduce((sum, mesh) => sum + mesh.count, 0)).toBe(32 * 6);
    update(0);
    const start = clouds[0].getWorldPosition(v());
    update(5);
    expect(clouds[0].getWorldPosition(v()).x).toBeGreaterThan(start.x);
  });
});

it.each(adventure)("retains contacts at shared edges on $name", (hole) => {
  const probe = contacts(hole);
  const section = hole.strips[0].sections[1];
  for (const side of [-1, 1]) {
    probe.sample(at(section, side * (section.width - radius), radius));
    expect(probe.ground.section).toBeTruthy();
    expect(probe.wall.section).toBeTruthy();
  }
});

it("draws the sky last in every other world", () => {
  for (const world of worlds) {
    if (world === "sky") continue;
    const scene = new Scene();
    atmosphere(scene, tours[world][0]);
    expect(scene.children[0].renderOrder).toBe(10);
    expect(scene.fog).toBeTruthy();
  }
});

it("preserves per-pixel fog for large floors without slowing small props", () => {
  const b = new Batch();
  b.add("box", "#eee", v(), v(112, 0.41, 1.854));
  b.add("orb", "#fff", v(), v(1, 1, 1));
  const [floor, prop] = b.build(false).children as InstancedMesh[];
  expect(floor.material).toMatchObject({ defines: { LARGE_SCENERY: 1 } });
  expect(prop.material).not.toBe(floor.material);
});

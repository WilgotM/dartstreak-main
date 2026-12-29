import { isTV } from "@/tv";
import { MeshGouraudMaterial } from "three/addons/materials/MeshGouraudMaterial.js";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  ConeGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Material,
} from "three/webgpu";
import { up, type SkyHole } from "./courses";

export const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const tau = Math.PI * 2;

export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function paint(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d"));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = isTV ? 1 : 4;
  return texture;
}

// These patterns are immutable. Keep one GPU texture per pattern for the
// lifetime of the renderer, including when a course has two decks.
type Pattern =
  | SkyHole["world"]
  | "wood"
  | "arrows"
  | "dimples"
  | "shade"
  | "sea"
  | "turbo"
  | "pips"
  | "grain";

export class GolfTextures {
  private maps = new Map<Pattern, CanvasTexture>();

  paint(key: Pattern, size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const cached = this.maps.get(key);
    if (cached) return cached;
    const texture = paint(size, draw);
    this.maps.set(key, texture);
    return texture;
  }

  dispose() {
    for (const texture of this.maps.values()) texture.dispose();
    this.maps.clear();
  }
}

const shapes = {
  box: () => new BoxGeometry(),
  rock: () => new IcosahedronGeometry(1, 0),
  bush: () => new IcosahedronGeometry(1, isTV ? 0 : 1),
  orb: () => new SphereGeometry(1, isTV ? 7 : 14, isTV ? 5 : 10),
  cylinder: () => new CylinderGeometry(1, 1, 1, isTV ? 10 : 16),
  taper: () => new CylinderGeometry(0.73, 1, 1, isTV ? 8 : 12),
  cone: () => new CylinderGeometry(0.035, 1, 1, isTV ? 8 : 12),
  distantPine: () => new ConeGeometry(1, 1, 6),
  pine: () => new CylinderGeometry(0.08, 1, 1, isTV ? 7 : 9),
  // Small foliage and snow dominate the vertex count on the island and winter lanes.
  petal: () => isTV ? new SphereGeometry(1, 4, 3) : new SphereGeometry(1, 7, 4),
};
type Shape = keyof typeof shapes;
type Instance = { matrix: Matrix4; color: Color };
const identity = new Quaternion();

// Repeated details (flowers, timber, tree crowns, rocks) share a draw call
// per shape, even when individually tilted and painted.
export class Batch {
  private parts = new Map<Shape, Instance[]>();
  add(shape: Shape, colour: string, centre: Vector3, scale: Vector3, q = identity) {
    if (!this.parts.has(shape)) this.parts.set(shape, []);
    this.parts
      .get(shape)
      .push({ matrix: new Matrix4().compose(centre, q, scale), color: new Color(colour) });
  }
  rod(colour: string, a: Vector3, b: Vector3, size: number, round = true) {
    const dir = b.clone().sub(a);
    this.add(
      round ? "cylinder" : "box",
      colour,
      a.clone().lerp(b, 0.5),
      v(size, dir.length(), size),
      new Quaternion().setFromUnitVectors(up, dir.normalize()),
    );
  }
  build(shadow = true) {
    const group = new Group();
    // Evaluate the same scene lights per vertex on TV. Most instances are
    // small, solid-colour props, with no normal maps or specular highlights.
    const material = isTV
      ? new MeshGouraudMaterial({ fog: true })
      : new MeshLambertMaterial();
    for (const [shape, parts] of this.parts) {
      // Three stores small instance batches in a uniform block. WebGL 2
      // guarantees only 16 KiB, i.e. 256 mat4 transforms, on some GPUs.
      const limit = isTV ? 2048 : 256;
      const geometry = shapes[shape]();
      // A room floor can be wider than the whole fog range. Interpolating
      // fog from its corners would wash out the ground under the camera.
      let paint = material;
      if (
        material instanceof MeshGouraudMaterial &&
        parts.some(({ matrix }) => matrix.getMaxScaleOnAxis() > 30)
      ) {
        paint = new MeshGouraudMaterial({ fog: true, defines: { LARGE_SCENERY: 1 } });
      }
      for (let first = 0; first < parts.length; first += limit) {
        const count = Math.min(limit, parts.length - first);
        const mesh = new InstancedMesh(geometry, paint, count);
        for (let i = 0; i < count; i++) {
          const { matrix, color } = parts[first + i];
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, color);
        }
        mesh.castShadow = mesh.receiveShadow = shadow;
        group.add(mesh);
      }
    }
    this.parts.clear();
    return group;
  }
}

// Indexed ribbons share normals along a curved face. Start a new strip
// at a hard edge (plank bevels, trim, turf) to keep the silhouette crisp.
export class Ribbon {
  private points: number[] = [];
  private uv: number[] = [];
  private colours: number[] = [];
  private inks = new Map<string, Color>();
  private triangles: number[] = [];
  private previous: number | null = null;
  private row = 0;
  start() {
    this.previous = null;
  }
  next() {
    this.previous = this.row;
    this.row = this.points.length / 3;
  }
  vertex(p: Vector3, u: number, t: number, color = "#ffffff") {
    const i = this.points.length / 3;
    this.points.push(p.x, p.y, p.z);
    this.uv.push(u, t);
    let c = this.inks.get(color);
    if (!c) {
      c = new Color(color);
      this.inks.set(color, c);
    }
    this.colours.push(c.r, c.g, c.b);
    if (i > this.row && this.previous !== null) {
      const j = this.previous + i - this.row;
      this.triangles.push(j - 1, j, i, j - 1, i, i - 1);
    }
  }
  pair(a: Vector3, b: Vector3, t: number, colorA: string, colorB = colorA) {
    this.vertex(a, 0, t, colorA);
    this.vertex(b, 1, t, colorB);
    this.next();
  }
  mesh(
    material: Material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
  ) {
    const geo = new BufferGeometry();
    geo.setIndex(this.triangles);
    geo.setAttribute("position", new BufferAttribute(new Float32Array(this.points), 3));
    geo.setAttribute("uv", new BufferAttribute(new Float32Array(this.uv), 2));
    geo.setAttribute("color", new BufferAttribute(new Float32Array(this.colours), 3));
    geo.computeVertexNormals();
    const mesh = new Mesh(geo, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

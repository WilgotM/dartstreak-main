import {
  BoxGeometry,
  CanvasTexture,
  PlaneGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Texture,
} from "three/webgpu";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { isTV } from "@/tv";

export const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const tau = Math.PI * 2;
const up = v(0, 1, 0);
const sun = v(-0.67, 0.9, 0.36).normalize();
const cube = new BoxGeometry();
const ball = new SphereGeometry(1, 12, 8);
const round = new RoundedBoxGeometry(1, 1, 1, 1, 0.14);
const detail = new SphereGeometry(1, 20, 14);
const small = new SphereGeometry(1, 7, 5);
const pole = new CylinderGeometry(1, 1, 1, 8);
const rotation = new Quaternion();
const matrix = new Matrix4();
const normalMatrix = new Matrix3();
const point = v(), normal = v(), ink = new Color();
const paints = new Map<string, Color>();

export function lathe(profile: number[][], sides: number) {
  return new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), sides);
}

export const randomSource = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

// Static scenery has one indexed mesh per layer. Bake sky bounce, sunlight
// and atmospheric perspective at build time instead of lighting every pixel.
export class Model {
  private positions: number[] = [];
  private colours: number[] = [];
  private triangles: number[] = [];

  add(
    shape: BufferGeometry, paint: string, centre: Vector3, size: Vector3,
    spin?: Euler | Quaternion, haze = 0,
  ) {
    const start = this.positions.length / 3;
    if (!paints.has(paint)) paints.set(paint, new Color(paint));
    const base = paints.get(paint)!;
    if (!spin) rotation.identity();
    else if (spin instanceof Euler) rotation.setFromEuler(spin);
    else rotation.copy(spin);
    matrix.compose(centre, rotation, size);
    normalMatrix.getNormalMatrix(matrix);
    const pos = shape.getAttribute("position"), norms = shape.getAttribute("normal");
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      normal.fromBufferAttribute(norms, i).applyNormalMatrix(normalMatrix);
      this.positions.push(point.x, point.y, point.z);
      const key = Math.max(0, normal.dot(sun)) ** 0.8;
      const bounce = 0.5 + 0.5 * normal.y;
      ink.setRGB(
        base.r * (0.28 + 0.28 * bounce + key * 0.67) + 0.014,
        base.g * (0.41 + 0.29 * bounce + key * 0.46) + 0.022,
        base.b * (0.64 + 0.28 * bounce + key * 0.24) + 0.05,
      );
      if (haze) ink.lerp(mist, haze);
      if (isTV) ink.convertLinearToSRGB();
      this.colours.push(ink.r, ink.g, ink.b);
    }
    const idx = shape.index;
    for (let i = 0; i < (idx?.count ?? pos.count); i++)
      this.triangles.push(start + (idx ? idx.getX(i) : i));
  }

  box(c: string, p: Vector3, size: Vector3, spin?: Euler, rounded = false) {
    this.add(rounded ? round : cube, c, p, size, spin);
  }

  orb(c: string, p: Vector3, size: Vector3, spin?: Euler, quality = 1) {
    this.add(quality > 1 ? detail : quality ? ball : small, c, p, size, spin);
  }

  rod(c: string, a: Vector3, b: Vector3, radius: number, square = false) {
    const dir = b.clone().sub(a);
    this.add(
      square ? cube : pole, c, a.clone().lerp(b, 0.5),
      v(radius, dir.length(), radius),
      new Quaternion().setFromUnitVectors(up, dir.normalize()),
    );
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(this.colours, 3));
    geometry.setIndex(this.triangles);
    if (!isTV) geometry.computeVertexNormals();
    const material = sceneryMaterial();
    return new Mesh(geometry, material);
  }
}
// On the TV path these static colours and opaque images are already in
// display space. Avoid a linear/sRGB round trip over the entire sheet.
export function sceneryMaterial(map?: Texture) {
  const material = new MeshBasicMaterial(map ? { map } : { vertexColors: true });
  if (isTV) {
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <colorspace_fragment>", "");
    };
  }
  return material;
}

const mist = new Color("#b2dcff");

// A single transparent footprint costs no shadow pass and follows its owner.
export function footprint(width: number, depth: number, opacity: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const shade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  shade.addColorStop(0, "#10264e");
  shade.addColorStop(0.5, "#19366ea6");
  shade.addColorStop(1, "#294d9100");
  g.fillStyle = shade;
  g.fillRect(0, 0, 64, 64);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map, opacity, depthWrite: false, transparent: true }));
}

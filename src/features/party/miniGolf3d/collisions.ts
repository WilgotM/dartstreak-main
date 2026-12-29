import { Triangle, Vector3 } from "three/webgpu";
import { at, radius, railHeight, type Section, type SkyHole } from "./courses";

interface Face {
  triangle: Triangle;
  lo: Vector3;
  hi: Vector3;
  section: Section;
  wall: boolean;
}

// Each triangle belongs to every grid cell a ball can touch it from.
// Including elevation in the key separates the overlapping decks.
const cell = (x: number) => Math.floor(x / 1.25);
const key = (x: number, y: number, z: number) => x + y * 512 + z * 512 * 512;
const cache = new WeakMap<SkyHole, Map<number, Face[]>>();

function buildIndex(hole: SkyHole) {
  const index = new Map<number, Face[]>();
  function triangle(a: Vector3, b: Vector3, c: Vector3, section: Section, wall: boolean) {
    const lo = a
      .clone()
      .min(b)
      .min(c)
      .addScalar(-radius - 0.001);
    const hi = a
      .clone()
      .max(b)
      .max(c)
      .addScalar(radius + 0.001);
    const face = { triangle: new Triangle(a, b, c), section, wall, lo, hi };
    for (let x = cell(lo.x); x <= cell(hi.x); x++)
      for (let y = cell(lo.y); y <= cell(hi.y); y++)
        for (let z = cell(lo.z); z <= cell(hi.z); z++) {
          const id = key(x, y, z);
          if (!index.has(id)) index.set(id, []);
          index.get(id).push(face);
        }
  }
  function quad(
    a: Vector3,
    b: Vector3,
    c: Vector3,
    d: Vector3,
    section: Section,
    wall: boolean,
  ) {
    triangle(a, b, c, section, wall);
    triangle(a, c, d, section, wall);
  }
  function cap(s: Section) {
    quad(
      at(s, -s.width),
      at(s, s.width),
      at(s, s.width, railHeight),
      at(s, -s.width, railHeight),
      s,
      true,
    );
  }
  for (const { sections, startRail, endRail } of hole.strips) {
    if (startRail) cap(sections[0]);
    if (endRail) cap(sections.at(-1));
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1],
        b = sections[i];
      // A banked bend twists across the lane. Split it so the diagonal
      // between the rails cannot form a ridge through the middle.
      const slices = b.surface === "slide" ? 4 : 1;
      for (let j = 0; j < slices; j++) {
        const left = (2 * j) / slices - 1;
        const right = (2 * (j + 1)) / slices - 1;
        quad(
          at(a, left * a.width),
          at(a, right * a.width),
          at(b, right * b.width),
          at(b, left * b.width),
          a,
          false,
        );
      }
      for (const side of [-1, 1]) {
        quad(
          at(a, side * a.width),
          at(b, side * b.width),
          at(b, side * b.width, railHeight),
          at(a, side * a.width, railHeight),
          a,
          true,
        );
      }
    }
  }
  cache.set(hole, index);
  return index;
}

class Contact {
  section: Section | null;
  distanceSq: number;
  normal = new Vector3();
  point = new Vector3();

  reset() {
    this.section = null;
    this.distanceSq = (radius + 0.00001) ** 2;
  }
  resolve(p: Vector3) {
    this.normal.subVectors(p, this.point).normalize();
    p.copy(this.point).addScaledVector(this.normal, radius);
  }
}

export function contacts(hole: SkyHole) {
  const index = cache.get(hole) ?? buildIndex(hole);
  const ground = new Contact(),
    wall = new Contact(),
    closest = new Vector3();
  return {
    ground,
    wall,
    sample(p: Vector3) {
      ground.reset();
      wall.reset();
      const faces = index.get(key(cell(p.x), cell(p.y), cell(p.z)));
      if (!faces) return;
      // Resolve one contact per surface, including at a shared triangle edge.
      for (const face of faces) {
        // Each grid cell overlaps many short track sections. The exact
        // radius-expanded bounds already exist from indexing the triangle.
        const { lo, hi } = face;
        if (
          p.z < lo.z || p.z > hi.z ||
          p.x < lo.x || p.x > hi.x ||
          p.y < lo.y || p.y > hi.y
        ) continue;
        face.triangle.closestPointToPoint(p, closest);
        const d2 = p.distanceToSquared(closest);
        const contact = face.wall ? wall : ground;
        if (d2 < contact.distanceSq) {
          contact.section = face.section;
          contact.distanceSq = d2;
          contact.point.copy(closest);
        }
      }
    },
  };
}

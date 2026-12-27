import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
} from "three";

type XYZ = [number, number, number];

function meshData(size: number, attribute: string) {
  const vertices: number[] = [];
  const values: number[] = [];
  function triangle(a: XYZ, b: XYZ, c: XYZ, data: number[]) {
    vertices.push(...a, ...b, ...c);
    values.push(...data, ...data, ...data);
  }
  return {
    quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, data: number[]) {
      const start = vertices.length / 3;
      triangle(a, b, c, data);
      triangle(a, c, d, data);
      return start;
    },
    finish() {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
      geometry.setAttribute(attribute, new Float32BufferAttribute(values, size));
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

function polar(angle: number, r: number, z: number): XYZ {
  return [r * Math.sin(angle), r * Math.cos(angle), z];
}

// Each scoring bed is a solid slab. Batch every slab into a single draw
// while retaining its sector id for the independent collapse animations.
export function makeBoard() {
  const model = meshData(4, "tile");
  function bed(index: number, inner: number, outer: number, band = 0) {
    const bull = index === 20;
    const steps = bull ? 80 : 10;
    const span = bull ? Math.PI : Math.PI / 20;
    const z = 0.078 + band * 0.003;
    const attr = [index, inner, outer, band];
    const contour = (inset: number, height: number) => {
      const arc = (r: number) => {
        const width = bull ? span : span - (0.0046 + inset) / r;
        return Array.from({ length: steps + 1 }, (_, i) =>
          polar((index * Math.PI) / 10 + ((i * 2) / steps - 1) * width, r, height),
        );
      };
      return { inside: arc(inner ? inner + inset : 0), outside: arc(outer - inset) };
    };
    const top = contour(0.0037, z);
    const lip = contour(0, z - 0.005);
    const base = contour(0, -0.04);
    for (let k = 0; k < steps; k++) {
      model.quad(top.inside[k], top.inside[k + 1], top.outside[k + 1], top.outside[k], attr);
    }
    function join(upper: typeof top, lower: typeof top) {
      const a = [...upper.outside, ...upper.inside.slice().reverse()];
      const b = [...lower.outside, ...lower.inside.slice().reverse()];
      for (let k = 0; k < a.length; k++) {
        const j = (k + 1) % a.length;
        if (bull && (j === 0 || j === steps + 1)) continue;
        model.quad(a[k], a[j], b[j], b[k], attr);
      }
    }
    join(top, lip);
    join(lip, base);
  }
  for (let i = 0; i < 20; i++) {
    bed(i, 0.098, 99.4 / 170 - 0.002);
    bed(i, 99.4 / 170 + 0.002, 107.4 / 170 - 0.002, 1);
    bed(i, 107.4 / 170 + 0.002, 162 / 170 - 0.002);
    bed(i, 162 / 170 + 0.002, 1, 1);
  }
  bed(20, 0.041, 0.09);
  bed(20, 0, 0.033);
  return model.finish();
}

export function makeDart(tint: string) {
  const model = meshData(3, "color");
  const wings: number[] = [];
  const metal = new Color("#b7ad9b").toArray();
  const graphite = new Color("#252331").toArray();
  const flight = new Color(tint).toArray();
  const gold = new Color("#e8a546").toArray();
  function shaft(start: number, end: number, bottom: number, top: number, colour: number[]) {
    for (let k = 0; k < 10; k++) {
      const a = (k * Math.PI) / 5;
      const b = a + Math.PI / 5;
      model.quad(
        polar(a, bottom, start),
        polar(a, top, end),
        polar(b, top, end),
        polar(b, bottom, start),
        colour,
      );
    }
  }
  shaft(0, 0.12, 0.001, 0.008, metal);
  shaft(0.12, 0.16, 0.008, 0.021, gold);
  for (let j = 0; j < 12; j++) {
    shaft(0.16 + j * 0.016, 0.176 + j * 0.016, 0.022, 0.021, j % 2 ? metal : graphite);
  }
  shaft(0.352, 0.39, 0.021, 0.009, gold);
  shaft(0.39, 0.66, 0.01, 0.007, graphite);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const points = [
      [0, 0.508],
      [0.106, 0.618],
      [0.098, 0.65],
      [0.084, 0.672],
      [0.068, 0.717],
      [0, 0.702],
    ];
    for (let j = 1; j < points.length; j++) {
      const [r, z] = points[j - 1];
      const [next, h] = points[j];
      const color = j === 2 ? gold : j === 3 ? graphite : flight;
      const first = model.quad([0, 0, z], polar(a, r, z), polar(a, next, h), [0, 0, h], color);
      if (color === flight) wings.push(first);
    }
  }
  const material = new MeshStandardMaterial({
    roughness: 0.48,
    metalness: 0.32,
    vertexColors: true,
    side: DoubleSide,
  });
  const mesh = new Mesh(model.finish(), material);
  // The three darts share one set of buffers. Only the flight colour
  // changes on player switches, so keep the material and shader compiled.
  function setColor(tint: string) {
    const color = new Color(tint);
    const colors = mesh.geometry.getAttribute("color");
    for (const first of wings) {
      for (let i = first; i < first + 6; i++) colors.setXYZ(i, color.r, color.g, color.b);
    }
    colors.needsUpdate = true;
  }
  return { mesh, setColor };
}

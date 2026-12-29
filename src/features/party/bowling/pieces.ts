import { isTV } from "@/tv";
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  LatheGeometry,
  Mesh,
  MeshPhongMaterial,
  MeshPhongNodeMaterial,
  Quaternion,
  Vector2,
  type Texture,
} from "three/webgpu";
import {
  float,
  mix,
  normalLocal,
  normalView,
  triplanarTexture,
  positionViewDirection,
  reflectVector,
  texture,
  uniform,
  vec3,
  vertexColor,
} from "three/tsl";
import { paint, tau, v } from "../miniGolf3d/art";
import { centre, pinHeight, radius } from "./lane";

export function tenpin() {
  const shape = [
    [0, 0],
    [0.025, 0],
    [0.028, 0.001],
    [0.029, 0.004],
    [0.031, 0.014],
    [0.037, 0.028],
    [0.047, 0.048],
    [0.054, 0.066],
    [0.059, 0.085],
    [0.0605, 0.1],
    [0.0605, 0.113],
    [0.059, 0.13],
    [0.056, 0.145],
    [0.049, 0.166],
    [0.035, 0.2],
    [0.029, 0.219],
    [0.025, 0.235],
    [0.023, 0.252],
    [0.023, 0.27],
    [0.024, 0.289],
    [0.027, 0.306],
    [0.032, 0.324],
    [0.033, 0.334],
    [0.0333, 0.346],
    [0.032, 0.356],
    [0.029, 0.364],
    [0.024, 0.371],
    [0.018, 0.376],
    [0.011, 0.379],
    [0.005, 0.3806],
    [0, pinHeight],
  ];
  const geometry = new LatheGeometry(
    // Keep the base, waist and crown, skipping intermediate samples on smooth arcs.
    (isTV ? shape.filter((_, i) => i % 2 === 0 || i === 1 || i === 3) : shape).map(([r, y]) => new Vector2(r, y - centre)),
    isTV ? 16 : 36,
  );
  const pos = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) uv.setY(i, (pos.getY(i) + centre) / pinHeight);

  const map = paint(512, (ctx) => {
    ctx.fillStyle = "#fffefb";
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "#ed1427";
    ctx.fillRect(0, 127, 512, 21);
    ctx.fillRect(0, 163, 512, 21);
    ctx.fillStyle = "#453837";
    ctx.fillRect(0, 507, 512, 5);
    // A small decal on both sides of the belly.
    for (const x of [0, 256, 512]) {
      ctx.fillStyle = "#134984";
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++)
          ctx.fillRect(x + side * 22, 314 + j * 7, side * (22 - 5 * j), 4);
      }
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const a = (tau * j) / 10,
          r = j % 2 ? 9 : 21;
        ctx.lineTo(x + Math.sin(a) * r, 321 - Math.cos(a) * r * 0.9);
      }
      ctx.closePath();
      ctx.fillStyle = "#e11d34";
      ctx.fill();
    }
  });
  const mat = new MeshPhongMaterial({ map, specular: "#605e5c", shininess: 62 });
  return { geometry, mat };
}

// The sphere is divided by three meridians. Each sector is meshed from the
// bottom of a finger bore out to its two meridians. The rolled edge and the
// inner wall are geometry and stay recessed as the ball rotates.
function shell() {
  const vertices: number[] = [],
    colours: number[] = [],
    normals: number[] = [],
    faces: number[] = [];
  const sides = isTV ? 60 : 96,
    rings = isTV ? 20 : 35;
  const forward = v(0, 0, 1);
  const orientation = new Quaternion()
    .setFromAxisAngle(v(1), -0.64)
    .multiply(new Quaternion().setFromAxisAngle(forward, 0.26));
  for (let finger = 0; finger < 3; finger++) {
    const bearing = tau * (finger / 3 + 1 / 12);
    const r = finger === 2 ? 0.143 : 0.127;
    const tilt = finger === 2 ? 0.325 : 0.245;
    const axis = v(
      Math.cos(bearing) * Math.sin(tilt),
      Math.sin(bearing) * Math.sin(tilt),
      Math.cos(tilt),
    );
    const rim = [
      [0, 0.62, 0.006, 0],
      [r - 0.012, 0.62, 0.006, 0],
      [r - 0.012, 0.75, 0.008, -1.56],
      [r - 0.012, 0.974, 0.019, -1.56],
      [r - 0.009, 0.983, 0.16, -1.23],
      [r - 0.003, 0.992, 0.63, -0.8],
      [r + 0.006, 0.998, 0.94, -0.35],
    ];
    const steps = rings + rim.length + 1;
    const base = vertices.length / 3;
    for (let i = 0; i < sides; i++) {
      const lower = i >= sides / 2;
      const b = bearing + ((lower ? 1 : -1) * tau) / 6;
      // Use denser samples near the pole, where the three holes meet.
      const t = Math.PI * (lower ? 2 - (i * 2) / sides : (i * 2) / sides);
      const a = t - 0.65 * Math.sin(t);
      const edge = v(Math.cos(b) * Math.sin(a), Math.sin(b) * Math.sin(a), Math.cos(a));
      const span = Math.acos(edge.dot(axis));
      const out = edge.clone().addScaledVector(axis, -axis.dot(edge)).normalize();
      for (let j = 0; j < steps; j++) {
        const inner = j < rim.length;
        const alpha = inner ? r : r + 0.018 + ((span - r - 0.018) * (j - rim.length)) / rings;
        const [w, h, c, turn] = inner ? rim[j] : [Math.sin(alpha), Math.cos(alpha), 1, 0];
        const point = axis.clone().multiplyScalar(h).addScaledVector(out, w);
        const dir = axis
          .clone()
          .multiplyScalar(Math.cos(alpha + turn))
          .addScaledVector(out, Math.sin(alpha + turn));
        point.applyQuaternion(orientation).multiplyScalar(radius);
        dir.applyQuaternion(orientation);
        vertices.push(point.x, point.y, point.z);
        normals.push(dir.x, dir.y, dir.z);
        colours.push(c, c, c);
        if (j > 0) {
          const p = base + i * steps + j,
            q = base + ((i + 1) % sides) * steps + j;
          faces.push(p - 1, p, q, q, q - 1, p - 1);
        }
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(normals, 3));

  geo.setAttribute("color", new Float32BufferAttribute(colours, 3));
  geo.setIndex(faces);
  return geo;
}

const glazes = [
  ["#050847", "#005eea", "#49fff2"],
  ["#440929", "#fd3b1a", "#ffbd5b"],
  ["#672209", "#ffa40a", "#fffda4"],
  ["#180664", "#9030fb", "#fca4ff"],
  ["#063441", "#0cbb76", "#cbff17"],
  ["#17167a", "#2093ff", "#a9faff"],
  ["#4c022e", "#f00765", "#ffadd4"],
  ["#71280a", "#ff7010", "#ffe964"],
];

// The native WebGLRenderer cannot compile TSL node materials. Keep the
// same shell, dye map, player palette and reflections in its Phong shader.
function webGLBall(map: Texture) {
  const mat = new MeshPhongMaterial({ shininess: 105, vertexColors: true, specular: new Color(0.19, 0.19, 0.19) });
  const palette = [new Color(), new Color(), new Color()];
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.resin = { value: map };
    shader.uniforms.glaze = { value: palette };
    const varyings = "varying vec3 localPoint, localNormal;\n";
    shader.vertexShader = varyings + shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       localPoint = position * 2.42;
       localNormal = normal;`,
    );
    shader.fragmentShader = varyings + `uniform sampler2D resin;
      uniform vec3 glaze[3];
    ` + shader.fragmentShader.replace("#include <color_fragment>", `
      vec3 weights = pow(abs(normalize(localNormal)), vec3(4.0));
      weights /= dot(weights, vec3(1.0));
      float dye = dot(weights, vec3(texture2D(resin, localPoint.yz).r,
        texture2D(resin, localPoint.xz).r, texture2D(resin, localPoint.xy).r));
      diffuseColor.rgb = mix(mix(glaze[0], glaze[1], smoothstep(0.04, 0.57, dye)),
        glaze[2], smoothstep(0.51, 0.91, dye)) * vColor.rgb;
    `).replace("#include <emissivemap_fragment>", `
      vec3 eye = normalize(vViewPosition);
      vec3 shine = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
      float rim = pow(1.0 - saturate(dot(normal, eye)), 3.2);
      float gleam = pow(saturate(dot(shine, normalize(vec3(-0.38,0.68,0.627)))), 23.0);
      float strip = pow(saturate(dot(shine, normalize(vec3(0.79,0.53,-0.24)))), 34.0);
      totalEmissiveRadiance = vColor.r * (vec3(0.39,0.73,1.0) *
        (rim * 0.48 + smoothstep(0.15,0.83,shine.y) * 0.075) +
        vec3(1.0,0.98,0.85) * (gleam * 0.65 + strip * 0.5));
    `);
  };
  const mesh = new Mesh(shell(), mat);
  mesh.castShadow = true;
  const setPlayer = (i: number) => palette.forEach((c, j) => c.set(glazes[i][j]));
  setPlayer(0);
  return { mesh, setPlayer };
}

export function resinBall(map: Texture) {
  if (isTV) return webGLBall(map);
  const mat = new MeshPhongNodeMaterial({ shininess: 105, vertexColors: true });
  const dark = uniform(new Color()),
    mid = uniform(new Color()),
    light = uniform(new Color());
  const dye = triplanarTexture(
    texture(map, vec3(0).xy),
    null,
    null,
    float(2.42),
    undefined,
    normalLocal.abs().pow(4),
  ).r;
  const marble = mix(
    mix(dark, mid, dye.smoothstep(0.04, 0.57)),
    light,
    dye.smoothstep(0.51, 0.91),
  );
  mat.colorNode = marble;
  // A soft sky reflection, grazing rim and two curved softbox reflections.
  // This uses the same material nodes on the WebGPU and WebGL backends.
  const shine = reflectVector;
  const rim = float(1).sub(normalView.dot(positionViewDirection).saturate()).pow(3.2);
  const top = shine.y.smoothstep(0.15, 0.83);
  const gleam = shine
    .dot(vec3(-0.38, 0.68, 0.627).normalize())
    .saturate()
    .pow(23);
  const strip = shine
    .dot(vec3(0.79, 0.53, -0.24).normalize())
    .saturate()
    .pow(34);
  const emissiveNode = vec3(0.39, 0.73, 1)
    .mul(rim.mul(0.48).add(top.mul(0.075)))
    .add(vec3(1, 0.98, 0.85).mul(gleam.mul(0.65).add(strip.mul(0.5))))
    .mul(vertexColor().r);
  Object.assign(mat, { emissiveNode });
  mat.specularNode = vec3(0.19).mul(vertexColor().r);
  const mesh = new Mesh(shell(), mat);
  mesh.castShadow = true;
  const setPlayer = (i: number) => {
    dark.value.set(glazes[i][0]);
    mid.value.set(glazes[i][1]);
    light.value.set(glazes[i][2]);
  };
  setPlayer(0);
  return { mesh, setPlayer };
}

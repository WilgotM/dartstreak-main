import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Points,
  ShaderMaterial,
} from "three";
import type { Point } from "./game";

// Analytic trajectories keep the embers inexpensive even on high DPI screens.
export function makeEmbers() {
  const pos = [];
  for (let i = 0; i < 130; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.6 + Math.random() * 1.92;
    pos.push(r * Math.cos(a), r * Math.sin(a), Math.random());
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { seconds: { value: 0 }, pixelSize: { value: 1 } },
    vertexShader: `
      uniform float seconds;
      uniform float pixelSize;
      varying float glow;
      void main() {
        float speed = fract(position.z*161.71);
        float age = fract(position.z + seconds*(.11+speed*.28));
        vec2 p = position.xy;
        p.x += age*(sin(position.z*21.+seconds*1.6)*.18 + .19);
        p.y += age*(.37+speed*.44);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,.9,1.);
        gl_PointSize = max(1.5, (2.5+3.8*speed)*pixelSize);
        glow = sin(age*3.14159)*(.53+.33*sin(seconds*6.+position.z*158.));
      }
    `,
    fragmentShader: `
      varying float glow;
      void main() {
        vec2 p = 2.*gl_PointCoord-1.;
        p.x += p.y*.28;
        p.x *= 1.6;
        float g = 1.-smoothstep(.0,1.,length(p));
        gl_FragColor = vec4(1.,.34+.42*g,.12*g,g*glow);
      }
    `,
  });
  return new Points(geo, mat);
}

interface Shard extends Point {
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  born: number;
  spin: number;
  color: Color;
}

export function makeShards() {
  const count = 150;
  const mesh = new InstancedMesh(
    new IcosahedronGeometry(1, 0),
    new MeshStandardMaterial({ roughness: 0.8, flatShading: true }),
    count,
  );
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const fragments: Shard[] = [];
  const dummy = new Object3D();
  const colors = ["#5d3830", "#1e1921", "#8d4a2d", "#ffc12d", "#ff5e07", "#fff3b1"].map(
    (c) => new Color(c),
  );
  function burst(x: number, y: number, when: number, amount: number, lava: boolean) {
    for (let i = 0; i < amount; i++) {
      if (fragments.length >= count) fragments.shift();
      const direction = Math.random() * Math.PI * 2;
      const speed = (0.06 + Math.random() * 0.64) * (lava ? 1 : 0.6);
      const rock = lava && i % 3 === 0;
      fragments.push({
        x,
        y,
        z: 0.077,
        born: when + Math.random() * 0.073,
        vx: speed * Math.cos(direction),
        vy: speed * Math.sin(direction),
        vz: 0.34 + Math.random() * 1.39,
        spin: Math.random() * 21 - 10,
        size: (rock ? 0.017 : 0.006) * (1 + Math.random() * 1.54),
        color: colors[Math.floor(Math.random() * 3) + (rock ? 0 : 3)],
      });
    }
  }
  function update(now: number) {
    if (!fragments.length && !mesh.count) return;
    let live = 0;
    for (let i = fragments.length - 1; i >= 0; i--) {
      const f = fragments[i];
      const t = now - f.born;
      if (t < 0) continue;
      const z = f.z + f.vz * t - 3.1 * t * t;
      if (z < 0) {
        fragments.splice(i, 1);
        continue;
      }
      const s = f.size * Math.min(1, z * 14);
      dummy.position.set(f.x + f.vx * t, f.y + f.vy * t, z);
      dummy.rotation.set(t * 9, f.spin * t, t * 13);
      dummy.scale.set(s * 0.69, s, s * 1.5);
      dummy.updateMatrix();
      mesh.setMatrixAt(live, dummy.matrix);
      mesh.setColorAt(live++, f.color);
    }
    mesh.count = live;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return { mesh, burst, update };
}

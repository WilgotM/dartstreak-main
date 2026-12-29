import { isTV } from "@/tv";
import {
  BackSide,
  BufferAttribute,
  DoubleSide,
  Color,
  Fog,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  type Material,
  type Object3D,
  type Scene,
  type Vector3,
} from "three/webgpu";
import { type SkyHole } from "./courses";
import { Batch, randomSource, Ribbon, tau, v } from "./art";
import { island, pine } from "./islands";

// These distant layers have vertex/instance colours and no textures or
// shadow maps. Complete lighting, display conversion and haze once per
// vertex. A sky pixel then costs just an interpolated colour, even at 1080p.
export function shadeBackdrop(layer: Object3D, order: number) {
  if (!isTV) return;
  layer.renderOrder = order;
  layer.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    const material: Material = mesh.material;
    if (material.transparent || ("map" in material && material.map)) return;
    const coloured = mesh instanceof InstancedMesh && mesh.instanceColor;
    if (!coloured && !(material.vertexColors && mesh.geometry.hasAttribute("color"))) return;
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = /* glsl */ `
        #include <colorspace_pars_fragment>
        #include <fog_pars_fragment>
        varying vec3 skyColour;
      ` + shader.vertexShader
        .replace("#include <fog_pars_vertex>", "")
        .replace("#include <fog_vertex>", /* glsl */ `
          vec3 rgb = vColor;
          #ifdef GOURAUD
            rgb *= (vLightFront + vIndirectFront) * RECIPROCAL_PI;
          #endif
          skyColour = sRGBTransferOETF(vec4(rgb, 1.)).rgb;
          #if defined(USE_FOG) && defined(LARGE_SCENERY)
            vFogDepth = -mvPosition.z;
          #elif defined(USE_FOG)
            float haze = smoothstep(fogNear, fogFar, -mvPosition.z);
            skyColour = mix(skyColour, fogColor, haze);
          #endif
        `);
      shader.fragmentShader = /* glsl */ `
        varying vec3 skyColour;
        #ifdef LARGE_SCENERY
          #include <fog_pars_fragment>
        #endif
        void main() {
          gl_FragColor = vec4(skyColour, 1.);
          #ifdef LARGE_SCENERY
            #include <fog_fragment>
          #endif
        }
      `;
    };
  });
}

export function dome(scene: Scene) {
  const geo = new SphereGeometry(154, isTV ? 24 : 48, isTV ? 32 : 64);
  const pts = geo.getAttribute("position");
  const colours = [];
  const bottom = new Color("#beeaff"),
    top = new Color("#0d76e4"),
    low = new Color("#71dcff"),
    horizon = new Color("#cdf5ff");
  for (let i = 0; i < pts.count; i++) {
    const y = pts.getY(i) / 154;
    const c =
      y > 0
        ? horizon
            .clone()
            .lerp(low, Math.min(1, y * 5))
            .lerp(top, Math.min(1, y * 1.53))
        : horizon.clone().lerp(bottom, Math.min(1, -y * 1.5));
    colours.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new BufferAttribute(new Float32Array(colours), 3));
  const background = new Mesh(
    geo,
    new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false }),
  );
  // Let opaque scenery fill depth before shading the full-screen sky.
  shadeBackdrop(background, 10);
  scene.add(background);
  scene.background = horizon;
  scene.fog = new Fog("#beeaff", 27, 86);
}

function balloon(colour: string, accent: string) {
  const stripes = new Ribbon(),
    b = new Batch();
  const g = new Group();
  const panel = (a: number, t: number) => {
    const r = 0.1 + (0.9 + 0.18 * Math.cos(t)) * Math.sin(t);
    return v(Math.cos(a) * r, 1.38 * Math.cos(t) + 0.21, Math.sin(a) * r);
  };
  for (let i = 0; i < 12; i++) {
    stripes.start();
    for (let j = 0; j <= 22; j++) {
      const t = (Math.PI * j) / 22;
      const paint = j === 14 || j === 16 ? accent : i % 2 ? "#fff3c9" : colour;
      stripes.pair(panel((i * tau) / 12, t), panel(((i + 1) * tau) / 12, t), j, paint);
    }
  }
  b.add("cylinder", accent, v(0, -1.11), v(0.27, 0.19, 0.27));
  b.add("box", "#a65428", v(0, -1.75), v(0.43, 0.34, 0.43));
  b.add("box", "#f0a743", v(0, -1.6), v(0.5, 0.09, 0.5));
  for (const x of [-0.2, 0.2])
    for (const z of [-0.2, 0.2]) b.rod("#93542e", v(x, -1.15, z), v(x, -1.59, z), 0.022);
  const mesh = stripes.mesh();
  mesh.castShadow = mesh.receiveShadow = false;
  g.add(mesh, b.build(false));
  return g;
}

function waterfall(base: Vector3, width: number, height: number, seed: number) {
  const group = new Group(),
    water = new Ribbon(),
    foam = new Batch();
  const rand = randomSource(seed);
  const bands = ["#6be9ff", "#49cbf5", "#5dddff", "#9cf5ff", "#50cef9"];
  for (let i = 0; i < 9; i++) {
    water.start();
    for (let j = 0; j <= 14; j++) {
      const t = j / 14;
      const z = width * Math.sqrt(t) * 0.63;
      const x = width * (i / 9 - 0.5) * (1 + t * 0.24);
      water.pair(
        v(x, -height * t, z),
        v(x + (width * (1 + t * 0.24)) / 9, -height * t, z),
        t,
        j < 2 ? "#b3fbff" : bands[i % bands.length],
      );
    }
  }
  for (let i = 0; i < 16; i++) {
    const r = (0.06 + rand() * 0.18) * width;
    foam.add(
      "orb",
      "#eeffff",
      v(width * (rand() - 0.5), 0, rand() * 0.18),
      v(r, r * 0.7, r),
    );
  }
  group.add(
    foam.build(false),
    water.mesh(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })),
  );
  group.position.copy(base);
  const drops = new Batch();
  for (let j = 0; j < 16; j++) {
    const y = -rand() * height * 0.5;
    drops.add(
      "petal",
      j % 3 ? "#ebfdff" : "#7de9ff",
      v(width * (rand() - 0.5), y, width * 0.61),
      v(0.035, rand() * 0.54 + 0.1, 0.035),
    );
  }
  const lines = drops.build(false);
  group.add(lines);
  return {
    group,
    update: (t: number) => {
      lines.position.y = -((t * 5) % (height / 2));
    },
  };
}

function mountains(origin: Vector3) {
  const ridges = new Ribbon(),
    rand = randomSource(423);
  for (let i = 0; i < 19; i++) {
    const a = (i * tau) / 19;
    const h = 16 + 23 * rand();
    const p = origin.clone().add(v(63 * Math.sin(a), -23 + h, 63 * Math.cos(a)));
    const ring = Array.from({ length: 8 }, (_, j) => {
      const b = (j * tau) / 8;
      const r = 0.34 + rand() * 0.42;
      const dir = v(r * Math.cos(b), -1, r * Math.sin(b)).multiplyScalar(h);
      return [
        p,
        p.clone().addScaledVector(dir, 0.12 + 0.22 * rand()),
        p.clone().addScaledVector(dir, 1.26).setY(-85),
      ];
    });
    for (let k = 0; k < 2; k++) {
      ridges.start();
      for (let j = 0; j <= 8; j++) {
        const points = ring[j % 8];
        ridges.pair(
          points[k],
          points[k + 1],
          0,
          k ? (j % 2 ? "#3195c8" : "#70badd") : "#ffffff",
          k ? "#82d7ee" : "#efffff",
        );
      }
    }
  }
  const mesh = ridges.mesh(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  mesh.receiveShadow = mesh.castShadow = false;
  return mesh;
}

export function sky(scene: Scene, hole: SkyHole) {
  const origin = hole.path[0].clone().lerp(hole.cup, 0.5).setY(0);
  return skyBackdrop(scene, origin, hole.route, hole.name === "spiral");
}

// The island scenery also surrounds the bowling lane. Golf passes its playable
// route so the island placement can leave clearance for each fairway.
export function skyBackdrop(
  scene: Scene,
  origin: Vector3,
  route: SkyHole["route"] = [],
  spiral = false,
) {
  dome(scene);
  const rand = randomSource(612);
  const clouds = new Batch(),
    distant = new Batch(),
    rock = new Ribbon();
  const moving: ((time: number) => void)[] = [];
  // Fill depth with the fairway first. Three sorts Groups before their
  // children, so set the order on the instanced layers as well as the rock.
  const ranges = mountains(origin);
  shadeBackdrop(ranges, 9);
  scene.add(ranges);
  const cloudCount = isTV ? 32 : 70;
  for (let i = 0; i < cloudCount; i++) {
    const a = (i * tau) / cloudCount;
    const r = 32 + rand() * 36;
    const y = i % 3 ? -12 - 5 * rand() : 1 + 16 * rand();
    const p = origin.clone().add(v(r * Math.cos(a), y, r * Math.sin(a)));
    const s = 2.2 + 5.2 * rand();
    clouds.add("orb", "#f6fcff", p, v(1.7 * s, s * 0.31, s));
    for (let k = 0; k < 5; k++) {
      const w = 0.37 + rand() * 0.5;
      clouds.add(
        "orb",
        "#ffffff",
        p.clone().add(v((k - 2) * s * 0.53, s * 0.2, 0)),
        v(w * s, w * w * s, s * 0.71),
      );
    }
  }
  const cloudLayer = clouds.build(false);
  shadeBackdrop(cloudLayer, 8);
  scene.add(cloudLayer);
  moving.push((t) => {
    cloudLayer.position.x = 2.3 * Math.sin(t * 0.056);
  });

  for (let i = 0; i < 22; i++) {
    const a = (i * tau) / 22;
    const r = 24 + rand() * 17;
    const p = origin.clone().add(v(r * Math.sin(a), -7 + rand() * 12, r * Math.cos(a)));
    const size = 1.6 + rand() * 4.65;
    if (
      route.some((s) => Math.hypot(s.centre.x - p.x, s.centre.z - p.z) < size + s.width + 6)
    )
      continue;
    island(distant, rock, p, size, size, size * 1.33, 721 + i);
    for (let j = 0; j < 5; j++) {
      const d = (j * tau) / 5;
      pine(
        distant,
        p.clone().add(v(Math.cos(d) * size * 0.5, -0.07, Math.sin(d) * size * 0.5)),
        size * (0.33 + rand() * 0.58),
        j % 2 === 0,
        isTV,
      );
    }
  }
  // Closer satellites frame the green without crossing the playable decks.
  const satellites = [
    [-10.5, -1.7, -7, 4],
    [spiral ? 22 : 12, -0.65, -12, 4.5],
    [-13.5, 1.6, -23, 4.85],
    [11.8, -3.2, -26.5, 4.2],
    [-3, -2.35, -35.6, 3.8],
  ];
  for (const [i, [x, y, z, r]] of satellites.entries()) {
    if (route.some((s) => Math.hypot(s.centre.x - x, s.centre.z - z) < r + s.width + 4))
      continue;
    const p = v(x, y, z);
    island(distant, rock, p, r, r, 1.44 * r, 292 + i, true);
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7;
      pine(
        distant,
        p.clone().add(v(Math.cos(a) * 0.62 * r, -0.1, Math.sin(a) * 0.57 * r)),
        1.3 + rand() * 3.2,
        j % 3 === 0,
        isTV,
      );
    }
    if (i !== 4) {
      const falls = waterfall(
        p.clone().add(v(-Math.sign(x) * 0.41 * r, -0.09, 0.82 * r)),
        r * 0.45,
        16,
        811 + i,
      );
      falls.group.rotation.y = -Math.sign(x) * 0.6;
      moving.push(falls.update);
      scene.add(falls.group);
    }
  }
  if (spiral) {
    const falls = waterfall(v(4.5, 0, -5.5), 1.9, 15, 567);
    falls.group.rotation.y = -0.8;
    moving.push(falls.update);
    scene.add(falls.group);
  }
  const skin = rock.mesh(new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }));
  skin.castShadow = skin.receiveShadow = false;
  const foliage = distant.build(false);
  shadeBackdrop(foliage, 5);
  if (isTV) skin.renderOrder = 5;
  scene.add(foliage, skin);

  for (const [i, [x, y, z, s, c, accent]] of (
    [
      [-18.8, 7.7, -22, 1.05, "#ff5537", "#ffba32"],
      [23, 8.7, -22, 1.38, "#ffaf26", "#fc4d3e"],
      [5.4, 4.9, -44, 1.05, "#8f53ee", "#ffb642"],
      [-14, 6, 6, 1.42, "#f34b71", "#ffbb34"],
      [17, 8, 3, 1.9, "#f65936", "#ffc457"],
    ] as const
  ).entries()) {
    const g = balloon(c, accent);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    scene.add(g);
    moving.push((t) => {
      g.position.y = y + 0.51 * Math.sin(i * 5 + t * 0.4);
      g.rotation.y = t * 0.06;
    });
  }
  return (time: number) => moving.forEach((update) => update(time));
}

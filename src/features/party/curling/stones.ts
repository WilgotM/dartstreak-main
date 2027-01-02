import {
  CanvasTexture, CatmullRomCurve3, Color, DirectionalLight, HemisphereLight,
  InstancedMesh, MeshBasicMaterial, MeshPhongMaterial, Object3D, PlaneGeometry,
  SphereGeometry, SRGBColorSpace, TubeGeometry, type Scene, type Texture,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lathe, v } from "./art";
import { guide } from "./guide";
import { release, sample, type Stone } from "./physics";
import { colours, type View } from "./view";

const shades = colours.map((s) => new Color(s));
const menuRocks: Stone[] = [
  { player: 0, x: 0.073, z: 0.498, angle: -0.46 },
  { player: 1, x: -0.43, z: 0.024, angle: 0.49 },
];

function contact() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.scale(1, 0.91);
  const grad = g.createRadialGradient(64, 69, 0, 64, 69, 64);
  for (const [stop, opacity] of [[0, 0.93], [0.46, 0.81], [0.58, 0.53], [0.69, 0.21], [1, 0]])
    grad.addColorStop(stop, 'rgba(11,39,86,' + opacity + ')');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 144);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function grip(detail: number) {
  const lid = lathe([
    [0, 0.145], [0.144, 0.146], [0.156, 0.154], [0.159, 0.162],
    [0.153, 0.173], [0.131, 0.18], [0.113, 0.18], [0.107, 0.178],
    [0.098, 0.181], [0.082, 0.184], [0, 0.185],
  ], detail);
  const handle = new TubeGeometry(new CatmullRomCurve3([
    v(-0.101, 0.17), v(-0.095, 0.212), v(-0.073, 0.246),
    v(-0.036, 0.253), v(0.026, 0.252), v(0.105, 0.247),
  ]), detail / 2, 0.022, detail / 3);
  const tip = new SphereGeometry(0.022, detail / 3, 8).translate(0.105, 0.247, 0);
  const mount = new SphereGeometry(1, detail / 2, 8).scale(0.043, 0.038, 0.034).translate(-0.099, 0.183, 0);
  return mergeGeometries([lid, mount, handle, tip]);
}

function rocks(scene: Scene, texture: Texture, count: number, detail: number) {
  const granite = lathe([
    [0, 0.002], [0.129, 0.002], [0.172, 0.009], [0.196, 0.022],
    [0.216, 0.045], [0.224, 0.063], [0.226, 0.082], [0.224, 0.102],
    [0.215, 0.119], [0.2, 0.135], [0.178, 0.149], [0.147, 0.155], [0, 0.157],
  ], detail);
  const body = new InstancedMesh(granite, new MeshPhongMaterial({
    map: texture, color: 0xf6faff, specular: 0x7d9bb5, shininess: 28,
  }), count);
  const lids = new InstancedMesh(grip(detail), new MeshPhongMaterial({
    specular: 0xa2c5e1, shininess: 82,
  }), count);
  const shade = new InstancedMesh(new PlaneGeometry(0.712, 0.712).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: contact(), transparent: true, depthWrite: false }), count);
  const paint = v(), model = new Object3D();
  const meshes = [body, lids, shade];
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  let n = 0;
  return {
    add(s: Stone) {
      if (!Number.isFinite(s.angle)) return;
      model.position.set(s.x, 0, s.z);
      model.rotation.y = s.angle;
      model.updateMatrix();
      body.setMatrixAt(n, model.matrix);
      lids.setMatrixAt(n, model.matrix);
      lids.setColorAt(n, shades[s.player]);
      paint.set(s.x + 0.031, 0.002, s.z - 0.014);
      shade.setMatrixAt(n, model.matrix.makeTranslation(paint.x, paint.y, paint.z));
      n++;
    },
    commit() {
      for (const mesh of meshes) {
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (lids.instanceColor) lids.instanceColor.needsUpdate = true;
      n = 0;
    },
  };
}

export function stones(scene: Scene, texture: Texture) {
  const sun = new DirectionalLight("#fff5d9", 2.19);
  sun.position.set(-4, 6, 3);
  const rim = new DirectionalLight("#bdeeff", 1.56);
  rim.position.set(1, 3, -4);
  scene.add(sun, rim, new HemisphereLight("#fffdf8", "#b8dcff", 1.77));
  const lead = rocks(scene, texture, 2, 48);
  const rest = rocks(scene, texture, 24, 18);
  const aimLine = guide(scene);
  const pos: Stone = { x: 0, z: release, angle: -0.64, player: 0 };
  let previous: View | null = null;
  let previousTime = -1;
  return (view: View, elapsed: number) => {
    const time = view.mode === "play" && view.flight ? Math.min(elapsed, view.flight.duration) : 0;
    if (previous === view && previousTime === time) return pos;
    previous = view;
    previousTime = time;
    aimLine(view);
    if (view.mode === "menu") {
      for (const rock of menuRocks) lead.add(rock);
    } else {
      const { flight, stones, aim } = view;
      if (flight && flight.players.length) {
        for (let i = 0; i < flight.players.length; i++) {
          sample(flight, elapsed, i, pos);
          (i === flight.players.length - 1 ? lead : rest).add(pos);
        }
      } else {
        for (const rock of stones) rest.add(rock);
        pos.x = 0;
        pos.z = release;
        pos.angle = -0.65;
        pos.player = view.player;
        if (aim && !view.overhead) lead.add(pos);
      }
    }
    lead.commit();
    rest.commit();
    return pos;
  };
}

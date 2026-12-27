import {
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  type Texture,
} from "three/webgpu";
import { paint, randomSource, tau, v } from "../miniGolf3d/art";
import {
  centre,
  clamp,
  deck,
  fullRack,
  halfLane,
  lineFor,
  pathX,
  pins,
  radius,
  release,
} from "./lane";
import { deckTime, type Flight } from "./physics";
import { resinBall, tenpin } from "./pieces";
import { smooth, type View } from "./view";

function aimLine(group: Group) {
  const ring = new Mesh(
    new RingGeometry(0.144, 0.165, 48),
    new MeshBasicMaterial({ color: "#fff177", side: DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.003, release);
  const marker = new MeshBasicMaterial();
  const dots = new InstancedMesh(new SphereGeometry(1, 9, 6), marker, 26);
  dots.frustumCulled = false;
  group.add(dots, ring);
  const matrix = new Matrix4();
  return (view: View, time: number) => {
    const line =
      view.mode === "play" && !view.play && view.aim ? lineFor(view.lane, view.aim) : null;
    dots.visible = ring.visible = !!line;
    if (!line) return;
    const hue = line.gutter ? "#ff3e27" : "#fffce0";
    marker.color.set(hue);
    const offset = (time * 2.9) % 1;
    for (let i = 0; i < dots.count; i++) {
      const t = (i + offset) / dots.count;
      const z = release - 0.19 - t * (release - 0.38);
      const r = (0.014 - 0.003 * t) * Math.min(1, (1 - t) * 37);
      matrix.makeScale(r, r, r).setPosition(pathX(line, z), 0.025, z);
      dots.setMatrixAt(i, matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
    ring.scale.setScalar(1 + 0.045 * Math.sin(time * 3.1));
  };
}

function celebration(group: Group) {
  const random = randomSource(33);
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const bits = new InstancedMesh(new PlaneGeometry(), material, 146);
  bits.frustumCulled = false;
  const labels = ["#16eee7", "#ff3846", "#ffdd17", "#fff7d6", "#f376ff", "#5af564"];
  const particles = Array.from({ length: bits.count }, (_, i) => {
    bits.setColorAt(i, new Color(labels[i % labels.length]));
    const s = i % 2 ? 1 : -1;
    return {
      start: random() * 0.23,
      x: s * 0.77,
      dx: -s * (random() * 1.75 - 0.25),
      dy: random() * 2.2 + 1.6,
      dz: random() * 1.33 - 0.58,
      a: random() * tau,
    };
  });
  group.add(bits);
  const tmp = new Object3D();
  return (t: number, spare: boolean) => {
    bits.visible = t > 0 && t < 1.83;
    if (!bits.visible) return;
    bits.count = spare ? 74 : particles.length;
    for (let i = 0; i < bits.count; i++) {
      const p = particles[i],
        a = t - p.start;
      const size = a < 0 ? 0 : clamp((1.6 - a) * 3);
      tmp.position.set(p.x + p.dx * a, 0.31 + a * (p.dy - 3.68 * a), -0.33 + p.dz * a);
      tmp.rotation.set(p.a + a * 9.3, a * 4.18 - p.a, a * 7 + p.a);
      tmp.scale.set(0.026 * size, 0.051 * size, 1);
      tmp.updateMatrix();
      bits.setMatrixAt(i, tmp.matrix);
    }
    bits.instanceMatrix.needsUpdate = true;
  };
}

function contactShadows(parent: Group) {
  const shade = paint(96, (c) => {
    const radial = c.createRadialGradient(48, 48, 1, 48, 48, 48);
    radial.addColorStop(0, "#381317cb");
    radial.addColorStop(0.31, "#35111473");
    radial.addColorStop(0.65, "#35111421");
    radial.addColorStop(1, "#35111400");
    c.fillStyle = radial;
    c.fillRect(0, 0, 96, 96);
  });
  const mat = new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false });
  const shadows = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, 11);
  shadows.renderOrder = 2;
  shadows.frustumCulled = false;
  parent.add(shadows);
  const m = new Matrix4();
  return {
    add(i: number, body: Object3D) {
      const { x, y, z } = body.position;
      const size = i < 10 ? 0.226 : 0.385;
      const width =
        body.visible && Math.abs(x) < halfLane && z > -1 ? size * clamp(1.37 - y * 2.7) : 0;
      shadows.setMatrixAt(i, m.makeScale(width, 1, width).setPosition(x, 0.0015, z));
    },
    finish() {
      shadows.instanceMatrix.needsUpdate = true;
    },
  };
}

const xAxis = v(1),
  other = new Quaternion();
function sample(body: Object3D, flight: Flight, t: number, i: number) {
  const n = clamp(deckTime(t) * 60, 0, flight.frames.length - 1);
  const a = flight.frames[Math.floor(n)][i],
    b = flight.frames[Math.ceil(n)][i];
  if (!a || !b || a.y < -0.15 || a.z < -1.32) {
    body.visible = false;
    return;
  }
  const f = n % 1;
  body.position.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f);
  body.quaternion.set(a.qx, a.qy, a.qz, a.qw).slerp(other.set(b.qx, b.qy, b.qz, b.qw), f);
}

export function createAction(parent: Group, texture: Texture) {
  const pin = tenpin(),
    ball = resinBall(texture);
  const rack = new InstancedMesh(pin.geometry, pin.mat, 10);
  rack.frustumCulled = false;
  rack.castShadow = rack.receiveShadow = true;
  const mirror = new Group();
  const pinReflections = new InstancedMesh(pin.geometry, pin.mat, 10);
  pinReflections.frustumCulled = false;
  const ballReflection = new Mesh(ball.mesh.geometry, ball.mesh.material);
  mirror.scale.y = -1;
  mirror.add(pinReflections, ballReflection);
  parent.add(rack, ball.mesh, mirror);
  const guide = aimLine(parent),
    fire = celebration(parent),
    shade = contactShadows(parent);
  const body = new Object3D();
  const empty = new Matrix4().makeScale(0, 0, 0);
  return (view: View, time: number, ms: number, reduced: boolean) => {
    const menu = view.mode === "menu";
    const flight = menu ? null : view.play?.flight;
    const mask = menu ? fullRack : (flight?.before ?? view.mask);
    const elapsed = flight ? ms - flight.approach : 0;
    const impact = flight?.frames.length && elapsed >= 0;
    const reset = flight ? smooth((ms - flight.duration + 212) / 210) : 0;
    const moving = ball.mesh;
    ball.setPlayer(menu ? 0 : view.player);
    moving.visible = menu || !!view.aim || (!!flight && !flight.line.miss);
    moving.quaternion.identity();
    if (menu) {
      moving.position.set(-0.293, radius, 0.872);
      moving.rotation.y = -0.12 + 0.09 * Math.sin(time * 0.58);
    } else if (!flight) {
      moving.position.set(0, radius, release);
    } else if (impact) {
      sample(moving, flight, elapsed, 10);
      if (reset === 1) moving.visible = false;
    } else if (!flight.line.miss) {
      const f = ms / flight.approach;
      const z = release - (release - deck) * f;
      const x = pathX(flight.line, z);
      const drop = flight.line.gutter ? smooth((Math.abs(x) - 0.475) / 0.163) * 0.11 : 0;
      moving.position.set(x, radius - drop - Math.max(0, -1 - z) ** 2 * 2.3, z);
      moving.quaternion.setFromAxisAngle(xAxis, -(release - z) / radius);
      if (z < -1.32) moving.visible = false;
    }
    ballReflection.visible = moving.visible && moving.position.y > 0.055;
    ballReflection.position.copy(moving.position);
    ballReflection.quaternion.copy(moving.quaternion);
    shade.add(10, moving);

    for (const pin of pins) {
      body.visible = !!(pin.bit & mask);
      body.position.set(pin.x, centre, pin.z);
      body.quaternion.identity();
      body.scale.setScalar(1);
      if (body.visible && impact) {
        sample(body, flight, elapsed, pin.id);
        if (reset > 0) {
          if (pin.bit & flight.after) {
            body.position.lerp(v(pin.x, centre, pin.z), reset);
            body.quaternion.slerp(other.identity(), reset);
          } else {
            body.scale.setScalar(1 - reset);
            body.position.y *= 1 - reset;
          }
        }
      }
      body.updateMatrix();
      shade.add(pin.id, body);
      const matrix = body.visible ? body.matrix : empty;
      rack.setMatrixAt(pin.id, matrix);
      pinReflections.setMatrixAt(pin.id, matrix);
    }
    rack.instanceMatrix.needsUpdate = pinReflections.instanceMatrix.needsUpdate = true;
    shade.finish();
    guide(view, time);
    fire(
      !reduced && flight && !flight.after ? (elapsed - 415) / 1000 : 0,
      !menu && view.play?.roll.mark === "/",
    );
    return moving.position;
  };
}

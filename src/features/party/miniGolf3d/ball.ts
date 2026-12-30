import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Vector3,
  type PerspectiveCamera,
} from "three/webgpu";
import { clamp } from "../miniGolf/courses";
import { closestSection, radius, up, type SkyHole } from "./courses";
import { type GolfTextures, randomSource, tau, v } from "./art";
import type { RoundView, View } from "./camera";
import { guideFlight } from "./flightSolver";

function dimples(textures: GolfTextures) {
  return textures.paint("dimples", 512, (ctx) => {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 17; j++) {
      const row = Math.max(3, Math.round(34 * Math.sin(((j + 0.5) * Math.PI) / 17)));
      for (let i = 0; i < row; i++) {
        const x = ((i + (j % 2 ? 0.5 : 0)) * 512) / row,
          y = ((j + 0.5) * 512) / 17;
        const shade = ctx.createLinearGradient(x, y - 11, x, y + 11);
        shade.addColorStop(0, "#999");
        shade.addColorStop(0.65, "#f5f5f5");
        shade.addColorStop(1, "#fff");
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.ellipse(x, y, 191 / row, 11.6, 0, 0, tau);
        ctx.fill();
      }
    }
  });
}

function guide(group: Group, hole: SkyHole) {
  const beads = new InstancedMesh(
    new SphereGeometry(1, 8, 6),
    new MeshBasicMaterial({ color: "#fffdeb" }),
    72,
  );
  beads.frustumCulled = false;
  const marker = new Mesh(
    new RingGeometry(0.14, 0.2, 32),
    new MeshBasicMaterial({ color: "#ffea66" }),
  );
  group.add(beads, marker);
  let previous: RoundView["aim"] = null,
    origin: Vector3;
  function refresh(view: View) {
    if (view.mode === "menu" || !view.aim || view.play) {
      beads.visible = marker.visible = false;
      previous = null;
      return;
    }
    const { aim, pos } = view;
    if (previous?.angle === aim.angle && previous?.power === aim.power && origin === pos)
      return;
    previous = aim;
    origin = pos;
    const { frames, impacts, lost, sunk } = guideFlight(hole, pos, aim);
    // Show the runout on the green, including rebounds past the cup.
    const putting = hole.route.at(-1).s - closestSection(hole, pos).s < 10;
    const until = putting
      ? Infinity
      : Math.min(impacts[1]?.at ?? Infinity, (impacts[0]?.at ?? Infinity) + 360, 1850);
    const end = Math.min(frames.length - 1, Math.ceil(until * 0.06));
    const a = pos.clone();
    const matrix = new Matrix4();
    beads.count = 0;
    for (let i = 1; i <= end && beads.count < 72; i++) {
      const p = frames[i];
      if (p.distanceToSquared(a) < 0.34 ** 2) continue;
      const scale = 0.048 + beads.count * 0.00055;
      beads.setMatrixAt(
        beads.count++,
        matrix.makeScale(scale, scale, scale).setPosition(p),
      );
      a.copy(p);
    }
    beads.instanceMatrix.needsUpdate = true;
    beads.visible = true;
    marker.visible = end === frames.length - 1 && !sunk && !lost;
    if (marker.visible) {
      const normal = closestSection(hole, frames[end]).normal;
      marker.position.copy(frames[end]).addScaledVector(normal, 0.02 - radius);
      marker.quaternion.setFromUnitVectors(v(0, 0, 1), normal);
    }
  }
  return refresh;
}

function confetti(group: Group, pin: Vector3) {
  const random = randomSource(154);
  const shapes = new InstancedMesh(
    new BoxGeometry(0.082, 0.14, 0.02),
    new MeshBasicMaterial(),
    65,
  );
  shapes.frustumCulled = false;
  const kicks = Array.from({ length: shapes.count }, (_, i) => {
    shapes.setColorAt(
      i,
      new Color(["#fff2ad", "#ff9148", "#fff", "#f9515d", "#26cbff", "#ffdf0c"][i % 6]),
    );
    return v((random() - 0.5) * 5, 2.5 + random() * 5, (random() - 0.5) * 5);
  });
  group.add(shapes);
  const m = new Matrix4(),
    rotation = new Matrix4(),
    point = v();
  return (t: number) => {
    shapes.visible = t > 0 && t < 1;
    if (!shapes.visible) return;
    kicks.forEach((speed, i) => {
      point.copy(pin).addScaledVector(speed, t);
      point.y -= 7 * t * t;
      m.makeRotationX(i + t * 9)
        .multiply(rotation.makeRotationZ(i * t))
        .setPosition(point);
      shapes.setMatrixAt(i, m);
    });
    shapes.instanceMatrix.needsUpdate = true;
  };
}

export function golfBall(hole: SkyHole, group: Group, textures: GolfTextures) {
  const material = new MeshStandardMaterial({ map: dimples(textures), roughness: 0.29 });
  const geo = new SphereGeometry(radius, 36, 24);
  const ball = new Mesh(geo, material);
  const halo = new Mesh(
    new RingGeometry(0.29, 0.35, 44),
    new MeshBasicMaterial({ color: "#fff570" }),
  );
  const shade = textures.paint("shade", 64, (ctx) => {
    const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 32);
    grad.addColorStop(0, "#102510da");
    grad.addColorStop(1, "#10251000");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  });
  const shadow = new Mesh(
    new PlaneGeometry(0.65, 0.65),
    new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
  );
  const tail = new InstancedMesh(
    new SphereGeometry(1, 8, 5),
    new MeshBasicMaterial({
      color: "#fffa9c",
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    }),
    12,
  );
  tail.frustumCulled = false;
  const others = new InstancedMesh(geo, new MeshLambertMaterial(), 7);
  others.frustumCulled = false;
  const hint = new Mesh(
    new RingGeometry(0.203, 0.239, 36),
    new MeshBasicMaterial({
      color: "#ffffe6",
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.86,
    }),
  );
  hint.renderOrder = 12;
  group.add(shadow, ball, halo, hint, tail, others);
  const updateGuide = guide(group, hole);
  const celebrate = confetti(group, hole.cup);
  const pos = ball.position,
    prev = v(),
    delta = v(),
    axis = v(),
    q = new Quaternion();
  const matrix = new Matrix4(),
    zAxis = v(0, 0, 1);
  let play: RoundView["play"] = null,
    began = 0;

  return {
    pos,
    ahead: v(),
    phase: 0,
    align(camera: PerspectiveCamera) {
      hint.quaternion.copy(camera.quaternion);
      hint.scale.setScalar(Math.max(1, camera.position.distanceTo(pos) / 10));
    },
    update(view: View, now: number, reduced: boolean) {
      updateGuide(view);
      if (view.mode === "menu") {
        pos.copy(hole.path[0]);
        material.color.set("#ffffff");
        ball.visible = true;
        shadow.visible =
          halo.visible =
          others.visible =
          hint.visible =
          tail.visible =
            false;
        celebrate(-1);
        return;
      }
      if (play !== view.play) {
        play = view.play;
        began = now;
        prev.copy(play?.flight.frames[0] ?? view.pos);
      }
      const elapsed = (now - began) * view.speed;
      const flight = play?.flight;
      const t = !flight || reduced ? 1 : clamp(elapsed / flight.duration, 0, 1);
      const moving = !!play?.stroke.power && t < 1;
      const frames = flight?.frames;
      const index = frames ? (frames.length - 1) * t : 0;
      const i = Math.floor(index);
      if (moving) pos.lerpVectors(frames[i], frames[i + 1] ?? frames[i], index - i);
      else pos.copy(view.pos);
      this.ahead.copy(moving ? frames[Math.min(i + 13, frames.length - 1)] : pos);
      this.phase = moving ? elapsed / 1000 : 0;
      const section = closestSection(hole, pos);
      const normal = section.normal;
      if (moving) {
        delta.subVectors(pos, prev);
        axis.crossVectors(normal, delta);
        const length = axis.length();
        if (length > 0.0001)
          ball.quaternion.premultiply(
            q.setFromAxisAngle(axis.normalize(), length / radius),
          );
      }
      prev.copy(pos);
      material.color.set(view.colour);
      ball.visible = moving || !view.sunk;
      const zoom = view.mode === "overview" ? 2 : 1;
      ball.scale.setScalar(zoom);
      hint.visible = ball.visible && !view.putt;
      hint.position.copy(pos);
      const height = delta.subVectors(pos, section.centre).dot(normal);
      shadow.visible = ball.visible && height >= radius - 0.04 && height < 1.65;
      shadow.position.copy(pos).addScaledVector(normal, 0.012 - height);
      shadow.quaternion.setFromUnitVectors(zAxis, normal);
      shadow.material.opacity = clamp(1.05 - height * 0.6, 0.12, 0.93);
      halo.visible = !!view.aim && !moving;
      halo.position.copy(pos).addScaledVector(normal, 0.022 - radius);
      halo.quaternion.copy(shadow.quaternion);
      halo.scale.setScalar(zoom);
      tail.visible = moving;
      if (moving) {
        tail.count = Math.min(12, i);
        for (let k = 0; k < tail.count; k++) {
          const s = 0.104 * (1 - k / 12);
          tail.setMatrixAt(k, matrix.makeScale(s, s, s).setPosition(frames[i - k - 1]));
        }
        tail.instanceMatrix.needsUpdate = true;
      }
      others.visible = view.others.length > 0;
      others.count = view.others.length;
      view.others.forEach((other, k) => {
        others.setMatrixAt(
          k,
          matrix.makeTranslation(other.pos.x, other.pos.y, other.pos.z),
        );
        others.setColorAt(k, new Color(other.color));
      });
      if (others.count) {
        others.instanceMatrix.needsUpdate = true;
        others.instanceColor.needsUpdate = true;
      }
      celebrate(
        !reduced && flight?.sunk
          ? (elapsed - flight.duration) / (1000 * view.speed) + 0.16
          : -1,
      );
    },
  };
}

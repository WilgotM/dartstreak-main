import { Vector3 } from "three/webgpu";
import { signatures, worlds, type World } from "../miniGolf/courses";
import {
  CourseBuilder,
  ease,
  endWidth,
  skyIslands,
  type Mover,
  type Pad,
  type SkyHole,
} from "./courses";

const pi = Math.PI;
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const wide = (width: number) => ({ width: () => width });
const green = (length: number, w: number) => ({ width: endWidth(length, w, 4) });
const mover = (
  kind: Mover["kind"],
  x: number,
  y: number,
  z: number,
  radius: number,
  amplitude: number,
  speed: number,
  phase = 0,
): Mover => ({
  kind,
  origin: v(x, y, z),
  radius,
  amplitude,
  speed,
  phase,
});
const pad = (kind: Pad["kind"], x: number, y: number, z: number, radius: number): Pad => ({
  kind,
  origin: v(x, y, z),
  radius,
});
function spinner(
  h: SkyHole,
  x: number,
  y: number,
  z: number,
  length: number,
  count: number,
) {
  for (let i = 0; i < count; i++)
    h.arms.push({ pivot: v(x, y, z), length, side: (i * pi * 2) / count, spinner: true });
}
function finishTable(
  h: SkyHole,
  world: World,
  x: number,
  y: number,
  z: number,
  length: number,
) {
  h.table = signatures[world];
  for (const side of [-1, 1]) h.arms.push({ pivot: v(side * x, y, z), side, length });
}
function candy() {
  // White pistons take turns closing the three lanes of the confectionery press.
  const press = new CourseBuilder()
    .straight(18, wide(4.35))
    .straight(13, { ...green(13, 4.35), height: (d) => -2.6 * ease(d / 6) })
    .finish("press", 3, -0.72, -108);
  for (let row = 0; row < 3; row++)
    for (const lane of [-1, 0, 1]) {
      press.movers.push(
        mover("mallow", lane * 2.85, 0, -6 - row * 4.25, 1.05, 2.4, 3.8, pi * (row + lane)),
      );
    }
  const ribbon = new CourseBuilder()
    .straight(8, wide(2.6))
    .turn(6.7, pi * 0.55, 2.6, 0.38, 2.6)
    .turn(6.7, -pi * 0.55, 2.5, 0.4, 2.6)
    .straight(13, green(13, 2.6))
    .finish("ribbon", 3, 0.85, 54);
  ribbon.movers.push(mover("teacup", 0, 0, -4.5, 0.57, 1.7, 1.8));
  const soda = new CourseBuilder()
    .straight(12, wide(3.35))
    .gap(5.5, 2.1)
    .straight(19, green(19, 4.6))
    .post(1.7, -2.1, -21, 0.8)
    .post(-1.6, -2.1, -23, 0.73)
    .finish("soda", 3, 1.2, -90);
  soda.pads.push(pad("soda", 0, 0, -8.6, 2.5));
  soda.movers.push(mover("teacup", 0, -2.1, -25, 0.69, 2.18, -1.7));
  const tea = new CourseBuilder()
    .straight(21, { width: (d) => 3.2 + 2.55 * ease((d - 3) / 5) })
    .post(0, 0, -11, 1.1)
    .turn(8, -pi * 0.5, 2.2, 0.32, 4.2)
    .straight(11, green(11, 4.2))
    .finish("teacups", 4, -0.9, 126);
  for (let j = 0; j < 4; j++)
    tea.movers.push(mover("teacup", 0, 0, -11, 0.86, 3, 1.48, (j * pi) / 2));
  tea.drive = 0.7;
  const gum = new CourseBuilder()
    .straight(25, {
      width: (d) => 3.3 + 3.1 * ease((d - 3) / 5) - 1.7 * ease((d - 20) / 5),
    })
    .turn(6.5, pi * 0.42, 2, 0.29, 4.7)
    .straight(10, green(10, 4.7))
    .finish("gumdrop", 4, 0, -54);
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++)
      gum.posts.push({
        centre: v(side * (i === 1 ? 4 : 1.75), 0, -7 - 3.7 * i),
        kind: "bumper",
        radius: 0.92,
        height: 0.7,
      });
  gum.movers.push(mover("teacup", 0, 0, -10.65, 0.72, 1.8, 2.4));
  gum.drive = 0.72;
  finishTable(gum, "candy", 5.2, 0, -18, 4);
  return [press, ribbon, soda, tea, gum];
}
function desert() {
  const beetles = new CourseBuilder()
    .straight(20, wide(4.7))
    .turn(6, -pi * 0.35, 1.7, 0.35, 3.9)
    .straight(10, green(10, 3.9))
    .finish("beetles", 3, 1, 72);
  for (let i = 0; i < 3; i++)
    beetles.movers.push(
      mover("scarab", 0, 0, -6 - 4.1 * i, 0.84, 3.58, 1.45 + i * 0.36, pi * i * 0.85),
    );
  beetles.pads.push(pad("sand", -2.3, 0, -8.2, 1.5), pad("sand", 2.3, 0, -12.1, 1.55));
  const dunes = new CourseBuilder()
    .straight(32, {
      width: (d) => 3.8 + 0.65 * Math.sin(d * 0.58),
      height: (d) =>
        1.75 * ease((d - 3) / 5) -
        3.4 * ease((d - 8) / 5) +
        1.55 * ease((d - 14) / 4) -
        3 * ease((d - 18) / 6),
    })
    .finish("dunes", 3, 0.85, -126);
  dunes.movers.push(mover("boulder", 0, -1.65, -11.5, 1.02, 2.6, 2.1));
  dunes.pads.push(pad("sand", 1.3, -3.1, -23.9, 1.55));
  dunes.drive = 0.8;
  const canyon = new CourseBuilder()
    .straight(9, wide(2.95))
    .turn(6.25, pi, 5.6, 0.46, 2.95)
    .straight(12, wide(2.95))
    .turn(5.5, -pi * 0.52, 2.6, 0.34, 2.95)
    .straight(11, green(11, 2.95))
    .finish("canyon", 4, 0, -72);
  canyon.movers.push(
    mover("boulder", 12.5, -5.6, -2, 0.94, 1.9, 2.15),
    mover("boulder", 12.5, -5.6, 2, 0.82, 1.8, 2.4, pi),
  );
  canyon.drive = 0.86;
  const winds = new CourseBuilder()
    .straight(23, { width: (d) => 3 + 2.8 * ease((d - 3) / 4) - 2.5 * ease((d - 18) / 5) })
    .post(-3.9, 0, -14, 0.85)
    .post(4.1, 0, -8, 0.85)
    .straight(11, { ...green(11, 3.3), height: (d) => -2.35 * ease(d / 5) })
    .finish("sirocco", 3, -1, 90);
  winds.pads.push(pad("twister", -1.7, 0, -8, 3.5), pad("twister", 1.85, 0, -15, 3.65));

  const scarab = new CourseBuilder()
    .straight(10, { ...wide(3.6), height: (d) => -2.35 * ease((d - 2) / 8) })
    .straight(17, { width: (d) => 3.6 + 3.3 * Math.sin((pi * d) / 17) })
    .straight(13, green(13, 3.6))
    .finish("pharaoh", 4, 1, -108);
  for (const side of [-1, 1])
    for (const i of [0, 1, 2])
      scarab.posts.push({
        centre: v(side * (1.8 + i * 1.42), -2.35, -10.5 - i * 2.55),
        radius: 0.79,
        kind: "bumper",
        height: 0.7,
      });
  spinner(scarab, 0, -2.35, -14.5, 2.38, 3);
  scarab.drive = 0.69;
  finishTable(scarab, "desert", 5.1, -2.35, -20, 3.85);
  scarab.pads.push(pad("twister", -0.8, -2.35, -25, 2.45));
  return [beetles, dunes, canyon, winds, scarab];
}
function neon() {
  const gates = new CourseBuilder()
    .straight(17, wide(3.9))
    .turn(7.5, pi * 0.35, 1.8, 0.26, 3.9)
    .straight(11, green(11, 3.9))
    .finish("circuit", 3, 0, 108);
  for (let i = 0; i < 3; i++)
    gates.movers.push(
      mover("piston", i % 2 ? -1 : 1, 0, -6 - 3.7 * i, 1.34, 2.5, 4.15, i * pi),
    );
  gates.pads.push(pad("turbo", -1.7, 0, -4, 1.3));
  const orbit = new CourseBuilder()
    .straight(26, { width: (d) => 3.4 + 2.9 * Math.sin((pi * d) / 26) })
    .straight(11, green(11, 3.4))
    .finish("polarity", 3, -1.2, -54);
  orbit.pads.push(pad("magnet", 2.8, 0, -8, 4.6), pad("magnet", -2.45, 0, -17.8, 4.35));
  orbit.movers.push(mover("drone", 0, 0, -12.9, 0.97, 4.8, 1.6));
  const express = new CourseBuilder()
    .straight(11, wide(2.65))
    .turn(7, -pi * 0.5, 2.4, 0.51, 2.65)
    .straight(14, wide(2.65))
    .turn(6.35, pi * 0.5, 3.5, 0.44, 2.65)
    .straight(13, green(13, 2.65))
    .finish("express", 4, 0.3, 54);
  express.pads.push(pad("turbo", 0, 0, -6, 2.4), pad("turbo", -13, -2.4, -16, 2.35));
  const skyline = new CourseBuilder()
    .straight(12, { ...wide(3.25), height: (d) => 0.085 * Math.max(0, d - 9) ** 2 })
    .gap(4, 2.8)
    .straight(19, { width: (d) => 4.8 - 1.1 * ease(d / 9) })
    .finish("skyline", 3, 1, -90);
  skyline.movers.push(mover("drone", 0, -2.035, -20, 0.83, 3, 2.2));
  spinner(skyline, -1.65, -2.035, -23.5, 1.75, 3);
  skyline.drive = 0.85;
  const nova = new CourseBuilder()
    .straight(31, {
      width: (d) => 3.1 + 3.7 * ease((d - 2) / 5) - 3.1 * ease((d - 25) / 6),
    })
    .straight(12, { ...green(12, 3.7), height: (d) => -2.8 * ease(d / 6) })
    .finish("nova", 5, 0, 72);
  for (const side of [-1, 1]) {
    for (const [x, z, radius] of [
      [4.3, -7, 1],
      [1.9, -15.7, 0.81],
      [4.6, -18.7, 0.88],
    ])
      nova.posts.push({ centre: v(side * x, 0, z), radius, kind: "bumper", height: 0.7 });
  }
  nova.movers.push(
    mover("drone", 0, 0, -7, 0.9, 2.4, 2.5),
    mover("drone", 0, 0, -21, 0.9, 3.5, -2.3),
  );
  nova.drive = 0.92;
  finishTable(nova, "neon", 5.25, 0, -11, 4.1);
  finishTable(nova, "neon", 4.9, 0, -24.4, 3.9);
  nova.pads.push(pad("turbo", 0, 0, -17.6, 1.3));
  return [gates, orbit, express, skyline, nova];
}

function setWorld(world: World, holes: SkyHole[]) {
  for (const h of holes) h.world = world;
  return holes;
}
export const tours = {
  sky: skyIslands,
  candy: setWorld("candy", candy()),
  desert: setWorld("desert", desert()),
  neon: setWorld("neon", neon()),
};
export const adventure = worlds.flatMap((world) => tours[world]);

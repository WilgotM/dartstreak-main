import { Vector3 } from "three/webgpu";
import { signatures as classic, type World } from "../miniGolf/courses";
import {
  at,
  CourseBuilder,
  ease,
  endWidth,
  skyIslands,
  type Mover,
  type Pad,
  type Ride,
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

export const signatures = {
  ...classic,
  pirate: "kraken",
  jurassic: "extinction",
  toybox: "arcade",
  carnival: "circus",
} as const;
export type Tour = keyof typeof signatures;
export const worlds = Object.keys(signatures) as Tour[];
function setWorld(world: Tour, holes: SkyHole[]) {
  for (const h of holes) h.world = world;
  return holes;
}
export const tours = {
  sky: skyIslands,
  candy: setWorld("candy", candy()),
  desert: setWorld("desert", desert()),
  neon: setWorld("neon", neon()),
  pirate: setWorld("pirate", pirate()),
  jurassic: setWorld("jurassic", jurassic()),
  toybox: setWorld("toybox", toybox()),
  carnival: setWorld("carnival", carnival()),
};
export const adventure = worlds.flatMap((world) => tours[world]);

function pirate() {
  // The straight causeway under the cannon is playable on either side.
  const cove = new CourseBuilder()
    .straight(13, wide(3.75))
    .straight(9, {
      height: (d) => -2.2 * ease(d / 8),
      width: (d) => 3.75 - 1.6 * Math.sin((pi * d) / 9) ** 2,
    })
    .straight(12, green(12, 3.75))
    .finish("cove", 3, 0.65, -72);
  cove.pads.push(pad("cannon", 0, 0, -6, 1.18));
  cove.movers.push(mover("shot", 0, 0, -9, 0.47, 4.4, 3.3, 1.1));
  const wreck = new CourseBuilder()
    .straight(21, { width: (d) => 3.3 + 1.6 * Math.sin((pi * d) / 21) })
    .turn(6.6, pi * 0.49, 2.4, 0.46, 3.3)
    .straight(11, green(11, 3.3))
    .finish("wreck", 4, -0.65, 108);
  for (let i = 0; i < 3; i++)
    wreck.movers.push(
      mover("barrel", 0, 0, -5 - 4.9 * i, 0.74, 3.18, 1.55 + i * 0.25, 1.1 + pi * i),
    );
  wreck.drive = 0.82;
  const treasure = new CourseBuilder()
    .straight(13, wide(3.8))
    .turn(7, -pi, 3.8, 0.42, 3.8)
    .straight(15, green(15, 3.8))
    .finish("treasure", 4, 0.45, 72);
  treasure.pads.push(pad("chest", -1.7, 0, -7.2, 1.22));
  treasure.movers.push(
    mover("coin", 1.35, 0, -8.6, 0.84, 1.2, 2.2),
    mover("coin", -15, -3.8, -7, 0.87, 1.6, 2.6, pi),
  );
  treasure.drive = 0.85;
  const kraken = new CourseBuilder()
    .straight(12, wide(3.75))
    .gap(4, 1.5)
    .straight(10, { width: (d) => 5 - 1.55 * ease(d / 9) })
    .turn(7.5, -pi * 0.48, 2.1, 0.4, 3.45)
    .straight(11, green(11, 3.45))
    .finish("kraken", 4, 0.8, -126);
  kraken.pads.push(pad("surge", 0, 0, -8, 3.85));
  for (const side of [-1, 1])
    kraken.movers.push(
      mover("tentacle", side * 2.7, -1.5, -19 + side * 2, 0.87, 1.58, 2.45, side * 1.1),
    );
  const jackpot = new CourseBuilder()
    .straight(27, {
      width: (d) => 3.25 + 3.65 * ease((d - 2) / 5) - 2.9 * ease((d - 22) / 5),
    })
    .straight(14, { ...wide(4), height: (d) => -2.9 * ease(d / 6) })
    .finish("jackpot", 4, 0, 54);
  jackpot.table = "kraken";
  for (const side of [-1, 1]) {
    for (const [x, z] of [
      [2.3, -6],
      [4.8, -10],
      [2, -16],
      [4.1, -19.8],
    ])
      jackpot.posts.push({
        centre: v(side * x, 0, z),
        radius: 0.86,
        kind: "bumper",
        height: 0.78,
      });
    jackpot.arms.push({ pivot: v(5.45 * side, 0, -12.7), length: 4.45, side });
    jackpot.pads.push(pad("cannon", 4.45 * side, 0, -16, 1.08));
  }
  jackpot.movers.push(mover("tentacle", 0, 0, -9, 0.83, 2.4, 2.7, 1.2));
  jackpot.drive = 0.86;
  return [cove, wreck, treasure, kraken, jackpot];
}

function ride(
  kind: Ride["kind"],
  radius: number,
  seconds: number,
  exit: Vector3,
  ...path: Vector3[]
): Pad {
  return { kind: "ride", origin: path[0], radius, ride: { kind, path, seconds, exit } };
}
// Locate obstacles in lane coordinates so their motion follows the exit bend.
function crossing(
  h: SkyHole,
  back: number,
  x: number,
  kind: Mover["kind"],
  amplitude: number,
  speed: number,
  phase = 0,
) {
  const lane = h.route.find((s) => s.s >= h.route.at(-1).s - back);
  h.movers.push({
    kind,
    origin: at(lane, x),
    axis: lane.right,
    radius: 0.83,
    amplitude,
    speed,
    phase,
  });
}
function rebound(h: SkyHole, back: number, x: number) {
  const lane = h.route.find((s) => s.s >= h.route.at(-1).s - back);
  h.posts.push({ kind: "bumper", centre: at(lane, x), radius: 0.87, height: 1 });
}

function jurassic() {
  const valley = new CourseBuilder()
    .straight(19, { width: (d) => 3.7 + 1.4 * Math.sin((pi * d) / 19) })
    .turn(7.5, pi * 0.42, 2.4, 0.37, 3.7)
    .straight(12, green(12, 3.7))
    .turn(7, -pi * 0.42, 1.9, 0.38, 4)
    .straight(17, wide(4))
    .finish("valley", 4, -0.48, -72);
  for (const side of [-1, 1])
    for (const j of [0, 1])
      valley.movers.push(
        mover(
          "foot",
          side * 2.35,
          0,
          -6.4 - 5.8 * j,
          0.89,
          2.05,
          2.6,
          pi * (j + (side + 1) / 2),
        ),
      );
  valley.arms.push({ pivot: v(-4.15, 0, -15), side: -1, length: 3.74 });
  valley.drive = 0.86;
  const nest = new CourseBuilder()
    .straight(14, wide(4.1))
    .turn(7, pi, 4, 0.46, 4.1)
    .straight(15, green(15, 4.1))
    .straight(6, wide(4))
    .turn(7, pi / 2, 1.7, 0.32, 4)
    .straight(16, wide(4))
    .finish("eggs", 4, -0.6, 90);
  nest.pads.push(
    ride(
      "shell",
      1.58,
      2.22,
      v(0, 0, 7.2),
      v(0.7, 0.16, -6.8),
      v(2, 1.3, -9),
      v(6, 2.4, -10),
      v(10, 1.1, -9),
      v(13, -1.7, -8),
      v(14, -3.84, -5.7),
    ),
  );
  nest.movers.push(
    mover("egg", 0, 0, -10, 0.9, 2.88, 2.21),
    mover("egg", 14, -4, -9, 1.04, 2.8, 2.75, pi),
  );
  const fallsApproach = new CourseBuilder()
    .straight(10, wide(3.1))
    .turn(6.6, -pi * 0.52, 2.5, 0.38, 3.1)
    .turn(6.6, pi * 0.52, 3.3, 0.44, 3.1)
    .straight(14, green(14, 3.1));
  const landing = fallsApproach.route.at(-49).centre;
  const falls = fallsApproach
    .turn(7, pi / 2, 2, 0.4, 4)
    .straight(19, wide(4))
    .finish("fossils", 4, 0.3, 54);

  falls.pads.push(
    ride(
      "stream",
      1.52,
      2.3,
      v(0, 0, -7.3),
      v(-0.6, 0.16, -5.9),
      v(-2, 0.62, -9),
      v(-6, 0.48, -12),
      v(-10, 0.2, -15),
      v(landing.x, -1, -18),
      landing.clone().add(v(0, 0.16, 0)),
    ),
  );
  falls.drive = 0.87;
  const chase = new CourseBuilder()
    .straight(13, wide(3.75))
    .gap(4.5, 2)
    .straight(22, {
      width: (d) => 4.8 - 0.95 * ease(d / 12),
      height: (d) => -2.2 * ease((d - 10) / 6),
    })
    .turn(8, pi * 0.66, 2.4, 0.48, 3.85)
    .straight(19, green(19, 3.85))
    .finish("rex", 4, 0, -108);
  chase.pads.push(pad("spring", 0, 0, -8, 3.85));
  chase.movers.push(
    mover("stone", -2.1, -2, -20, 1, 1.58, 2.4),
    mover("stone", 2.4, -2, -23, 1.2, 1.75, 2.1, pi),
  );
  const eruption = new CourseBuilder()
    .straight(25, { width: (d) => 3.7 + 3.45 * Math.sin((pi * d) / 25) })
    .turn(7.4, -pi * 0.36, 3.65, 0.42, 3.7)
    .straight(12, green(12, 3.7))
    .turn(7, -pi * 0.54, 2.2, 0.4, 4)
    .straight(16, wide(4))
    .finish("extinction", 5, 0.52, 72);
  eruption.table = "extinction";
  eruption.drive = 0.88;
  for (const side of [-1, 1]) {
    for (const [x, z] of [
      [2.3, -5],
      [4.72, -9],
      [2.5, -14],
      [4.15, -17],
    ])
      eruption.posts.push({
        kind: "bumper",
        centre: v(side * x, 0, z),
        radius: 0.94,
        height: 1.04,
      });
    eruption.arms.push({ side, length: 4.22, pivot: v(5.24 * side, 0, -11.6) });
  }
  eruption.movers.push(mover("egg", 0, 0, -8, 0.85, 2.35, 2.82, 1.64));
  const perch = eruption.route.at(-45).centre;
  eruption.pads.push(
    ride(
      "bird",
      1.36,
      2.26,
      v(-5.3, 0, -2.49),
      v(-3.88, 0.16, -19.5),
      v(-5.2, 3.6, -22),
      v(-8, 5, -25),
      v(-9, 2, -29),
      perch.clone().add(v(0, 0.16, 0)),
    ),
  );
  rebound(valley, 15, -1.7);
  rebound(valley, 11, 1.7);
  crossing(nest, 12, 0, "egg", 2.7, 2.3);
  crossing(nest, 8, 0, "egg", 2.7, 2.3, pi);
  for (const x of [-2.65, 2.65]) rebound(falls, 14, x);
  crossing(falls, 9, 0, "stone", 2.6, 1.6, 1.2);
  crossing(chase, 17, -2.1, "stone", 0.95, 3);
  crossing(chase, 13, 2.1, "stone", 0.95, 3, pi);
  for (const side of [-1, 1]) rebound(eruption, 10, side * 2.35);
  rebound(eruption, 14, -1.85);
  return [valley, nest, falls, chase, eruption];
}

function toybox() {
  const city = new CourseBuilder()
    .straight(13, wide(4.05))
    .turn(7, -pi / 2, 1.8, 0.4, 4.05)
    .straight(7, green(7, 4.05))
    .turn(7, -pi / 2, 1.6, 0.33, 4)
    .straight(23, wide(4))
    .finish("blocktown", 4, 0.55, -90);
  city.movers.push(mover("brick", 1.33, 0, -8, 0.89, 1.62, 2.4, 0.85));
  city.pads.push(
    ride(
      "crane",
      1.61,
      2.42,
      v(-7.3, 0, 0),
      v(-1.06, 0.16, -6),
      v(-1.06, 4.8, -6),
      v(-2.8, 5.5, -11),
      v(-7.42, 5.5, -15.73),
      v(-11.5, 4.8, -18),
      v(-11.5, -1.64, -18),
    ),
  );
  const trainApproach = new CourseBuilder()
    .straight(11, wide(3.55))
    .turn(6.35, pi * 0.61, 2.6, 0.41, 3.55)
    .turn(7.5, -pi * 0.61, 1.5, 0.4, 3.55)
    .straight(14, green(14, 3.55));
  const depot = trainApproach.route.at(-49).centre;
  const train = trainApproach
    .turn(7, -pi / 2, 2, 0.4, 4)
    .straight(19, wide(4))

    .finish("railway", 4, -0.54, 108);

  train.pads.push(
    ride(
      "train",
      1.56,
      3.38,
      v(0, 0, -7.3),
      v(0.26, 0.16, -5.7),
      v(1.3, 1.35, -9.6),
      v(5.5, 2.57, -13.7),
      v(11.45, 3.39, -14.5),
      v(16.6, 2.4, -17.4),
      v(depot.x, 0.86, depot.z + 3.46),
      depot.clone().add(v(0, 0.19, 0)),
    ),
  );
  train.drive = 0.84;
  const turbo = new CourseBuilder()
    .straight(13, {
      width: (d) => 3.16 - 1.41 * ease((d - 5) / 5),
      surface: (d) => (d >= 8.25 && d <= 10.25 ? "boost" : "grass"),
    })
    .loop(3.6, 5.1)
    .straight(8, wide(1.75))
    .turn(7, pi * 0.58, 3.56, 0.54, 1.75)
    .straight(5, { width: endWidth(5, 1.75, 3.2) })
    .turn(6.6, -pi * 0.75, 1.6, 0.42, 3.2)
    .straight(19, green(19, 3.2))
    .finish("turbo", 4, 0.3, 72);
  turbo.movers.push(mover("car", 0, 0, -3.15, 0.62, 2.29, 2.04, 0.45));
  turbo.drive = 0.83;
  const domino = new CourseBuilder()
    .straight(22, { width: (d) => 3.45 + 1.4 * ease(d / 5) })
    .gap(5, 2.3)
    .straight(15, green(15, 4.85))
    .turn(7, pi * 0.68, 1.8, 0.45, 4)
    .straight(17, wide(4))
    .finish("domino", 4, 0, -54);
  domino.pads.push(
    ride(
      "domino",
      2.5,
      1.68,
      v(0, 7.1, -13),
      v(0, 0.16, -5),
      v(0, 0.2, -8),
      v(0, 0.3, -11),
      v(0, 0.38, -14),
      v(0, 0.92, -17.2),
    ),
  );
  domino.pads.push(pad("spring", 0, 0, -18.48, 1.08));
  const arcade = new CourseBuilder()
    .straight(11, {
      height: (d) => -2.55 * ease((d - 2) / 9),
      width: (d) => 3.1 + 3.1 * ease(d / 10),
    })
    .straight(21, {
      width: (d) => 6.2 + 1.4 * Math.sin((pi * d) / 21) - 2.4 * ease((d - 16) / 5),
    })
    .straight(7, green(7, 3.8))
    .turn(7, -pi / 2, 2.2, 0.42, 4)
    .straight(18, wide(4))
    .finish("arcade", 5, 0.33, 126);
  arcade.table = "arcade";
  arcade.drive = 0.84;
  for (const side of [-1, 1]) {
    for (const [x, z] of [
      [2.34, -11],
      [4.67, -15.7],
      [2.12, -21.45],
      [4, -23.9],
    ])
      arcade.posts.push({
        kind: "bumper",
        centre: v(side * x, -2.55, z),
        radius: 0.94,
        height: 0.93,
      });
    arcade.arms.push({ pivot: v(5.5 * side, -2.55, -18), side, length: 4.7 });
  }
  arcade.movers.push(mover("duck", 0, -2.55, -14, 0.84, 3.24, 2.45, 4.4));
  arcade.pads.push(
    ride(
      "magnet",
      1.46,
      2.1,
      v(0, 0, -7.45),
      v(3.35, -2.39, -26.4),
      v(3.35, 1.8, -26.4),
      v(1.6, 3, -30),
      v(-1.7, 1.6, -33),
      v(-1.7, -2.39, -33),
    ),
  );
  crossing(city, 19, -2, "brick", 1.05, 2.2);
  crossing(city, 14, 2, "brick", 1.05, 2.2, pi);
  crossing(train, 15, 0, "car", 2.8, 2.5);
  crossing(train, 11, 0, "car", 2.8, 2.5, pi);
  rebound(turbo, 16, 1.45);
  crossing(turbo, 11, 0, "car", 2.35, 3.1);
  for (let i = 0; i < 3; i++) rebound(domino, 15 - i * 3.4, i % 2 ? 2.4 : -2.4);
  for (const side of [-1, 1]) {
    rebound(arcade, 16, side * 1.95);
    rebound(arcade, 9, side * 2.45);
  }
  crossing(arcade, 12, 0, "duck", 2.75, 2.6);
  return [city, train, turbo, domino, arcade];
}

function carnival() {
  const carousel = new CourseBuilder()
    .straight(23, { width: (d) => 4 + 2.25 * Math.sin((pi * d) / 23) ** 2 })
    .turn(8, pi * 0.55, 2.4, 0.36, 4)
    .straight(11, wide(4))
    .turn(7, -pi * 0.72, 1.8, 0.38, 4)
    .straight(18, wide(4))
    .finish("carousel", 4, 0.6, -72);
  for (let i = 0; i < 4; i++)
    carousel.movers.push(mover("pony", 0, 0, -10, 0.85, 3.8, 1.24, (i * pi) / 2));
  carousel.pads.push(
    ride(
      "swing",
      1.3,
      2.6,
      v(7, 0, 1.1),
      v(0.65, 0.16, -5),
      v(5, 2, -9),
      v(6.5, 4, -14),
      v(2, 5, -19),
      v(-1, 4, -24),
      v(4, 1, -29),
      v(11, -2.24, -28.62),
    ),
  );
  crossing(carousel, 13, 0, "clown", 2.65, 1.75);
  const striker = new CourseBuilder()
    .straight(15, wide(3.9))
    .gap(6, 2.6)
    .straight(15, wide(4.5))
    .turn(8, -pi * 0.84, 3.4, 0.46, 4.5)
    .straight(23, green(23, 4.5))
    .finish("striker", 4, -0.54, 108);
  striker.pads.push(pad("spring", 0, 0, -10, 2.1));
  for (const side of [-1, 1])
    striker.movers.push(
      mover("piston", side * 1.93, -2.6, -26, 1.23, 3.4, 3.1, (side * pi) / 2),
    );
  rebound(striker, 17, 1.74);
  rebound(striker, 12, -1.74);
  const haunt = new CourseBuilder()
    .straight(16, wide(3.65))
    .turn(8, pi, 3.6, 0.45, 3.65)
    .straight(20, wide(3.65))
    .turn(6.6, -pi / 2, 1.65, 0.36, 3.65)
    .straight(17, green(17, 3.65))
    .finish("haunt", 5, 0.33, -108);
  haunt.pads.push(
    ride(
      "ghost",
      1.54,
      3.45,
      v(0, 0, 7.6),
      v(-0.58, 0.16, -6),
      v(-2, 1, -11),
      v(2, 3, -15),
      v(7, 4.2, -12),
      v(10, 3, -8),
      v(15, 0.4, -11),
      v(16, -3.44, -8),
    ),
  );
  haunt.movers.push(
    mover("phantom", 0, 0, -11, 0.92, 2.45, 2.52),
    mover("phantom", 16, -3.6, -2, 0.89, 2.38, 2.15, pi),
  );
  crossing(haunt, 12, 0, "phantom", 2.7, 2.35);
  const coaster = new CourseBuilder()
    .straight(14, {
      width: (d) => 3.7 - 1.95 * ease(d / 10),
      surface: (d) => (d > 8 && d < 11 ? "boost" : "grass"),
    })
    .loop(4, 5.6)
    .straight(12, {
      width: (d) => 1.75 + 1.55 * ease(d / 10),
      height: (d) => -2.8 * ease(d / 12),
    })
    .turn(8, -pi * 0.65, 2.65, 0.52, 3.3)
    .straight(10, wide(3.3))
    .turn(7, pi * 0.39, 1.8, 0.38, 3.3)
    .straight(17, green(17, 3.3))
    .finish("coaster", 4, 0.45, 72);
  coaster.drive = 0.87;
  crossing(coaster, 14, -1.7, "clown", 1.05, 2);
  crossing(coaster, 10, 1.7, "clown", 1.05, 2, pi);
  const circus = new CourseBuilder()
    .straight(29, { width: (d) => 4 + 3.3 * Math.sin((pi * d) / 29) })
    .turn(8, pi * 0.49, 3, 0.44, 4)
    .straight(11, wide(4))
    .turn(7, pi * 0.51, 2, 0.41, 4)
    .straight(19, wide(4))
    .finish("circus", 5, -0.4, 126);
  circus.table = "circus";
  for (const side of [-1, 1]) {
    for (const [x, z] of [
      [2.6, -5],
      [4.45, -9],
      [2.5, -15],
      [4.1, -19],
      [2.15, -23],
    ])
      circus.posts.push({
        kind: "bumper",
        centre: v(side * x, 0, z),
        radius: 0.94,
        height: 0.9,
      });
    circus.arms.push({ pivot: v(5.45 * side, 0, -12), side, length: 4.5 });
    rebound(circus, 16, side * 2.15);
  }
  circus.movers.push(mover("clown", 0, 0, -8, 0.9, 2.75, 2.65, 1.75));
  circus.pads.push(
    ride(
      "cannonball",
      3.1,
      1.95,
      v(7, 0, 0),
      v(0, 0.16, -17.5),
      v(0, 3, -21),
      v(1, 6, -27),
      v(4, 5, -32),
      v(7, 1, -35),
      v(10, -2.84, -35.1),
    ),
  );
  spinner(circus, 17, -3, -35, 1.8, 3);
  crossing(circus, 11, 0, "clown", 2.6, 2.15);
  return [carousel, striker, haunt, coaster, circus];
}

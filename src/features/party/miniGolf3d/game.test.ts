import { describe, expect, it } from "vitest";
import { signatures, worlds, adventure, tours } from "./adventure";
import { playerOf, strokeLimit, playStroke, visitOver, takeout } from "../miniGolf/game";
import { sectorAt, strokeAt } from "../miniGolf/physics";
import { reduceSession, session } from "../miniGolf/session";
import { at, cupRadius, radius, skyIslands } from "./courses";
import { defaultAim, startSkyGolf } from "./game";
import { simulate } from "./physics";
import { puttRadius } from "./aim";

const [mill, leap, loop, spiral, finale] = skyIslands;
function drive(h: typeof mill) {
  return simulate(h, h.path[0], defaultAim(h, h.path[0]));
}
describe("Mini Golf 3D", () => {
  it("uses a different board sector on every tee and keeps the compass fixed on the green", () => {
    const sectors = skyIslands.map((h) => {
      const shot = defaultAim(h, h.path[0]);
      const near = h.cup.clone();
      near.z += 2.7;
      expect(Math.cos(defaultAim(h, near).angle - shot.angle)).toBeCloseTo(1);
      return sectorAt(shot.angle);
    });
    expect(new Set(sectors).size).toBe(5);
    expect(sectors.every((n) => ![1, 5, 20].includes(n))).toBe(true);
  });
  it("keeps both edges descending through every downhill bend", () => {
    for (const hole of adventure) {
      for (let i = 1; i < hole.route.length; i++) {
        const a = hole.route[i - 1],
          b = hole.route[i];
        if (b.surface !== "slide" || b.centre.y >= a.centre.y) continue;
        for (const side of [-1, 1]) {
          const rise = at(b, side * b.width).y - at(a, side * a.width).y;
          expect(rise, hole.name).toBeLessThanOrEqual(1e-6);
        }
      }
    }
  });
  it.each(adventure)("has a playable route from tee to cup on $name", (h) => {
    let p = h.path[0];
    for (let i = 0; i < strokeLimit(h); i++) {
      const aim = defaultAim(h, p);
      const f = simulate(h, p, aim);
      const fast = simulate(h, p, aim, false);
      expect(f.end).toEqual(fast.end);
      expect(f.sunk).toBe(fast.sunk);
      expect(f.lost).toBe(false);
      if (f.sunk) {
        expect(f.frames.at(-1).y).toBeLessThan(h.cup.y - 2 * radius);
        return;
      }
      p = f.end;
    }
    throw new Error("Stroke limit reached");
  });
  it("leaves a slow putt outside the lip and lets an overhit putt skip", () => {
    const p = mill.cup.clone();
    p.z += 1.4;
    const aim = defaultAim(mill, p);
    const board = puttRadius(mill, p);
    const short = simulate(
      mill,
      p,
      strokeAt(aim.angle, (1.4 - cupRadius - 0.02) / board),
    );
    expect(short.sunk).toBe(false);
    expect(short.end.distanceTo(mill.cup)).toBeCloseTo(cupRadius + 0.02, 3);
    expect(short.frames.every((pt) => Math.abs(pt.y - p.y) < 0.001)).toBe(true);
    for (const delta of [-0.36, 0.36]) {
      const miss = simulate(mill, p, strokeAt(aim.angle + delta, aim.power));
      expect(miss.sunk).toBe(false);
      expect(miss.end.x).toBeCloseTo(1.4 * Math.sin(delta), 3);
      expect(miss.end.z).toBeCloseTo(p.z - 1.4 * Math.cos(delta), 3);
    }
    expect(simulate(mill, p, aim).sunk).toBe(true);
    const hard = simulate(mill, p, strokeAt(aim.angle, 1));
    expect(hard.sunk).toBe(false);
    expect(hard.impacts.some((i) => i.kind === "skip")).toBe(true);
  });
  it("can bounce off the trampoline or fall through the open gap", () => {
    expect(drive(leap).impacts.map((i) => i.kind)).toContain("sling");
    const start = leap.path[0];
    const short = simulate(leap, start, strokeAt(defaultAim(leap, start).angle, 0.6));
    expect(short.lost).toBe(true);
    expect(short.end).toEqual(start);
  });
  it("drives up and over the loop and returns to the exit deck", () => {
    const f = drive(loop);
    expect(f.impacts[0].kind).toBe("belt");
    expect(Math.max(...f.frames.map((p) => p.y))).toBeGreaterThan(6.3);
    expect(f.end.z).toBeLessThan(-17);
  });
  it("plays the moving obstacles deterministically, including pinball chains", () => {
    const tee = spiral.path[0];
    const aim = defaultAim(spiral, tee);
    const bankShot = strokeAt(aim.angle - 0.2, aim.power);
    const flight = simulate(spiral, tee, bankShot);
    expect(flight.impacts.map((i) => i.kind)).toContain("spinner");
    expect(simulate(spiral, tee, bankShot).frames).toEqual(flight.frames);
    const f = drive(finale);
    expect(f.impacts.filter((i) => i.kind === "bumper").length).toBeGreaterThan(1);
    expect(f.impacts.map((i) => i.kind)).toContain("sling");
    expect(drive(finale).frames).toEqual(f.frames);
  });
  it("accepts physical board coordinates and restores the original lie on undo", () => {
    const round = startSkyGolf([{ id: "a", name: "A", color: "#fff" }]);
    const { angle, power } = defaultAim(mill, mill.path[0]);
    const state = reduceSession(session(round), {
      type: "receive",
      input: {
        label: "S4",
        isDouble: false,
        segment: 4,
        multiplier: 1,
        score: 4,
        point: {
          x: 100 + 70 * Math.cos(angle),
          y: 100 + 70 * Math.sin(angle),
          distance: power * 170,
        },
      },
    });
    const result = reduceSession(state, { type: "process" });
    expect(result.play.stroke.angle).toBeCloseTo(angle);
    expect(playerOf(result.game).sunk).toBe(true);
    expect(reduceSession(result, { type: "undo" }).game).toBe(round);
  });
});

describe("World Tour", () => {
  it("contains eight distinct five-hole tours with one signature finale each", () => {
    expect(new Set(adventure.map((h) => h.name)).size).toBe(40);
    for (const world of worlds) {
      const courses = tours[world];
      expect(courses).toHaveLength(5);
      expect(courses.every((h) => h.world === world)).toBe(true);
      expect(courses.filter((h) => h.table)).toEqual([courses[4]]);
      expect(courses[4].table).toBe(signatures[world]);
      expect(courses[4].arms.filter((a) => !a.spinner).length).toBeGreaterThanOrEqual(2);
    }
  });
  it.each(worlds)("can trigger a bumper chain and a flipper on %s", (world) => {
    const h = tours[world][4];
    const kinds: string[] = [];
    let p = h.path[0];
    for (let i = 0; i < strokeLimit(h); i++) {
      const f = simulate(h, p, defaultAim(h, p));
      kinds.push(...f.impacts.map((hit) => hit.kind));
      if (f.sunk) break;
      p = f.end;
    }
    expect(kinds).toContain("sling");
    expect(kinds).toContain("bumper");
  });
  it("uses moving solids and directional fields during the shot", () => {
    const hits = (h: typeof mill) => drive(h).impacts.map((hit) => hit.kind);
    expect(hits(tours.candy[0])).toContain("bumper");
    expect(hits(tours.candy[2])).toContain("sling");
    expect(hits(tours.desert[3])).toContain("vortex");
    expect(hits(tours.neon[1])).toContain("vortex");
    expect(hits(tours.neon[2]).filter((kind) => kind === "belt")).toHaveLength(2);
  });
  it("allows four visits on the longer holes, including finales", () => {
    const holes = [mill, ...tours.jurassic, ...tours.toybox, ...tours.carnival, finale];
    let game = startSkyGolf([{ id: "a", name: "A", color: "#fff" }], holes);
    const limits = [9, ...Array(15).fill(12), 9];
    for (const limit of limits) {
      for (let i = 0; i < limit; i++) {
        game = playStroke(game, strokeAt(0, 0));
        if (visitOver(game)) game = takeout(game);
      }
    }
    expect(game.complete).toBe(true);
    expect(playerOf(game).scores).toEqual(limits);
  });
  it("retains both scorecards across all world changes", () => {
    let game = startSkyGolf(
      [
        { id: "a", name: "A", color: "#fff" },
        { id: "b", name: "B", color: "#aaa" },
      ],
      adventure,
    );
    const max = adventure.reduce((sum, h) => sum + strokeLimit(h), 0);
    for (let i = 0; i < max * 2 && !game.complete; i++) {
      const h = game.courses[game.hole];
      game = playStroke(game, defaultAim(h, playerOf(game).pos));
      if (visitOver(game)) game = takeout(game);
    }
    expect(game.complete).toBe(true);
    for (const p of game.players) {
      expect(p.scores).toHaveLength(40);
      expect(p.scores.every((s, i) => s > 0 && s < strokeLimit(adventure[i]))).toBe(true);
    }
  });
});

describe("Mini Golf 3D putting", () => {
  it.each(adventure)("maps the pin to the same point on the board on $name", (hole) => {
    for (const back of [0.7, 1.3, 1.85]) {
      const p = hole.cup.clone().addScaledVector(hole.route.at(-1).forward, -back);
      const aim = defaultAim(hole, p);
      const board = puttRadius(hole, p);
      expect(aim.power * board).toBeCloseTo(back);
      expect(aim.power).toBeLessThan(1);
      expect(simulate(hole, p, aim).sunk).toBe(true);
      expect(simulate(hole, p, aim, false).sunk).toBe(true);
    }
  });

  it("leaves a shot across the Dunes bunker in normal play", () => {
    const dunes = tours.desert[1];
    const p = dunes.cup.clone();
    p.z += 2.9;
    expect(puttRadius(dunes, p)).toBeNull();
    expect(simulate(dunes, p, defaultAim(dunes, p)).impacts[0].kind).toBe("sand");
  });

  it("waits until the ball has cleared the slope at the end of the press", () => {
    const press = tours.candy[0];
    const p = press.cup.clone();
    p.z += 4.3;
    expect(puttRadius(press, p)).toBeNull();
    p.z -= 0.05;
    expect(puttRadius(press, p)).toBeGreaterThan(0);
    expect(simulate(press, p, defaultAim(press, p)).sunk).toBe(true);
  });

  it("skips a glancing putt only when it would run past the far edge", () => {
    const p = mill.cup.clone();
    p.z += 1.4;
    const putt = (offset: number) => {
      const x = offset * cupRadius;
      const z = mill.cup.z - offset * cupRadius - p.z;
      const angle = Math.atan2(z, x) - mill.heading;
      return simulate(mill, p, strokeAt(angle, Math.hypot(x, z) / puttRadius(mill, p)));
    };
    expect(putt(0.7).sunk).toBe(true);
    const past = putt(0.72);
    expect(past.sunk).toBe(false);
    expect(past.impacts.some((hit) => hit.kind === "skip")).toBe(true);
  });

  it("retains small errors in both direction and power on drives", () => {
    const tee = leap.path[0];
    const aim = defaultAim(leap, tee);
    const shot = strokeAt(aim.angle + 2 * Math.PI + 0.16, aim.power - 0.1);
    const step = simulate(leap, tee, shot).frames[1].clone().sub(tee);
    expect(Math.atan2(step.z, step.x)).toBeCloseTo(-Math.PI / 2 + 0.16);
    const straight = simulate(leap, tee, strokeAt(aim.angle, shot.power));
    expect(step.length()).toBeCloseTo(straight.frames[1].distanceTo(tee), 5);
  });
});

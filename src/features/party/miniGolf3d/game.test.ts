import { describe, expect, it } from "vitest";
import { signatures, worlds } from "../miniGolf/courses";
import { adventure, tours } from "./adventure";
import { playerOf, strokeLimit, playStroke, visitOver, takeout } from "../miniGolf/game";
import { sectorAt, strokeAt } from "../miniGolf/physics";
import { reduceSession, session } from "../miniGolf/session";
import { bowlDepth, skyIslands } from "./courses";
import { defaultAim, startSkyGolf } from "./game";
import { simulate } from "./physics";
import { assistedLaunch } from "./aim";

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
  it.each(adventure)("has a playable route from tee to cup on $name", (h) => {
    let p = h.path[0];
    for (let i = 0; i < strokeLimit; i++) {
      const aim = defaultAim(h, p);
      const f = simulate(h, p, aim);
      const fast = simulate(h, p, aim, false);
      expect(f.end).toEqual(fast.end);
      expect(f.sunk).toBe(fast.sunk);
      expect(f.lost).toBe(false);
      if (f.sunk) {
        expect(f.frames.at(-1).y).toBeLessThan(h.cup.y - bowlDepth);
        return;
      }
      p = f.end;
    }
    throw new Error("Stroke limit reached");
  });
  it("collects slow putts that miss the lip and allows hard hits to skip", () => {
    const p = mill.cup.clone();
    p.z += 3;
    const aim = defaultAim(mill, p);
    for (const delta of [-0.31, 0.31]) {
      const f = simulate(mill, p, strokeAt(aim.angle + delta, aim.power - 0.08));
      expect(f.sunk).toBe(true);
      expect(f.frames.some((pt) => pt.y < p.y - 0.25 && pt.z > mill.cup.z + 0.65)).toBe(
        true,
      );
    }
    expect(
      simulate(mill, p, strokeAt(aim.angle, 1)).impacts.some((i) => i.kind === "skip"),
    ).toBe(true);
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
    expect(drive(spiral).impacts.map((i) => i.kind)).toContain("spinner");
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
  it("contains four distinct five-hole tours with one signature finale each", () => {
    expect(new Set(adventure.map((h) => h.name)).size).toBe(20);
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
    for (let i = 0; i < strokeLimit; i++) {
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
  it("retains both scorecards across all world changes", () => {
    let game = startSkyGolf(
      [
        { id: "a", name: "A", color: "#fff" },
        { id: "b", name: "B", color: "#aaa" },
      ],
      adventure,
    );
    for (let i = 0; i < adventure.length * strokeLimit * 2 && !game.complete; i++) {
      const h = game.courses[game.hole];
      game = playStroke(game, defaultAim(h, playerOf(game).pos));
      if (visitOver(game)) game = takeout(game);
    }
    expect(game.complete).toBe(true);
    for (const p of game.players) {
      expect(p.scores).toHaveLength(20);
      expect(p.scores.every((s) => s > 0 && s < strokeLimit)).toBe(true);
    }
  });
});

describe("3D aim assistance", () => {
  it("softens small direction and power errors even across the angle wrap", () => {
    const tee = leap.path[0];
    const aim = defaultAim(leap, tee);
    const hit = strokeAt(aim.angle + Math.PI * 2 + 0.16, aim.power - 0.1);
    const launch = assistedLaunch(leap, tee, hit);
    expect(launch.angle - hit.angle).toBeCloseTo(-0.08);
    expect(launch.power).toBeCloseTo(aim.power - 0.06);
    expect(hit.power).toBeCloseTo(aim.power - 0.1);
  });
  it("preserves deliberate bank shots, misses and maximum drives", () => {
    const tee = leap.path[0];
    const aim = defaultAim(leap, tee);
    for (const hit of [
      aim,
      strokeAt(aim.angle + 0.8, aim.power),
      strokeAt(aim.angle, 0.2),
      { ...aim, power: 0 },
    ]) {
      const launch = assistedLaunch(leap, tee, hit);
      expect(launch.angle).toBe(hit.angle);
      expect(launch.power).toBe(hit.power);
    }
    expect(assistedLaunch(leap, tee, strokeAt(aim.angle, 1)).power).toBe(1);
  });
});

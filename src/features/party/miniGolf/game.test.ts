import { describe, expect, it } from "vitest";
import { DARTBOARD_NUMBERS } from "@/lib/trainingDartbot";
import { buildRound, green, greens } from "./worlds";
import { chooseAim, defaultAim } from "./aim";
import {
  worlds,
  signatures,
  difficulties,
  depth,
  distance,
  fairway,
  finale,
  lengths,
  nearestSegment,
  tables,
  type Course,
} from "./courses";
import {
  correctStroke,
  courseOf,
  playStroke,
  playerOf,
  standings,
  startGolf,
  takeout,
  total,
  visitOver,
} from "./game";
import {
  boardStroke,
  direction,
  miss,
  powerFor,
  puttRadius,
  rangeFor,
  sectorAngle,
  simulate,
  strokeAt,
} from "./physics";
import { needsEntry, reduceSession, session, type Session, type Input } from "./session";

const group = Array.from({ length: 8 }, (_, i) => ({
  id: String(i),
  color: "",
  name: "Golfer " + (i + 1),
}));
const start = (n = 2) => startGolf(group.slice(0, n), { length: 5, difficulty: "easy" });
const ace = strokeAt(Math.PI, 1);

function direct(course: Course) {
  const tee = course.path[0];
  return strokeAt(direction(tee, course.cup), powerFor(distance(tee, course.cup)));
}

describe("dart aim and rolling physics", () => {
  it("maps the 20 printed numbers clockwise and uses bed centres if coordinates are absent", () => {
    for (const [i, n] of DARTBOARD_NUMBERS.entries()) {
      const hit = boardStroke({
        score: n,
        label: "S" + n,
        segment: n,
        multiplier: 1,
        isDouble: false,
      });
      expect(hit.angle).toBeCloseTo(sectorAngle(i));
      expect(strokeAt(hit.angle, hit.power).label).toBe("S" + n);
    }
    expect(sectorAngle(0)).toBeCloseTo(-Math.PI / 2);
    expect(sectorAngle(5)).toBeCloseTo(0);
    expect(sectorAngle(15)).toBeCloseTo(Math.PI);
  });
  it("keeps the continuous angle and radius inside a number and lets doubles drive hardest", () => {
    const base = {
      score: 6,
      label: "S6",
      segment: 6,
      multiplier: 1 as const,
      isDouble: false,
    };
    const a = boardStroke({ ...base, point: { x: 120, y: 99, distance: 41 } });
    const b = boardStroke({ ...base, point: { x: 164, y: 106, distance: 132 } });
    expect(a.angle).toBeLessThan(0);
    expect(b.angle).toBeGreaterThan(0);
    expect(rangeFor(a.power)).toBeLessThan(rangeFor(b.power));
    expect(rangeFor(162 / 170)).toBe(rangeFor(1));
    expect(boardStroke({ ...base, score: 0 })).toEqual(miss);
  });
  it("uses the measured bull offset even when the ball is on the lip", () => {
    const c = fairway(0, "medium");
    const p = { x: c.cup.x + c.cupRadius + 0.2, y: c.cup.y };
    const bull = (mm: number) =>
      boardStroke({
        score: 50,
        label: "BULL",
        segment: 25,
        multiplier: 2,
        isDouble: true,
        point: { x: 100 + (mm * 83) / 170, y: 100, distance: Math.abs(mm) },
      });
    expect(bull(0)).toEqual(strokeAt(0, 0));
    expect(simulate(c, p, bull(0)).end).toEqual(p);
    expect(simulate(c, p, bull(-0.5)).sunk).toBe(true);
    const away = simulate(c, p, bull(0.5));
    expect(away.sunk).toBe(false);
    expect(away.end.x - p.x).toBeCloseTo((0.5 * puttRadius(c, p)) / 170, 2);
    expect(away.end).toEqual(simulate(c, p, strokeAt(0, 0.5 / 170)).end);
  });
  it("lets a fast shot skip the cup but catches the same line at putting speed", () => {
    const c = fairway(0, "medium"),
      start = { x: c.cup.x + 280, y: 0 };
    const fast = simulate(c, start, ace);
    expect(fast.impacts.map((e) => e.kind)).toContain("skip");
    const soft = simulate(c, start, strokeAt(Math.PI, powerFor(280)));
    expect(soft.sunk).toBe(true);
    expect(soft.end).toEqual(c.cup);
    expect(soft.impacts.map((e) => e.kind)).toEqual(["cup"]);
  });
  it.each(difficulties)("uses the actual landing point on %s greens", (difficulty) => {
    const c = fairway(0, difficulty);
    for (const length of [48, 65, 102, 160, 215]) {
      const p = { x: c.cup.x + length, y: 0 };
      const aim = defaultAim(c, p);
      const board = puttRadius(c, p);
      expect(aim.power * board).toBeCloseTo(length);
      expect(aim.power).toBeLessThan(1);
      expect(simulate(c, p, aim).sunk).toBe(true);
      const short = strokeAt(aim.angle, (length - c.cupRadius - 1) / board);
      const flight = simulate(c, p, short);
      expect(flight.sunk).toBe(false);
      expect(flight.end.x).toBeCloseTo(c.cup.x + c.cupRadius + 1, 1);
      expect(simulate(c, p, short, false).end).toEqual(flight.end);
    }
  });

  it("retains the measured position inside the double ring", () => {
    const dart = boardStroke({
      score: 12,
      label: "D6",
      segment: 6,
      multiplier: 2,
      isDouble: true,
      point: { x: 180, y: 100, distance: 164 },
    });
    expect(dart.power).toBeCloseTo(164 / 170);
    expect(rangeFor(dart.power)).toBe(rangeFor(1));
  });

  it("uses the far edge of the painted ellipse for glancing putts", () => {
    const c = fairway(0, "medium");
    const p = { x: c.cup.x + 60, y: c.cup.y };
    const putt = (offset: number) => {
      const x = c.cup.x - offset * c.cupRadius - p.x;
      const y = offset * c.cupRadius * depth;
      const shot = strokeAt(Math.atan2(y, x), Math.hypot(x, y) / puttRadius(c, p));
      return simulate(c, p, shot);
    };
    expect(putt(0.7).sunk).toBe(true);
    const past = putt(0.72);
    expect(past.sunk).toBe(false);
    expect(past.impacts.map((hit) => hit.kind)).toEqual(["skip"]);
  });

  it("only switches to putting when both edges of the opening are clear", () => {
    const c = finale("cyclone", "easy");
    const start = { x: c.cup.x + 197, y: c.cup.y };
    // The line to the pin clears the spinner, but the far side does not.
    expect(puttRadius(c, start)).toBeNull();
    expect(puttRadius(c, { x: c.cup.x + 60, y: c.cup.y })).toBeGreaterThan(0);
    expect(puttRadius(c, c.cup)).toBeNull();
  });

  it.each(tables)("keeps the putting green open on %s", (table) => {
    const c = finale(table, "easy");
    for (const x of [-38, 38]) {
      const start = { x: c.cup.x + x, y: c.cup.y };
      expect(puttRadius(c, start)).toBeGreaterThan(0);
      expect(simulate(c, start, defaultAim(c, start)).sunk).toBe(true);
    }
  });

  it("keeps the flipper behind the Gravity cup in play on a return shot", () => {
    const c = finale("gravity", "easy");
    const start = { x: c.cup.x, y: c.cup.y - 93 };
    expect(puttRadius(c, start)).toBeNull();
    expect(simulate(c, start, defaultAim(c, start)).impacts[0].kind).toBe("sling");
  });

  it("banks off rails and keeps collision results independent of render frames", () => {
    const c = fairway(3, "hard"),
      shot = strokeAt(Math.PI / 2, 1);
    const flight = simulate(c, c.path[0], shot);
    expect(flight.impacts.some((e) => e.kind === "rail")).toBe(true);
    expect(simulate(c, c.path[0], shot, false).end).toEqual(flight.end);
    expect(flight.frames.every((p) => nearestSegment(p, c.path).distance <= c.radius)).toBe(
      true,
    );
  });
});

describe("round design", () => {
  it.each(lengths)("matches the difficulty promise for %i holes", (length) => {
    for (const difficulty of difficulties) {
      const courses = buildRound(length, difficulty);
      expect(courses).toHaveLength(length);
      expect(new Set(courses.map((c) => c.name)).size).toBe(length);
      courses.forEach((course, i) => {
        const world = worlds[Math.floor(i / 5)];
        expect(course.world).toBe(world);
        expect(course.table).toBe(i % 5 === 4 ? signatures[world] : undefined);
      });
      // Preserve the original sky layouts' difficulty curve.
      const greens = Array.from({ length: length - 1 }, (_, i) => fairway(i, difficulty));
      if (difficulty === "easy") {
        expect(
          greens.every(
            (c) =>
              !c.features.length &&
              c.radius > fairway(0, "medium").radius &&
              c.cupRadius > fairway(0, "medium").cupRadius,
          ),
        ).toBe(true);
      } else {
        let aces = 0;
        for (const c of greens) {
          // Every other cup must be physically beyond the range of a drive,
          // even if an impact changes its heading.
          if (simulate(c, c.path[0], direct(c), false).sunk) aces++;
          else
            expect(distance(c.path[0], c.cup) - c.cupRadius).toBeGreaterThan(
              rangeFor(1) + 4,
            );
        }
        expect(aces).toBe(difficulty === "medium" ? Math.floor(length / 2) : 2);
      }
    }
  });
  it.each(worlds)("can reach every cup in %s within the stroke limit", (world) => {
    for (const difficulty of difficulties) {
      for (const [index, name] of greens(world).entries()) {
        const c = green(world, index, difficulty);
        let pos = c.path[0],
          sunk = false;
        for (let i = 0; i < 9 && !sunk; i++) {
          const flight = simulate(c, pos, chooseAim(c, pos), false);
          sunk = flight.sunk;
          pos = flight.end;
        }
        expect(sunk, name + " " + difficulty).toBe(true);
      }
    }
  });
  it.each(tables)(
    "activates every pinball device on %s and needs more than one dart",
    (table) => {
      const c = finale(table, "easy");
      const hits = new Set();
      for (let i = 0; i < 180; i++) {
        const flight = simulate(c, c.path[0], strokeAt((i * Math.PI) / 90, 1));
        expect(flight.sunk).toBe(false);
        expect(flight.duration).toBeLessThan(3000);
        for (const event of flight.impacts) hits.add(event.kind);
      }
      for (const kind of ["belt", "sling", "bumper", "spinner"])
        expect(hits.has(kind)).toBe(true);
      let pos = c.path[0];
      for (let i = 0; i < 5; i++) {
        const flight = simulate(c, pos, chooseAim(c, pos));
        if (flight.sunk) {
          expect(i).toBeGreaterThan(0);
          return;
        }
        pos = flight.end;
      }
      throw new Error("Unreachable cup");
    },
  );
  it("has a playable route through the whole hard course", () => {
    let game = startGolf(group.slice(0, 1), {
      length: 20,
      difficulty: "hard",
    });
    for (let i = 0; i < 150 && !game.complete; i++) {
      game = playStroke(game, chooseAim(courseOf(game), playerOf(game).pos));
      if (visitOver(game)) {
        expect(playerOf(game).scores[game.hole]).toBeLessThan(9);
        game = takeout(game);
      }
    }
    expect(game.complete).toBe(true);
    expect(total(playerOf(game))).toBeGreaterThanOrEqual(38);
  });
});

describe("visits and scoring", () => {
  it("supports solo to eight players and counts a miss without moving", () => {
    expect(() => start(0)).toThrow(RangeError);
    expect(start(8).players).toHaveLength(8);
    const before = start(1);
    const first = playStroke(before, miss);
    expect(total(playerOf(first))).toBe(1);
    expect(playerOf(first).pos).toEqual(playerOf(before).pos);
    expect(takeout(first).current).toBe(0);
  });
  it("allows early removal, skips finishers and caps a hole at nine", () => {
    let g = start();
    g = playStroke(g, ace);
    expect(visitOver(g)).toBe(true);
    expect(playStroke(g, miss)).toBe(g);
    g = takeout(g);
    for (let i = 0; i < 3; i++) {
      expect(g.current).toBe(1);
      g = [miss, miss, miss].reduce((state, shot) => playStroke(state, shot), g);
      expect(playStroke(g, ace)).toBe(g);
      g = takeout(g);
    }
    expect(g.hole).toBe(1);
    expect(g.current).toBe(0);
    expect(g.players.map(total)).toEqual([1, 9]);
    expect(takeout(g)).toBe(g);
  });
  it("replays later strokes on edit, invalidates extras, and restores the last visit after takeout", () => {
    const three = [miss, miss, miss].reduce((g, s) => playStroke(g, s), start());
    const fixed = correctStroke(three, 0, ace);
    expect(fixed.darts).toHaveLength(1);
    expect(total(playerOf(fixed))).toBe(1);
    const after = correctStroke(takeout(three), 1, ace);
    expect(after.current).toBe(1);
    expect(after.players[0].sunk).toBe(true);
    expect(after.players.map(total)).toEqual([2, 0]);
    expect(playStroke(after, miss).previousTurn).toBeNull();
  });
  it("awards joint wins on lowest total and permits a final score correction", () => {
    let g = start(3);
    for (let i = 0; i < 200 && !g.complete; i++) {
      const shot = g.current === 1 ? miss : chooseAim(courseOf(g), playerOf(g).pos);
      g = playStroke(g, shot);
      if (visitOver(g)) g = takeout(g);
    }
    expect(g.complete).toBe(true);
    expect(standings(g).map((e) => [e.player.id, e.rank])).toEqual([
      ["0", 1],
      ["2", 1],
      ["1", 3],
    ]);
    expect(standings(g)[2].strokes).toBe(45);
    expect(correctStroke(g, 0, miss).complete).toBe(true);
  });
});

describe("board input during playback", () => {
  function enqueue(s: Session, ...inputs: Input[]) {
    return inputs.reduce(
      (state, input) => reduceSession(state, { type: "receive", input }),
      s,
    );
  }
  function process(s: Session) {
    for (let i = 0; i < 50; i++) {
      const next = s.play
        ? reduceSession(s, { type: "settle", play: s.play })
        : reduceSession(s, { type: "process" });
      if (next === s) return s;
      s = next;
    }
    throw new Error("queue stuck");
  }
  it("holds the current ball during a rapid batch and ignores extra darts after sinking", () => {
    let s = enqueue(session(start()), ace, miss, "unread", "clear", miss);
    s = reduceSession(s, { type: "process" });
    expect(s.play.flight.sunk).toBe(true);
    expect(reduceSession(s, { type: "process" })).toBe(s);
    s = process(s);
    expect(s.game.current).toBe(1);
    expect(s.game.players.map(total)).toEqual([1, 1]);
  });
  it("resolves missing darts and takeout markers in strict order across players", () => {
    let s = process(
      enqueue(session(start()), miss, "unread", miss, "clear", "unread", ace, "clear"),
    );
    expect(needsEntry(s)).toBe(true);
    s = process(reduceSession(s, { type: "fill", stroke: ace }));
    expect(s.game.current).toBe(1);
    expect(needsEntry(s)).toBe(true);
    s = process(reduceSession(s, { type: "fill", stroke: miss }));
    expect(s.game.hole).toBe(1);
    expect(s.game.players.map(total)).toEqual([2, 2]);
  });
});

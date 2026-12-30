import { describe, expect, it } from "vitest";
import { fairway, finale } from "./courses";
import { buildRound } from "./worlds";
import { camera, terrainBounds } from "./landscape";
import { defaultAim } from "./aim";

describe("Mini Golf camera framing", () => {
  // Field sizes exclude the player column and bottom controls. The hole
  // panel is measured from the top right and includes its outer margins.
  const fields = [
    { w: 1100, h: 742, info: { width: 274, height: 181 } },
    { w: 1066, h: 572, info: { width: 214, height: 143 } },
    { w: 406, h: 268, info: { width: 167, height: 108 } },
  ];
  const courses = [
    ...buildRound(20, "medium"),
    fairway(16, "medium"),
    finale("gravity", "hard"),
    finale("orbit", "medium"),
    finale("voltage", "easy"),
  ];
  it("places the cup at the dart's exact radius and angle on the green", () => {
    const course = fairway(0, "easy");
    const { cup } = course;
    for (const { w, h, info, stacked } of [
      ...fields.map((field) => ({ ...field, stacked: false })),
      { w: 390, h: 580, info: { width: 250, height: 92 }, stacked: true },
      { w: 320, h: 360, info: { width: 215, height: 80 }, stacked: true },
      { w: 280, h: 365, info: { width: 167, height: 87 }, stacked: false },
    ]) {
      for (const [dx, dy] of [
        [54, 0],
        [52, -45],
        [12, 72],
        [186, 36],
      ]) {
        const pos = { x: cup.x + dx, y: cup.y + dy };
        const { dial, x, y, scale, wheel } = camera(course, pos, w, h, stacked, info);
        const aim = defaultAim(course, pos);
        expect(dial).toEqual(pos);
        expect((cup.x - dial.x) * scale).toBeCloseTo(
          wheel * aim.power * Math.cos(aim.angle),
        );
        expect((cup.y - dial.y) * scale).toBeCloseTo(
          wheel * aim.power * Math.sin(aim.angle),
        );
        const cx = x + dial.x * scale,
          cy = y + dial.y * scale;
        const outer = 1.36 * wheel;
        expect(cx - outer).toBeGreaterThan(0);
        expect(cx + outer).toBeLessThan(w);
        expect(cy - outer).toBeGreaterThan(0);
        expect(cy + outer).toBeLessThan(h);
        expect(stacked || cx + outer < w - info.width || cy - outer > info.height).toBe(
          true,
        );
        expect(y + (cup.y - 84) * scale).toBeGreaterThan(0);
      }
    }
  });
  it.each(courses)(
    "keeps the flag and aiming numbers clear of the hole panel on $name",
    (course) => {
      for (const { w, h, info } of fields) {
        for (const pos of course.path) {
          const view = camera(course, pos, w, h, false, info);
          const { scale, x, y } = view;
          const flagX = x + course.cup.x * scale,
            flagY = y + course.cup.y * scale;
          const dialX = x + pos.x * scale,
            dialY = y + pos.y * scale;
          function inView(left: number, top: number, right: number, bottom: number) {
            expect(left).toBeGreaterThanOrEqual(0);
            expect(top).toBeGreaterThanOrEqual(0);
            expect(right).toBeLessThanOrEqual(w);
            expect(bottom).toBeLessThanOrEqual(h);
            expect(right <= w - info.width || top >= info.height).toBe(true);
          }
          inView(
            flagX - 24 * scale,
            flagY - 84 * scale,
            flagX + 51 * scale,
            flagY + 16 * scale,
          );
          const numbers = view.wheel * 1.22;
          inView(dialX - numbers, dialY - numbers, dialX + numbers, dialY + numbers);
        }
      }
    },
  );
  it("shows the desert return leg below the hole panel at tee-off", () => {
    const table = finale("scarab", "easy", "desert");
    for (const { w, h, info } of fields) {
      const view = camera(table, table.path[0], w, h, false, info);
      expect(view.y + terrainBounds(table).top * view.scale).toBeGreaterThanOrEqual(
        info.height,
      );
    }
  });
  it("separates the dial and course in portrait", () => {
    const c = finale("gravity", "easy");
    const { x, y, scale, wheel, dial } = camera(c, c.path[0], 390, 580, true, {
      width: 250,
      height: 92,
    });
    const cx = x + dial.x * scale,
      cy = y + dial.y * scale;
    expect(cx).toBeCloseTo(195);
    expect(cy + wheel * 1.22).toBeLessThan(580);
    expect(cy - wheel * 1.22).toBeGreaterThan(y);
    expect(y + (c.cup.y - 84) * scale).toBeGreaterThan(0);
  });
});

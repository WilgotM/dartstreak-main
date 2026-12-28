import { expect, it } from "vitest";
import { adventure } from "./adventure";
import { roomBounds, wheelX } from "./clearance";

it("keeps the bedroom walls, curtains and furniture outside the toy courses", () => {
  for (const hole of adventure.filter((h) => h.world === "toybox")) {
    const { back, side } = roomBounds(hole);
    for (const { centre, width } of hole.route) {
      expect(centre.z - width - back, hole.name).toBeGreaterThan(8);
      expect(side - Math.abs(centre.x) - width, hole.name).toBeGreaterThan(12);
    }
  }
});

it("reserves the rotating wheels' full sweep on both sides of the course", () => {
  for (const h of adventure) {
    const carnival = h.world === "carnival";
    if (!carnival && h.name !== "turbo" && h.name !== "arcade") continue;
    const z = carnival ? -24 : h.table ? -26 : -9;
    const radius = carnival ? 10.5 : 4.6;
    const preferred = carnival
      ? ["striker", "coaster"].includes(h.name)
        ? 17
        : -18
      : h.table
        ? 12
        : 11;
    const x = wheelX(h, preferred, z, radius);
    for (const { centre, width } of h.route) {
      if (Math.abs(centre.z - z) < width + 5)
        expect(Math.abs(x - centre.x) - width, h.name).toBeGreaterThan(radius + 2);
    }
  }
});

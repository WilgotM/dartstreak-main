import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { adventure, tours, worlds } from "./adventure";
import { courseImage, cover } from "./menu";

it("has a valid cover and both sizes of every hole preview", () => {
  for (const world of worlds) expect(tours[world][cover(world)]).toBeDefined();
  for (const hole of adventure) {
    for (const small of [true, false]) {
      const file = "public" + courseImage(hole.name, small);
      expect(existsSync(file), file).toBe(true);
    }
  }
});

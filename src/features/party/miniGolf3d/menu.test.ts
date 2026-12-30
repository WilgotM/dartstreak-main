import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { adventure, tours, worlds } from "./adventure";
import { courseImage, cover, previewImages } from "./menu";

it("has a valid cover and both sizes of every hole preview", () => {
  for (const world of worlds) expect(tours[world][cover(world)]).toBeDefined();
  for (const hole of adventure) {
    for (const small of [true, false]) {
      const file = "public" + courseImage(hole.name, small);
      expect(existsSync(file), file).toBe(true);
    }
  }
});

it("warms the adjacent covers and holes available from the current menu", () => {
  const { name, adjacent } = previewImages("sky", 2);
  expect(name).toBe("loop");
  expect(adjacent).toEqual(new Set(["mill", "press", "leap", "spiral"]));
  expect(previewImages("sky", 2, "worlds").adjacent).toEqual(new Set(["mill", "press"]));
  expect(previewImages("sky", 2, "holes").adjacent).toEqual(new Set(["leap", "spiral"]));
  expect(previewImages("adventure", 0, "holes").adjacent).toEqual(
    new Set([adventure.at(-1).name, "leap"]),
  );
});

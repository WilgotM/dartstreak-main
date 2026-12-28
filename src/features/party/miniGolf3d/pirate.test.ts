import { expect, it } from "vitest";
import { tours } from "./adventure";
import { defaultAim } from "./aim";
import { simulate } from "./physics";
import { closestSection, moverAt } from "./courses";
import { strokeAt } from "../miniGolf/physics";

const [cove, wreck, treasure, kraken, jackpot] = tours.pirate;
it("lands beyond the causeway or the broken pier with a playable lie", () => {
  for (const [hole, cue] of [
    [cove, "cannon"],
    [kraken, "sling"],
  ] as const) {
    const tee = hole.path[0];
    const result = simulate(hole, tee, defaultAim(hole, tee));
    expect(result.impacts.some((hit) => hit.kind === cue)).toBe(true);
    expect(result.lost).toBe(false);
    expect(closestSection(hole, result.end).s).toBeGreaterThan(15);
    expect(Math.max(...result.frames.map((p) => p.y))).toBeGreaterThan(1.3);
  }
});
it("lets a dart aimed into the chest cut across the entire hairpin", () => {
  const tee = treasure.path[0],
    chest = treasure.pads[0].origin;
  const aim = strokeAt(Math.atan2(chest.z, chest.x) - treasure.heading, 0.68);
  const flight = simulate(treasure, tee, aim);
  expect(flight.impacts.some((hit) => hit.kind === "vortex")).toBe(true);
  expect(flight.lost).toBe(false);
  expect(flight.end.x).toBeLessThan(-10);
  expect(flight.end.distanceTo(treasure.cup)).toBeLessThan(9);
});
it("keeps live and unrecorded shots identical across rolling barrels and both flippers", () => {
  for (const hole of [wreck, jackpot]) {
    const tee = hole.path[0];
    for (const angle of [0, 0.16, -0.25, 0.4, -0.54]) {
      const shot = strokeAt(defaultAim(hole, tee).angle + angle, 0.86);
      const full = simulate(hole, tee, shot),
        fast = simulate(hole, tee, shot, false);
      expect(full.end.equals(fast.end)).toBe(true);
      expect(full.sunk).toBe(fast.sunk);
      expect(full.lost).toBe(fast.lost);
      expect(full.frames.every((p) => Number.isFinite(p.lengthSq()))).toBe(true);
    }
  }
});

it("alternates broadside fire continuously and leaves clearance above the cannonball", () => {
  const shot = cove.movers[0];
  const crossing = (Math.PI - shot.phase) / shot.speed;
  const period = (2 * Math.PI) / shot.speed;
  const sample = (t: number) => moverAt(shot, t, shot.origin.clone());
  expect(sample(crossing).y).toBeCloseTo(shot.radius);
  expect(sample(crossing + period / 2).x).toBeCloseTo(shot.amplitude);
  expect(sample(crossing + period * 1.5).x).toBeCloseTo(-shot.amplitude);
  const end = crossing + period / 2;
  expect(sample(end - 0.001).distanceTo(sample(end + 0.001))).toBeLessThan(0.02);
  const tee = cove.path[0];
  const aim = defaultAim(cove, tee);
  const clear = simulate({ ...cove, movers: [] }, tee, aim);
  expect(simulate(cove, tee, aim).frames).toEqual(clear.frames);
});

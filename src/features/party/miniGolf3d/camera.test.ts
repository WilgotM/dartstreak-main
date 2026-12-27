import { describe, expect, it, vi } from "vitest";
import { adventure, tours } from "./adventure";
import { introTiming, createCamera, type RoundView } from "./camera";
import { at, type SkyHole } from "./courses";

function setup(hole: SkyHole, aspect = 16 / 9) {
  const rig = createCamera();
  const camera = rig.camera;
  camera.aspect = aspect;
  const arrive = vi.fn();
  const view: RoundView = {
    mode: "play",
    transition: "intro",
    arrive,
    hole,
    pos: hole.path[0],
    colour: "#fff",
    sunk: false,
    aim: null,
    play: null,
    speed: 1,
    others: [],
  };
  function update(time: number, reduced = false) {
    rig.update(view, view.pos, view.pos, time, 1 / 60, reduced);
    camera.updateMatrixWorld();
    return camera.position.clone();
  }
  return { view, arrive, camera, update };
}

describe("Mini Golf 3D camera", () => {
  it.each([1.1, 16 / 9, 2.1])(
    "fits both rails and the flag on all 20 introductions at aspect %s",
    (aspect) => {
      for (const h of adventure) {
        const { update, camera } = setup(h, aspect);
        update(0);
        update(introTiming(h).overview);
        const points = h.route.flatMap((s) => [
          at(s, -s.width, 0.44),
          at(s, s.width, 0.44),
        ]);
        points.push(h.cup.clone().setY(h.cup.y + 2.7));
        const extent = Math.max(
          ...points.map((p) => {
            const q = p.project(camera);
            return Math.max(Math.abs(q.x), Math.abs(q.y));
          }),
        );
        expect(extent, h.name).toBeLessThan(0.92);
      }
    },
  );
  it("holds the overview before easing in and releasing the first shot", () => {
    const { update, arrive, view, camera } = setup(tours.desert[0]);
    const { flight, overview, descent, end } = introTiming(view.hole);
    const start = update(0);
    const middle = update(flight / 2);
    const pin = update(flight);
    expect(middle.distanceTo(start)).toBeGreaterThan(8);
    expect(middle.distanceTo(pin)).toBeGreaterThan(8);
    const flag = view.hole.cup.clone().project(camera);
    expect(Math.hypot(flag.x, flag.y)).toBeLessThan(0.12);
    const wide = update(overview);
    expect(wide.y).toBeGreaterThan(pin.y);
    expect(update(descent).distanceTo(wide)).toBeLessThan(0.001);
    const halfway = update((end + descent) / 2);
    expect(arrive).not.toHaveBeenCalled();
    const tee = update(end);
    expect(halfway.y).toBeGreaterThan(tee.y);
    expect(halfway.y).toBeLessThan(wide.y);
    expect(arrive).toHaveBeenCalledOnce();
    view.transition = null;
    expect(update(end + 0.1).distanceTo(tee)).toBeLessThan(0.001);
  });
  it("starts at the previous lie, pulls back, then settles on the new player", () => {
    const { view, update, arrive } = setup(tours.neon[4]);
    view.transition = null;
    view.pos = view.hole.cup.clone();
    view.pos.z += 3;
    const before = update(0);
    view.pos = view.hole.path[0];
    view.transition = "handoff";
    expect(update(1).distanceTo(before)).toBeLessThan(0.001);
    const peak = update(1.8);
    expect(arrive).not.toHaveBeenCalled();
    const end = update(2.7);
    expect(peak.y).toBeGreaterThan(Math.max(before.y, end.y) + 5);
    expect(before.distanceTo(end)).toBeGreaterThan(20);
    expect(arrive).toHaveBeenCalledOnce();
  });
  it("keeps the runout visible from the side rail at Scarab Crossing", () => {
    const { view, update, camera } = setup(tours.desert[0], 1724 / 826);
    const last = view.hole.route.at(-1);
    view.transition = null;
    view.pos = at(last, 3.8, 0.155).addScaledVector(last.forward, -5.2);
    update(0);
    for (const s of view.hole.route.filter((s) => last.s - s.s <= 9)) {
      for (const side of [-1, 1]) {
        const point = at(s, side * s.width, 0.44).project(camera);
        expect(Math.abs(point.y)).toBeLessThan(0.9);
        expect(Math.abs(point.x)).toBeLessThan(0.67);
      }
    }
  });
  it("respects reduced motion even during a camera move", () => {
    const { arrive, update } = setup(tours.sky[0]);
    update(0);
    update(0.2, true);
    expect(arrive).toHaveBeenCalledOnce();
  });
});

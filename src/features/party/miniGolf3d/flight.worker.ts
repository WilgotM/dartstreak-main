import { Vector3 } from "three/webgpu";
import { defaultAim, puttRadius } from "./aim";
import { adventure } from "./adventure";
import { simulate, type SkyFlight } from "./physics";
import type { Stroke } from "../miniGolf/physics";

export type Request =
  | { index: number }
  | { id: number; index: number; start: number[]; stroke: Stroke };
export type Reply = { id: number; flight: SkyFlight; guide?: SkyFlight };

// Courses are immutable. Reuse the worker's own course and collision index
// instead of cloning geometry, functions and scene data on every throw.
self.onmessage = ({ data }: MessageEvent<Request>) => {
  const hole = adventure[data.index];
  if (!("id" in data)) {
    const tee = hole.path[0];
    simulate(hole, tee, defaultAim(hole, tee));
    return;
  }
  const { id, start, stroke } = data;
  const flight = simulate(hole, new Vector3().fromArray(start), stroke);
  const guide =
    flight.sunk || puttRadius(hole, flight.end)
      ? undefined
      : simulate(hole, flight.end, defaultAim(hole, flight.end));
  self.postMessage({ id, flight, guide } satisfies Reply);
};

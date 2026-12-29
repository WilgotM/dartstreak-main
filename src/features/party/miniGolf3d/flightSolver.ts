import { Vector3 } from "three/webgpu";
import { defaultAim } from "./aim";
import { simulate, type SkyFlight } from "./physics";
import type { Stroke } from "../miniGolf/physics";
import { adventure } from "./adventure";
import type { Solver } from "../miniGolf/game";
import type { SkyHole } from "./courses";
import type { Request, Reply } from "./flight.worker";

// Key by the exact lie returned to the reducer. Never reuse a prediction
// after an edit, restart, or change of aim.
const guides = new WeakMap<Vector3, SkyFlight>();

export function guideFlight(hole: SkyHole, start: Vector3, aim: Stroke) {
  const guide = guides.get(start);
  if (guide) {
    guides.delete(start);
    const target = defaultAim(hole, start);
    if (target.angle === aim.angle && target.power === aim.power) return guide;
  }
  return simulate(hole, start, aim);
}

function restore(flight: SkyFlight): SkyFlight {
  return {
    ...flight,
    end: new Vector3().copy(flight.end),
    frames: flight.frames.map((p) => new Vector3().copy(p)),
  };
}

export function flightSolver(): Solver<SkyHole> | null {
  let worker: Worker;
  try {
    worker = new Worker(new URL("./flight.worker.ts", import.meta.url), { type: "module" });
  } catch {
    return null;
  }
  let sequence = 0;
  let disabled = false;
  function dispose() {
    disabled = true;
    worker.terminate();
  }
  worker.onerror = dispose;
  return {
    dispose,
    warm(hole) {
      // Build the collision index during the flyover, before a throw arrives.
      const index = adventure.indexOf(hole);
      if (disabled || index < 0) return;
      try {
        worker.postMessage({ index } satisfies Request);
      } catch {
        dispose();
      }
    },
    solve(hole, start, stroke, complete) {
      const index = adventure.indexOf(hole);
      if (disabled || index < 0) {
        complete();
        return;
      }
      const id = ++sequence;
      let active = true;
      function cancel() {
        active = false;
        clearTimeout(timeout);
        worker.onmessage = worker.onmessageerror = null;
        worker.onerror = dispose;
      }
      function fallback() {
        if (!active) return;
        cancel();
        dispose();
        complete();
      }
      const timeout = window.setTimeout(fallback, 2000);
      worker.onerror = worker.onmessageerror = fallback;
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (!active || data.id !== id) return;
        cancel();
        // Structured cloning strips the Vector3 prototype.
        const flight = restore(data.flight);
        if (data.guide) guides.set(flight.end, restore(data.guide));
        complete(flight);
      };
      try {
        worker.postMessage({ id, index, start: start.toArray(), stroke } satisfies Request);
      } catch {
        fallback();
      }
      return cancel;
    },
  };
}

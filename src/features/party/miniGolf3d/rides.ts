import { CatmullRomCurve3, type Vector3 } from "three/webgpu";
import type { Ride } from "./courses";

const curves = new WeakMap<Ride, CatmullRomCurve3>();
export function ridePoint(ride: Ride, progress: number, out: Vector3) {
  let curve = curves.get(ride);
  if (!curve) {
    curve = new CatmullRomCurve3(ride.path, false, "centripetal");
    curves.set(ride, curve);
  }
  return curve.getPoint(progress, out);
}

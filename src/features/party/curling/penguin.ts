import { Euler, Group } from "three/webgpu";
import { Model, footprint, lathe, v } from "./art";

const coat = "#14233e", white = "#fffafa", orange = "#ff9519", cheek = "#ff9c95";
const cap = lathe([[0, -0.012], [0.281, -0.012], [0.274, 0.044], [0.248, 0.121],
  [0.193, 0.186], [0.106, 0.226], [0, 0.248]], 24);

const brim = lathe([[0, -0.035], [0.288, -0.054], [0.317, -0.045], [0.327, -0.024],
  [0.327, 0.021], [0.316, 0.045], [0.293, 0.051], [0, 0.051]], 32);

// A little rink keeper. The hat, head and flippers pivot independently of the feet.
export function penguin(colour: string, hero = false) {
  const root = new Group();
  const body = new Model(), face = new Model(), arm = new Model();
  const q = hero ? 2 : 1;
  const eyes = new Model();
  for (const s of [-1, 1])
    body.orb(orange, v(s * 0.137, 0.056, 0.094), v(0.13, 0.065, 0.19), new Euler(0, s * 0.26, 0), q);
  body.orb(coat, v(0, 0.34), v(0.309, 0.346, 0.255), undefined, q);
  body.orb(white, v(0, 0.33, 0.123), v(0.242, 0.298, 0.152), undefined, q);
  // Knotted striped scarf.
  body.box(colour, v(-0.141, 0.393, 0.234), v(0.115, 0.221, 0.065), new Euler(-0.05, 0.1, -0.25), true);
  body.box(white, v(-0.156, 0.335, 0.24), v(0.118, 0.031, 0.066), new Euler(-0.05, 0.1, -0.25));
  body.orb(colour, v(0, 0.518, 0.015), v(0.324, 0.111, 0.299), new Euler(0, 0, 0.07), q);
  face.orb(coat, v(0, 0.17), v(0.316, 0.299, 0.273), undefined, q);
  for (const s of [-1, 1]) {
    face.orb(white, v(s * 0.101, 0.147, 0.173), v(0.152, 0.169, 0.102), undefined, q);
    eyes.orb("#100e20", v(s * 0.104, 0, 0.271), v(0.032, 0.044, 0.019));
    eyes.orb("#ffffff", v(s * 0.104 - 0.006, 0.015, 0.285), v(0.011, 0.013, 0.005), undefined, 0);
    face.orb(cheek, v(s * 0.18, 0.11, 0.26), v(0.039, 0.018, 0.011), new Euler(0, s * 0.34, 0));
  }
  face.orb("#f36912", v(0, 0.089, 0.28), v(0.057, 0.039, 0.051));
  face.orb("#ffb81d", v(0, 0.121, 0.287), v(0.078, 0.039, 0.069));
  face.add(cap, colour, v(0, 0.296, -0.01), v(1.02, 1, 1.02), new Euler(-0.12, 0, 0.11));
  face.add(brim, white, v(0, 0.304, -0.01), v(1, 1, 0.92), new Euler(-0.12, 0, 0.11));
  face.orb(white, v(-0.038, 0.555, -0.04), v(0.093, 0.095, 0.093), undefined, q);
  if (hero) {
    const shadow = footprint(1.11, 0.86, 0.68);
    shadow.position.set(0.082, 0.002, 0.044);
    const brush = footprint(0.47, 0.186, 0.63);
    brush.position.set(-0.35, 0.003, 0.332);
    brush.rotation.y = 0.45;
    root.add(shadow, brush);
    for (let i = -11; i <= 11; i++) {
      const t = i * 0.139;
      face.orb("#f5f8ff", v(0.317 * Math.sin(t), 0.304 + Math.sin(t) * 0.035 + Math.cos(t) * 0.035,
        0.288 * Math.cos(t) - 0.01), v(0.027, 0.049, 0.023), new Euler(-0.12, t, 0.11), 0);
    }
    for (let i = 0; i < 10; i++) {
      const t = i * Math.PI / 5;
      face.orb(white, v(-0.038 + 0.055 * Math.sin(t), 0.555 + 0.055 * Math.cos(t), -0.015),
        v(0.048, 0.05, 0.05), undefined, 0);
    }
    const grip = v(-0.512, 0.98, 0.206), base = v(-0.355, 0.06, 0.334);
    body.rod("#36465d", grip, base, 0.018);
    body.rod(colour, grip, v(-0.47, 0.71, 0.245), 0.026);
    for (let i = 0; i < 3; i++)
      body.rod(white, grip.clone().lerp(base, 0.19 + i * 0.036),
        grip.clone().lerp(base, 0.205 + i * 0.036), 0.027);
    body.orb("#27354b", grip, v(0.026, 0.029, 0.026));
    body.box("#ffbb26", base, v(0.295, 0.045, 0.109), new Euler(0, 0.45, 0), true);
    body.box(colour, v(base.x, 0.027, base.z), v(0.289, 0.047, 0.11), new Euler(0, 0.45, 0), true);
    body.orb(coat, v(-0.325, 0.39, 0.129), v(0.083, 0.077, 0.181), new Euler(0.3, -0.49, 0), q);
  } else body.orb(coat, v(-0.31, 0.335), v(0.08, 0.197, 0.081), new Euler(0, 0, -0.44));
  arm.orb(coat, v(0.139, 0, 0), v(0.196, 0.076, 0.079), undefined, q);
  const head = face.build(), wing = arm.build();
  const gaze = eyes.build();
  gaze.position.y = 0.173;
  head.add(gaze);
  head.position.y = 0.541;
  wing.position.set(0.258, 0.422, 0);
  root.add(body.build(), head, wing);
  return {
    root,
    animate(t: number, intensity: number) {
      gaze.scale.y = Math.min(1, 0.09 + Math.abs((t + 0.87) % 4.3 - 2.15) * 11);
      head.rotation.z = Math.sin(t * 1.85) * 0.066 - 0.064;
      head.rotation.y = Math.sin(t * 1.3) * 0.12;
      wing.rotation.z = 0.55 + Math.sin(t * 5.3) * 0.37 + intensity * 0.43;
      wing.rotation.y = -0.43;
      root.position.y = Math.abs(Math.sin(t * 7.8)) * intensity * 0.13;
    },
  };
}

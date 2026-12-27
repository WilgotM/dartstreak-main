import {
  classics,
  courseNames,
  defaultOrder,
  fairway,
  finale,
  ramp,
  signatures,
  worlds,
  type Course,
  type Difficulty,
  type Feature,
  type Length,
  type Table,
  type World,
} from "./courses";

type Pair = [number, number];
type Layout = [name: string, route: Pair[], devices: Feature[]];
const bumper = (x: number, y: number): Feature => ({ kind: "bumper", x, y, radius: 23 });
const spin = (x: number, y: number): Feature => ({ kind: "spinner", x, y, radius: 34 });
const sand = (x: number, y: number): Feature => ({ kind: "sand", x, y, radius: 43 });
const wind = (x: number, y: number): Feature => ({ kind: "vortex", x, y, radius: 46 });
const rock = (x: number, y: number): Feature => ({ kind: "rock", x, y, radius: 21 });
const boost = (a: Pair, b: Pair) => ramp("belt", a, b);
const spring = (a: Pair, b: Pair) => ramp("sling", a, b);

// Device order controls difficulty. Each hole introduces its main trick
// first, then adds a second challenge on medium and a third on hard.
const courses: Record<Exclude<World, "sky">, Layout[]> = {
  candy: [
    [
      "taffy",
      [
        [0, 0],
        [229, 47],
        [459, -55],
        [688, -12],
      ],
      [bumper(238, 71), bumper(455, -72), sand(348, 14)],
    ],
    [
      "licorice",
      [
        [0, 0],
        [-345, -178],
        [-685, -25],
        [-986, -218],
      ],
      [spring([-256, -175], [-353, -207]), bumper(-670, 4), spin(-786, -116)],
    ],
    [
      "sherbet",
      [
        [0, 0],
        [482, 0],
        [701, -174],
        [517, -345],
        [138, -326],
      ],
      [boost([180, 0], [325, 0]), spin(648, -161), bumper(456, -316)],
    ],
    [
      "bonbon",
      [
        [0, 0],
        [-176, 164],
        [-527, 165],
        [-691, -101],
        [-1015, -118],
      ],
      [bumper(-143, 183), spring([-438, 207], [-534, 207]), bumper(-662, -124)],
    ],
    [
      "wafer",
      [
        [0, 0],
        [308, -234],
        [649, -242],
        [942, -36],
      ],
      [spin(394, -257), sand(695, -178), spring([178, -202], [248, -250])],
    ],
    [
      "fudge",
      [
        [0, 0],
        [-263, -66],
        [-541, 12],
        [-820, -32],
      ],
      [bumper(-259, -89), sand(-524, 38), bumper(-671, -35)],
    ],
  ],
  desert: [
    [
      "mirage",
      [
        [0, 0],
        [-211, -53],
        [-456, 32],
        [-675, -15],
      ],
      [wind(-237, -80), sand(-446, 59), rock(-527, -4)],
    ],
    [
      "sphinx",
      [
        [0, 0],
        [290, 121],
        [652, -196],
        [950, -120],
      ],
      [sand(266, 141), wind(497, -76), rock(661, -167)],
    ],
    [
      "dunes",
      [
        [0, 0],
        [-339, 0],
        [-461, -284],
        [-814, -293],
        [-1009, -69],
      ],
      [boost([-155, 1], [-274, 1]), sand(-491, -273), wind(-859, -271)],
    ],
    [
      "oasis",
      [
        [0, 0],
        [435, -190],
        [832, 0],
        [527, 263],
        [106, 233],
      ],
      [wind(403, -200), rock(825, 22), sand(586, 245)],
    ],
    [
      "mesa",
      [
        [0, 0],
        [237, 87],
        [629, 112],
        [979, -55],
      ],
      [sand(512, 126), rock(312, 63), wind(822, 4)],
    ],
    [
      "temple",
      [
        [0, 0],
        [-232, -252],
        [-485, -104],
        [-724, -356],
      ],
      [wind(-225, -264), sand(-489, -85), rock(-614, -201)],
    ],
  ],
  neon: [
    [
      "pulse",
      [
        [0, 0],
        [279, 49],
        [473, -35],
        [696, 0],
      ],
      [boost([152, 26], [233, 40]), spin(454, -61), bumper(288, 67)],
    ],
    [
      "circuit",
      [
        [0, 0],
        [-347, 21],
        [-576, -208],
        [-896, -191],
        [-1045, 11],
      ],
      [spin(-425, -42), spring([-575, -247], [-672, -239]), bumper(-926, -196)],
    ],
    [
      "laser",
      [
        [0, 0],
        [423, -174],
        [730, 39],
        [1021, -199],
      ],
      [spring([355, -196], [445, -214]), spin(724, 48), boost([833, -42], [908, -103])],
    ],
    [
      "warp",
      [
        [0, 0],
        [-635, 0],
        [-747, -284],
        [-258, -391],
        [-76, -638],
      ],
      [boost([-252, 0], [-399, 0]), bumper(-685, -113), spin(-458, -343)],
    ],
    [
      "prism",
      [
        [0, 0],
        [297, 184],
        [574, -82],
        [813, 130],
      ],
      [bumper(308, 206), spring([491, -63], [567, -133]), spin(736, 30)],
    ],
    [
      "echo",
      [
        [0, 0],
        [-307, -49],
        [-618, 27],
        [-960, -104],
      ],
      [spin(-500, 16), boost([-158, -26], [-251, -40]), bumper(-710, 17)],
    ],
  ],
};

export type Stage = { world: World; order: number[]; table: Table | null };
export const holesPerWorld = 5;
export function defaultStage(world: World): Stage {
  return {
    world,
    order: world === "sky" ? defaultOrder : courses[world].map((_, i) => i),
    table: signatures[world],
  };
}
export const defaultTour = worlds.map(defaultStage);
export function greens(world: World) {
  return world === "sky" ? courseNames : courses[world].map(([name]) => name);
}
export function green(world: World, index: number, difficulty: Difficulty): Course {
  if (world === "sky") return fairway(index, difficulty);
  const [name, route, devices] = courses[world][index];
  const path = route.map(([x, y]) => ({ x, y }));
  const easy = difficulty === "easy",
    hard = difficulty === "hard";
  return {
    world,
    name,
    path,
    difficulty,
    cup: path[path.length - 1],
    radius: easy ? 137 : hard ? 83 : 108,
    cupRadius: easy ? 29 : hard ? 18 : 22,
    features: devices.slice(0, easy ? 1 : hard ? 3 : 2),
  };
}

export function buildRound(
  length: Length,
  difficulty: Difficulty,
  tour: readonly Stage[] = defaultTour,
) {
  return tour
    .slice(0, length / holesPerWorld)
    .flatMap(({ world, order, table }) => [
      ...order.slice(0, holesPerWorld - 1).map((index) => green(world, index, difficulty)),
      finale(table ?? signatures[world], difficulty, world),
    ]);
}

export function moveWorld(tour: Stage[], world: World, slot: number) {
  const next = [...tour];
  const from = next.findIndex((stage) => stage.world === world);
  [next[slot], next[from]] = [next[from], next[slot]];
  return next;
}

export const finalChoices = (world: World) => [signatures[world], ...classics];
export function resolveTables(tour: Stage[]) {
  return tour.map((stage) => {
    if (stage.table) return stage;
    const pool = finalChoices(stage.world);
    return { ...stage, table: pool[Math.floor(Math.random() * pool.length)] };
  });
}

export type Point = { x: number; y: number };
type Pair = [x: number, y: number];
export const lengths = [5, 10, 15, 20] as const;
export type Length = (typeof lengths)[number];
export const difficulties = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof difficulties)[number];
export const classics = ["gravity", "orbit", "voltage"] as const;
export const signatures = {
  sky: "cyclone",
  candy: "gumball",
  desert: "scarab",
  neon: "supernova",
} as const;
export type World = keyof typeof signatures;
export const worlds = Object.keys(signatures) as World[];
export const tables = [...classics, ...Object.values(signatures)] as const;
export type Table = (typeof tables)[number];

export const depth = 0.62;
export const ballRadius = 9;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(max, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const point = ([x, y]: Pair): Point => ({ x, y });

export type Feature = Point &
  (
    | { kind: "rock" | "sand" | "vortex" | "bumper" | "spinner"; radius: number }
    | { kind: "belt" | "sling"; angle: number; length: number }
  );

export interface Course {
  world: World;
  name: string;
  difficulty: Difficulty;
  path: Point[];
  radius: number;
  cup: Point;
  cupRadius: number;
  table?: Table;
  features: Feature[];
}

// Fairways are swept ellipses, so the renderer and the collision model share
// one continuous rail, including on the inside of a tight dogleg.
export function nearestSegment(p: Point, path: Point[]) {
  let best = Infinity,
    index = 0,
    u = 0,
    dx = 0,
    dy = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    const x = b.x - a.x,
      y = (b.y - a.y) / depth;
    const px = p.x - a.x,
      py = (p.y - a.y) / depth;
    const t = clamp((px * x + py * y) / (x * x + y * y), 0, 1);
    const ox = px - x * t,
      oy = py - y * t;
    const d2 = ox * ox + oy * oy;
    if (d2 < best) {
      best = d2;
      dx = ox;
      dy = oy;
      index = i - 1;
      u = t;
    }
  }
  return { index, u, dx, dy, distance: Math.sqrt(best) };
}

interface Layout {
  name: string;
  route: Pair[];
  shortcut?: Pair[];
}

// The long routes put the cup beyond a full drive, even in a straight
// line. Short greens have an open line through the centre of the fairway.
const layouts: Layout[] = [
  {
    name: "sunrise",
    route: [
      [0, 0],
      [356, -102],
      [590, 18],
      [940, 0],
    ],
    shortcut: [
      [0, 0],
      [215, -32],
      [460, 23],
      [713, 0],
    ],
  },
  {
    name: "emerald",
    route: [
      [0, 0],
      [180, -87],
      [353, -108],
      [548, -37],
      [716, -95],
      [924, -10],
    ],
  },
  {
    name: "breeze",
    route: [
      [0, 0],
      [155, -270],
      [643, -95],
      [950, -295],
    ],
    shortcut: [
      [0, 0],
      [225, -53],
      [410, -166],
      [665, -216],
    ],
  },
  {
    name: "switchback",
    route: [
      [0, 0],
      [296, 73],
      [476, -182],
      [679, 80],
      [963, 22],
    ],
  },
  {
    name: "honey",
    route: [
      [0, 0],
      [160, 180],
      [793, 120],
      [985, -26],
    ],
    shortcut: [
      [0, 0],
      [130, 63],
      [395, 108],
      [572, 186],
    ],
  },
  {
    name: "falls",
    route: [
      [0, 0],
      [110, -270],
      [595, -320],
      [611, -43],
      [932, -49],
    ],
  },
  {
    name: "lagoon",
    route: [
      [0, 0],
      [390, -120],
      [738, 80],
      [916, -48],
    ],
    shortcut: [
      [0, 0],
      [185, -36],
      [379, 29],
      [544, 0],
    ],
  },
  {
    name: "summit",
    route: [
      [0, 0],
      [396, -251],
      [722, -332],
      [994, -110],
    ],
  },
  {
    name: "orchard",
    route: [
      [0, 0],
      [175, -127],
      [591, 112],
      [898, 0],
    ],
    shortcut: [
      [0, 0],
      [210, -72],
      [391, -98],
      [574, -187],
    ],
  },
  {
    name: "boomerang",
    route: [
      [0, 0],
      [398, 85],
      [704, -230],
      [1010, -26],
    ],
  },
  {
    name: "rose",
    route: [
      [0, 0],
      [330, -266],
      [450, -32],
      [784, -289],
      [998, -94],
    ],
    shortcut: [
      [0, 0],
      [208, 35],
      [361, 130],
      [477, 155],
    ],
  },
  {
    name: "rapids",
    route: [
      [0, 0],
      [220, 162],
      [455, -66],
      [746, 189],
      [1075, 115],
    ],
  },
  {
    name: "wishbone",
    route: [
      [0, 0],
      [71, -257],
      [426, -305],
      [691, 4],
      [939, -156],
    ],
    shortcut: [
      [0, 0],
      [104, -104],
      [312, -190],
      [467, -339],
    ],
  },
  {
    name: "alpine",
    route: [
      [0, 0],
      [318, -33],
      [686, -330],
      [968, -325],
    ],
  },
  {
    name: "garden",
    route: [
      [0, 0],
      [291, -317],
      [632, -236],
      [862, 50],
    ],
    shortcut: [
      [0, 0],
      [185, 35],
      [365, -26],
      [649, 0],
    ],
  },
  {
    name: "canyon",
    route: [
      [0, 0],
      [230, -285],
      [455, -229],
      [744, 25],
      [980, -159],
    ],
  },
  {
    name: "surf",
    route: [
      [0, 0],
      [360, 158],
      [457, -118],
      [918, 58],
    ],
    shortcut: [
      [0, 0],
      [107, 45],
      [310, 261],
      [489, 355],
    ],
  },
  {
    name: "crossing",
    route: [
      [0, 0],
      [225, 36],
      [630, -331],
      [826, -121],
      [1097, -264],
    ],
  },
  {
    name: "clouds",
    route: [
      [0, 0],
      [388, -254],
      [615, -32],
      [869, -305],
      [1123, -169],
    ],
    shortcut: [
      [0, 0],
      [230, -99],
      [410, -112],
      [655, -213],
    ],
  },
];

type Terrain = "rock" | "sand" | "vortex";
function terrain(path: Point[], narrow: boolean, short: boolean, index: number) {
  const hazards: Feature[] = [];
  const add = (kind: Terrain, at: number, offset: number, radius: number) => {
    const leg = at * (path.length - 1);
    const i = Math.floor(leg);
    const a = path[i],
      b = path[i + 1];
    const angle = Math.atan2((b.y - a.y) / depth, b.x - a.x);
    hazards.push({
      kind,
      radius,
      x: mix(a.x, b.x, leg - i) - Math.sin(angle) * offset,
      y: mix(a.y, b.y, leg - i) + Math.cos(angle) * offset * depth,
    });
  };
  if (short) {
    // Place hazards on the outside of the bends, leaving the ace line open.
    const a = path[0],
      b = path[path.length - 1];
    for (const [i, kind] of [
      [1, "rock"],
      [2, "sand"],
    ] as const) {
      const v = path[i];
      const side =
        Math.sign((v.y - mix(a.y, b.y, (v.x - a.x) / (b.x - a.x))) * (b.x - a.x)) || 1;
      add(kind, i / (path.length - 1), side * (narrow ? 44 : 57), i === 1 ? 17 : 27);
    }
  } else {
    add("rock", 0.31, index % 3 === 0 ? -19 : 23, narrow ? 22 : 17);
    add("sand", 0.72, index % 2 ? 29 : -34, 37);
    if (index % 3 !== 0) add("vortex", 0.86, -24, 39);
    if (narrow) {
      add("rock", 0.56, index % 2 ? -26 : 28, 19);
      add(index % 2 ? "sand" : "vortex", 0.15, -29, 33);
    }
  }
  return hazards;
}

export function fairway(index: number, difficulty: Difficulty): Course {
  const layout = layouts[index];
  const easy = difficulty === "easy",
    narrow = difficulty === "hard";
  const short = !!layout.shortcut && (!narrow || index === 0 || index === 2);
  const route = short ? layout.shortcut : layout.route;
  const mirror = [0, 1, 4, 7, 9, 10, 13, 16, 18].includes(index);
  const path = route.map(([x, y]) => ({
    x: (mirror ? -x : x) * (easy && !short ? 0.78 : 1),
    y: y * (easy && !short ? 0.77 : 1),
  }));
  return {
    world: "sky",
    name: layout.name,
    difficulty,
    path,
    radius: easy ? 137 : narrow ? 83 : 108,
    cup: path[path.length - 1],
    cupRadius: easy ? 29 : narrow ? 18 : 22,
    features: easy ? [] : terrain(path, narrow, short, index),
  };
}

const disc = (x: number, y: number, kind: "bumper" | "spinner" = "bumper"): Feature => ({
  x,
  y,
  kind,
  radius: kind === "bumper" ? 27 : 40,
});
export function ramp(kind: "sling" | "belt", a: Pair, b: Pair): Feature {
  return {
    kind,
    x: (a[0] + b[0]) / 2,
    y: (a[1] + b[1]) / 2,
    length: distance(point(a), point(b)),
    angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
  };
}

const pinball: Record<Table, { route: Pair[]; features: Feature[] }> = {
  // A downhill launch into a rising bank, then a short return to the flag.
  cyclone: {
    route: [
      [0, 0],
      [415, 145],
      [882, -65],
      [778, -398],
      [459, -476],
    ],
    features: [
      disc(123, -8),
      disc(225, 126, "spinner"),
      disc(348, 72),
      disc(468, 176),
      disc(568, 21, "spinner"),
      disc(736, 44),
      disc(893, 8, "spinner"),
      disc(806, -108),
      disc(924, -218),
      disc(778, -262, "spinner"),
      disc(809, -438),
      disc(642, -376),
      disc(583, -503, "spinner"),
      ramp("belt", [75, 43], [172, 77]),
      ramp("belt", [428, 116], [544, 65]),
      ramp("belt", [860, -120], [823, -231]),
      ramp("sling", [210, 2], [310, 32]),
      ramp("sling", [616, 135], [722, 93]),
      ramp("sling", [989, -116], [970, -182]),
    ],
  },
  // Twin gumdrop peaks with a fast chute down the middle.
  gumball: {
    route: [
      [0, 0],
      [-228, -285],
      [-509, -90],
      [-819, -375],
      [-1110, -155],
    ],
    features: [
      disc(-132, -63),
      disc(-112, -199, "spinner"),
      disc(-289, -301),
      disc(-337, -151),
      disc(-442, -195, "spinner"),
      disc(-507, -39),
      disc(-622, -140),
      disc(-643, -276, "spinner"),
      disc(-775, -272),
      disc(-906, -379),
      disc(-955, -226, "spinner"),
      disc(-1050, -267),
      ramp("belt", [-71, -130], [-132, -206]),
      ramp("belt", [-270, -244], [-368, -183]),
      ramp("belt", [-555, -151], [-629, -218]),
      ramp("sling", [-214, -116], [-259, -174]),
      ramp("sling", [-416, -52], [-479, -9]),
      ramp("sling", [-706, -352], [-772, -409]),
    ],
  },
  // Carry momentum across the oasis before the hairpin.
  scarab: {
    route: [
      [0, 0],
      [532, -21],
      [845, -238],
      [610, -540],
      [125, -462],
    ],
    features: [
      disc(117, -48),
      disc(214, 49, "spinner"),
      disc(326, -57),
      disc(472, 35),
      disc(567, -110, "spinner"),
      disc(715, -96),
      disc(778, -260),
      disc(883, -313, "spinner"),
      disc(679, -371),
      disc(706, -505),
      disc(505, -473, "spinner"),
      disc(379, -551),
      disc(261, -431),
      ramp("belt", [90, 7], [200, 4]),
      ramp("belt", [547, -5], [644, -71]),
      ramp("belt", [602, -552], [466, -532]),
      ramp("sling", [263, 75], [377, 69]),
      ramp("sling", [391, -85], [475, -90]),
      ramp("sling", [944, -189], [976, -265]),
    ],
  },
  // Zigzag through three accelerator gates.
  supernova: {
    route: [
      [0, 0],
      [-337, 126],
      [-662, -127],
      [-405, -415],
      [-946, -548],
    ],
    features: [
      disc(-110, 92),
      disc(-193, 8, "spinner"),
      disc(-329, 192),
      disc(-420, 9),
      disc(-543, 36, "spinner"),
      disc(-677, -58),
      disc(-566, -151),
      disc(-634, -239, "spinner"),
      disc(-430, -290),
      disc(-362, -462),
      disc(-537, -498, "spinner"),
      disc(-682, -435),
      disc(-824, -566),
      ramp("belt", [-74, 11], [-168, 48]),
      ramp("belt", [-358, 114], [-451, 46]),
      ramp("belt", [-634, -175], [-555, -261]),
      ramp("sling", [-192, 146], [-262, 166]),
      ramp("sling", [-452, -89], [-522, -138]),
      ramp("sling", [-754, -109], [-726, -180]),
    ],
  },
  gravity: {
    route: [
      [0, 0],
      [-690, -124],
      [-512, -582],
    ],
    features: [
      disc(-135, 45),
      disc(-205, -80, "spinner"),
      disc(-334, 4),
      disc(-415, -132),
      disc(-512, -27, "spinner"),
      disc(-720, -71),
      disc(-752, -181, "spinner"),
      disc(-625, -197),
      disc(-615, -327, "spinner"),
      disc(-529, -393),
      disc(-686, -386),
      disc(-602, -470, "spinner"),
      disc(-475, -504),
      ramp("belt", [-261, -49], [-378, -71]),
      ramp("belt", [-532, -225], [-509, -313]),
      ramp("belt", [-468, -402], [-438, -493]),
      ramp("sling", [-608, -40], [-512, 5]),
      ramp("sling", [-784, -231], [-715, -295]),
      ramp("sling", [-578, -651], [-466, -648]),
    ],
  },
  orbit: {
    route: [
      [0, 0],
      [400, -215],
      [748, -28],
      [1090, -304],
    ],
    features: [
      disc(145, -9),
      disc(225, -173, "spinner"),
      disc(310, -111),
      disc(398, -268),
      disc(464, -160, "spinner"),
      disc(553, -195),
      disc(610, -40),
      disc(733, -105, "spinner"),
      disc(835, -17),
      disc(856, -203),
      disc(957, -144, "spinner"),
      disc(1110, -222),
      ramp("belt", [84, -64], [165, -110]),
      ramp("belt", [485, -107], [581, -61]),
      ramp("belt", [786, -67], [873, -140]),
      ramp("sling", [259, -231], [338, -282]),
      ramp("sling", [679, 39], [792, 48]),
      ramp("sling", [1002, -353], [1101, -381]),
    ],
  },
  voltage: {
    route: [
      [0, 0],
      [615, -26],
      [744, -325],
      [78, -493],
    ],
    features: [
      disc(134, -63),
      disc(248, 34, "spinner"),
      disc(348, -67),
      disc(496, 28),
      disc(611, -76, "spinner"),
      disc(750, -131),
      disc(650, -250),
      disc(800, -334, "spinner"),
      disc(593, -407),
      disc(431, -346, "spinner"),
      disc(343, -485),
      disc(237, -390),
      disc(155, -552),
      ramp("belt", [182, -28], [321, -32]),
      ramp("belt", [682, -116], [719, -200]),
      ramp("belt", [569, -341], [473, -366]),
      ramp("belt", [333, -433], [237, -460]),
      ramp("sling", [448, -84], [555, -103]),
      ramp("sling", [741, 9], [785, -60]),
      ramp("sling", [588, -449], [489, -479]),
    ],
  },
};

export function finale(
  table: Table,
  difficulty: Difficulty,
  world: World = "neon",
): Course {
  const { route, features } = pinball[table];
  const path = route.map(point);
  return {
    world,
    name: table,
    table,
    difficulty,
    path,
    features,
    radius: 168,
    cup: path[path.length - 1],
    cupRadius: difficulty === "easy" ? 29 : difficulty === "hard" ? 20 : 24,
  };
}

export const courseNames = layouts.map((layout) => layout.name);
export const defaultOrder = courseNames.map((_, index) => index);

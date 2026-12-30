import { JAKARTA_ROADS } from "./jakarta.ts";
import { ROAD_SEGMENTS } from "./outdoor-layout.ts";
import { SEMANGGI } from "./semanggi.ts";
import { roadEdge } from "./transjakarta.ts";

export type Lines = readonly [string, ...string[]];
// Keep three-way directions to one destination per row on a single board.
type Exits =
  | { left: Lines; straight?: Lines; right?: never }
  | { left?: Lines; straight?: never; right: Lines }
  | { left?: never; straight: Lines; right?: Lines }
  | { left: readonly [string]; straight: readonly [string]; right: readonly [string] };

export type DirectionSign = Exits & {
  x: number;
  z: number;
  yaw: number;
  /** Lateral offset from the lane centre, or null for an existing gantry. */
  postX: number | null;
};

const turns = ["left", "straight", "right"] as const;
export type Turn = (typeof turns)[number];
export const junctionTurns = ["straight", "right", "left"] as const;
export type Panel = { turn: Turn | "junction"; lines: Lines; arrowLeft: boolean };
export function panelsOf(site: Exits): Panel[] {
  if (site.left && site.straight && site.right) {
    return [
      {
        turn: "junction",
        lines: [site.straight[0], site.right[0], site.left[0]],
        arrowLeft: false,
      },
    ];
  }
  return turns.flatMap((turn) => {
    const lines = site[turn];
    const arrowLeft = turn === "left" || (turn === "straight" && !!site.right);
    return lines ? [{ turn, lines, arrowLeft }] : [];
  });
}

function panelSize(panels: Panel[], gantry = false) {
  const tall = panels.some(({ lines }) => lines.length > 2);
  const width = gantry ? 4.35 : tall ? 4.6 : 3.6;
  const height = tall ? 3.35 : width / 2;
  const offset = panels.length === 2 ? width / 2 + 0.25 : 0;
  return { width, height, offset };
}

const headingYaw = { east: -Math.PI / 2, west: Math.PI / 2, north: 0, south: Math.PI };
const roads = [...ROAD_SEGMENTS, ...JAKARTA_ROADS];

// 'at' is the position along the road. Traffic keeps left. The verge may be
// further out than the regular lanes on TransJakarta corridors.
function approach(
  id: string,
  heading: keyof typeof headingYaw,
  at: number,
  exits: Exits,
): DirectionSign {
  const road = roads.find((r) => r.id === id)!;
  const side = heading === "east" || heading === "north" ? -1 : 1;
  const edge = roadEdge(road, side, at);
  const { width, offset } = panelSize(panelsOf(exits));
  const halfSpan = width / 2 + offset;
  const lane = Math.min(road.width / 4, Math.max(0, edge - halfSpan));
  return {
    ...exits,
    x: road.axis === "x" ? at : road.x + side * lane,
    z: road.axis === "z" ? at : road.z + side * lane,
    yaw: headingYaw[heading],
    postX: lane - edge - 1.02,
  };
}

const kampung = ["Gerbang", "Kampung"] as const;
const melawai = ["Blok M", "Melawai"] as const;
const pancoran = ["Pancoran", "Cawang"] as const;
const sudirman = ["Sudirman", "Monas"] as const;
const thamrin = ["Thamrin", "Monas"] as const;
const senayan = ["Senayan", "GBK"] as const;
const mampang = ["Mampang", "Toko Cung"] as const;
const parkGBK = ["Parkir", "GBK"] as const;
const parkMonas = ["Parkir", "Monas"] as const;
const parkRagunan = ["Parkir", "Ragunan"] as const;
const parkPancoran = ["Parkir", "Pancoran"] as const;

export const citySigns: DirectionSign[] = [
  approach("cilandak-kko", "south", 811, { straight: ["Puncak", "Malang"] }),
  // Between the footbridge and the first tree, above the sightline to the traffic lights.
  { x: -12.45, z: 23.1, yaw: Math.PI / 2, postX: -4.15, left: kampung, straight: melawai },
  { x: -28.2, z: 30.5, yaw: Math.PI, postX: -3.3, straight: kampung },
  { x: -485, z: 23.3, yaw: Math.PI / 2, postX: -4.1, straight: ["Pantai", "Dermaga"] },
  { x: -68, z: 23.3, yaw: Math.PI / 2, postX: -4.1, straight: ["Blok M", "GBK"] },
  { x: 140.35, z: 16.8, yaw: -Math.PI / 2, postX: -4.2, straight: pancoran },
  { x: 73.8, z: 125, yaw: Math.PI, postX: -3.4, straight: ["Ragunan", "Pejaten"] },

  // Toko Cung and Taman Kota. The north exit leads to Senopati via Mampang.
  approach("utama", "east", 54, { left: ["Monas"], straight: ["Pancoran"], right: ["Ragunan"] }),
  approach("utama", "west", 92, { left: ["Ragunan"], straight: ["Toko Cung"], right: ["Monas"] }),
  approach("lingkar-barat", "north", 45, {
    left: ["Toko Cung"],
    straight: ["Monas"],
    right: ["Pancoran"],
  }),
  approach("lingkar-barat", "south", 97, { left: ["Taman Kota"], straight: ["Ragunan"] }),
  approach("lingkar-barat", "north", -4, { right: ["Mampang", "Monas"] }),
  approach("lingkar-utara", "east", 86, { left: ["Mampang", "Monas"] }),
  approach("kemang-barat", "north", -153, { straight: sudirman }),
  approach("kemang-barat", "north", -302, { left: sudirman, right: ["SCBD", "Mampang"] }),
  approach("mampang", "north", -120, { straight: ["SCBD", "Monas"] }),
  approach("mampang", "north", -300, {
    left: ["GBK", "Monas"],
    straight: ["Semanggi", "Kuningan"],
  }),
  approach("mampang", "north", -450, { left: ["Semanggi", "Slipi"], right: ["Kuningan", "Tebet"] }),
  approach("senopati", "west", -129, { left: senayan, right: sudirman }),

  // West from the shop via Blok M, then approach GBK from either side.
  approach("melawai", "west", -254, { straight: ["Blok M", "GBK"] }),
  approach("melawai", "west", -378, { straight: ["Pantai"], right: ["Blok M", "GBK"] }),
  approach("melawai", "east", -452, { left: ["Blok M", "GBK"], straight: ["Toko Cung"] }),
  approach("polim", "north", -90, { straight: senayan, right: ["Cung Mall"] }),
  approach("polim", "north", -229, { left: ["Slipi"], right: parkGBK }),
  approach("polim", "south", -14, { left: ["Toko Cung", "Pancoran"], right: ["Pantai"] }),
  approach("sudirman", "south", -299, { right: ["GBK", "Slipi"] }),
  approach("senayan", "west", -372.5, { straight: ["Slipi"], right: parkGBK }),
  approach("senayan", "east", -446, { left: parkGBK, straight: sudirman }),
  approach("senayan", "east", -209, { left: sudirman }),

  // Bundaran HI and the two approaches to Monas. The plaza ahead is pedestrian only.
  approach("sudirman", "north", -760, { straight: thamrin }),
  approach("sudirman", "north", -949, { left: ["Kebon", "Kacang"], straight: thamrin }),
  approach("thamrin", "north", -1080, { straight: ["Monas"] }),
  approach("thamrin", "north", -1200, { left: parkMonas, right: ["Kebon", "Sirih"] }),
  approach("merdeka-selatan", "east", -230, { left: parkMonas, straight: ["Kebon", "Sirih"] }),
  approach("merdeka-selatan", "west", -120, { left: ["Thamrin", "HI"], straight: ["Monas"] }),
  approach("thamrin", "south", -1064, { left: ["Menteng"], straight: ["Sudirman", "GBK"] }),
  approach("bonjol", "west", -41, { left: ["Sudirman", "GBK"], right: thamrin }),
  approach("sabang", "north", -1202, { left: ["Monas"], right: ["Cikini"] }),
  approach("rasuna", "north", -983, { left: ["Menteng", "Monas"], right: ["Tebet"] }),
  approach("gatsu", "east", 76, { straight: ["Kuningan"], right: mampang }),
  approach("gatsu", "west", 135, { left: mampang, straight: ["Semanggi"] }),
  approach("gatsu", "east", 350, { left: ["Kuningan", "Rasuna"], straight: ["Tebet"] }),

  // Ragunan via Warung Jati. Turn into Harsono just before the visitor bays.
  approach("warung-jati", "north", 382, { left: ["Kemang", "Blok M"], straight: ["Toko Cung"] }),
  approach("warung-jati", "south", 310, { straight: ["Ragunan"], right: ["Kemang", "Blok M"] }),
  approach("warung-jati", "south", 507, { straight: ["Ragunan"] }),
  approach("warung-jati", "south", 578, { left: parkRagunan, right: ["Cilandak"] }),
  approach("kemang", "east", 43, { straight: ["Pasar", "Minggu"], right: ["Ragunan"] }),
  approach("kemang", "west", 105, { left: ["Ragunan"], straight: ["Kemang", "Blok M"] }),
  approach("simatupang", "east", 34, { straight: ["Pasar", "Minggu"], right: ["Ragunan"] }),
  approach("simatupang", "west", 109, { left: ["Ragunan"], straight: ["Cilandak"] }),
  approach("harsono", "west", 142, { left: parkRagunan, straight: ["Cilandak"] }),

  // Pancoran, Cawang toll entry and the link back to Ragunan.
  approach("haryono", "west", 302, { straight: ["Toko Cung", "Blok M"] }),
  approach("haryono", "east", 372.3, { straight: pancoran, right: ["Ps. Minggu", "Ragunan"] }),
  approach("haryono", "east", 413, { left: parkPancoran, straight: ["Tol", "Cawang"] }),
  approach("haryono", "west", 461, { straight: ["Toko Cung"], right: parkPancoran }),
  approach("haryono", "east", 633, { left: ["Tebet"], straight: ["Tol", "Cawang"] }),
  approach("pasar-minggu", "north", 37.5, { left: ["Toko Cung"], right: pancoran }),
  approach("pasar-minggu", "south", -24, { left: pancoran, straight: ["Ragunan"] }),
  approach("pasar-minggu", "south", 511, { right: ["Ragunan", "Cilandak"] }),
];

// Put the Sudirman signs before the ramps. The elevated ring hides signs inside it.
export const sudirmanDistance = 144;
export const gatsuDistance = 152;

export const semanggiSigns: DirectionSign[] = [
  {
    x: SEMANGGI.x + 4.9,
    z: SEMANGGI.z - sudirmanDistance,
    yaw: Math.PI,
    postX: null,
    left: ["Slipi"],
    straight: senayan,
  },
  {
    x: SEMANGGI.x - 4.9,
    z: SEMANGGI.z + sudirmanDistance,
    yaw: 0,
    postX: null,
    left: ["Kuningan"],
    straight: thamrin,
  },
  {
    x: SEMANGGI.x - gatsuDistance,
    z: SEMANGGI.z - 4.9,
    yaw: -Math.PI / 2,
    postX: null,
    left: thamrin,
    straight: ["Kuningan"],
  },
  {
    x: SEMANGGI.x + gatsuDistance,
    z: SEMANGGI.z + 4.9,
    yaw: Math.PI / 2,
    postX: null,
    left: senayan,
    straight: ["Slipi"],
  },
];

export type Ground = (x: number, z: number) => number;

/** The panel hangs over the lane, the footing stays on the verge. Sample both
 * edges of the board so a sloped shoulder never brings it down over the road. */
export function signLayout(site: DirectionSign, ground?: Ground) {
  const { x, z, yaw, postX } = site;
  const panels = panelsOf(site);
  const { width, height, offset } = panelSize(panels, postX === null);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const pos = (u: number, h: number, depth = 0): [number, number, number] => [
    x + c * u + s * depth,
    h,
    z - s * u + c * depth,
  ];
  const edge = offset + width / 2;
  const road = ground
    ? Math.max(
        ...[-edge, 0, edge].map((u) => {
          const [px, , pz] = pos(u, 0, 0.31);
          return ground(px, pz);
        }),
      )
    : 0;
  const y = postX === null ? 6.4 : road + 5.28 + height / 2;
  return { panels, pos, width, height, offset, y, top: y + height / 2 + 0.4 };
}

import { restAreas, malangX, malangZ } from "../touring/model.ts";
import type { BenchSpot } from "@/game/world/street-props";
import { elevation, nearRoad, stairsGuide } from "./model";
import { spot, type StopName } from "./track";
import { onTerrace, TERRACE_Y, tribuneRow } from "./viewpoint";

/** Buildings along the south side of the Jemplang lot, counters facing north (+z). */
export const postBuildings = [
  ["warung", "WARUNG JEMPLANG", -8539],
  ["kopi", "KOPI TENGGER", -8526],
  ["ticket", "LOKET JIP", -8513],
  ["ranger", "POS JEMPLANG", -8487],
] as const;
export const postZ = -1838;

/** Two tables before both food stalls: x and z of each table centre. */
export const tables = [-8539, -8526].flatMap((x) =>
  [-2.2, 2.2].map((dx) => [x + dx, postZ + 6.3] as const),
);

/** Stalls along the sand road, open towards it: stop, metres along and from the road, orange roof. */
export const trackStalls = (
  [
    ["kemah", 10, 24, false],
    ["kemah", 17, 24, true],
    ["kemah", 24, 24, false],
    ["kemah", 31, 24, true],
    ["savana", 6, 20, true],
    ["berbisik", 6, 20, false],
    ["lautan", 6, 20, true],
  ] as [StopName, number, number, boolean][]
).map(([stop, along, across, orange]) => {
  const [x, z, yaw] = spot(stop, along, across);
  const front = spot(stop, along, across - 3).map((v) => Math.round(v * 10) / 10);
  return { stop, x, z, yaw, orange, front: { x: front[0]!, z: front[1]! } };
});
/** Campfires on the savanna with the height of the ground there, and the tents around them. */
export const fires = [
  { x: -3630.1, y: 582.07, z: -2271.1 },
  { x: -3650.6, y: 582.04, z: -2296.4 },
];
export const tents = fires.flatMap(({ x, y, z }, f) =>
  [0.5, 1.6, 2.7, 3.8, 4.9].map((turn, i) => {
    const a = turn + f * 0.45;
    return {
      x: x + 9.5 * Math.sin(a),
      y,
      z: z + 9.5 * Math.cos(a),
      yaw: a + Math.PI,
      theme: f + i,
    };
  }),
);
/** Four logs per fire, as MountainRestFire draws them, with two places each. */
const logs = fires.flatMap(({ x, y, z }, fire) =>
  [0, 1, 2, 3].map((k) => {
    const a = (k * Math.PI) / 2;
    const at = (out: number, dx: number): [number, number, number] => [
      x + out * Math.sin(a) + dx * Math.cos(a),
      y,
      z + out * Math.cos(a) - dx * Math.sin(a),
    ];
    return { id: `log-${fire}-${k}`, at, yaw: a + Math.PI, npc: k === 0 };
  }),
);
const roadside: BenchSpot[] = [
  ...logs
    .filter((l) => !l.npc)
    .flatMap(({ id, at, yaw }) =>
      [-0.55, 0.55].map((dx) => ({
        id: `bromo-bench-${id}-${dx}`,
        benchId: `bromo-bench-${id}`,
        label: "Api unggun · Savana",
        position: at(2.1, dx),
        yaw,
        radius: 1.2,
        seatHeight: 0.5,
        standPosition: at(3.1, dx),
      })),
    ),
];
export const BROMO_SEATS: BenchSpot[] = [
  ...restAreas.slice(1, -1).flatMap(({ center: [x, y, z], id, yaw, label }) =>
    [-0.72, 0.72].map((along) => {
      const at = (d: number): [number, number, number] => [
        x + d * Math.cos(yaw) + along * Math.sin(yaw),
        y,
        z - d * Math.sin(yaw) + along * Math.cos(yaw),
      ];
      return {
        id: `bromo-bench-tour-${id}-${along}`,
        benchId: `bromo-bench-tour-${id}`,
        label,
        position: at(21),
        yaw: yaw + Math.PI / 2,
        radius: 1.3,
        seatHeight: 0.44,
        standPosition: at(22.2),
      };
    }),
  ),
  ...[-3, 3].flatMap((offset) =>
    [-1, 1].flatMap((side) => {
      const x = malangX + offset;
      const benchId = `bromo-bench-malang-${offset - 6680}-${side}`;
      const z = malangZ + 23 + side * 0.9;
      return [-0.42, 0.42].map((dx, i): BenchSpot => ({
        id: i === 0 ? benchId : `${benchId}-2`,
        benchId,
        label: "Kedai Malang",
        position: [x + dx, 370, z],
        yaw: side > 0 ? Math.PI : 0,
        radius: 1.3,
        seatHeight: 0.46,
        standPosition: [x + dx, 370, z + side * 0.9],
      }));
    }),
  ),
  ...tables.flatMap(([x, z], table) =>
    [1, -1].flatMap((side) =>
      [-0.42, 0.42].map((dx) => ({
        id: `bromo-bench-${table}-${side}-${dx}`,
        benchId: `bromo-bench-${table}-${side}`,
        label: "Bangku warung · Pos Jemplang",
        position: [x + dx, 850, z + side * 0.85] as [number, number, number],
        yaw: side > 0 ? Math.PI : 0,
        radius: 1.1,
        seatHeight: 0.46,
        standPosition: [x + dx, 850, z + side * 1.75] as [number, number, number],
      })),
    ),
  ),
  ...roadside,
];

export const isBromoSeat = (id: string | null | undefined) =>
  !!id &&
  (id.startsWith("bromo-bench-") ||
    id.startsWith("bench-jalan-") ||
    /^camp-.*-(left|right)$/.test(id));

/** Food stalls. WorldBromo::STALLS on the server holds the same spots and prices. */
const mi = {
  meal: "EatNoodles" as const,
  label: "Mi & teh",
  description: "Mi rebus dan segelas teh jahe hangat.",
  price: 20000,
  toast: "Mi rebus dan teh jahe siap!",
};
const kopi = {
  meal: "Drink" as const,
  label: "Kopi",
  description: "Kopi Tengger yang baru diseduh.",
  price: 10000,
  toast: "Kopi Tengger siap diminum!",
};
const jagung = {
  meal: "EatCorn" as const,
  label: "Jagung bakar & wedang",
  description: "Jagung manis pedas dan wedang jahe.",
  price: 15000,
  toast: "Jagung bakar dan wedang jahe siap!",
};
const bakso = {
  meal: "EatBakso" as const,
  label: "Bakso & teh",
  description: "Bakso kuah panas dan segelas teh.",
  price: 25000,
  toast: "Bakso dan teh hangat siap!",
};
export const stalls = [
  { id: "malang-bakso", title: "Kedai Malang", x: malangX - 3, z: malangZ + 26, ...bakso },
  {
    id: "malang-kopi",
    title: "Kedai Malang",
    x: malangX + 3,
    z: malangZ + 26,
    ...kopi,
    description: "Kopi hitam hangat.",
    toast: "Kopi siap diminum!",
  },
  { id: "warung", title: "Warung Jemplang", x: -8539, z: postZ + 3.5, ...mi },
  { id: "kopi", title: "Kopi Tengger", x: -8526, z: postZ + 3.5, ...kopi },
  { id: "kawah-1", title: "Warung Kawah", x: -4912, z: -6369, ...mi },
  { id: "kawah-2", title: "Kopi Kawah", x: -4900, z: -6369, ...kopi },
  { id: "kawah-3", title: "Warung Kawah", x: -4888, z: -6369, ...mi },
  { id: "penanjakan", title: "Kopi Penanjakan", x: -5634.8, z: -9662, ...kopi },
  {
    id: "kuda",
    title: "Naik Kuda Bromo",
    x: -4953.5,
    z: -6353,
    label: "Dituntun sampai kaki tangga kawah",
    price: 50000,
    toast: "Pegangan, ya. Kudanya jalan pelan-pelan!",
  },
  {
    id: "kuda-turun",
    title: "Turun ke Parkir Kawah",
    ...stairsGuide,
    label: "Dituntun kembali ke Parkir Kawah",
    price: 50000,
    toast: "Pegangan, ya. Kita turun ke Parkir Kawah!",
  },
  { id: "savana-mi", title: "Warung Savana", ...trackStalls[0]!.front, ...mi },
  { id: "savana-kopi", title: "Kopi Savana", ...trackStalls[1]!.front, ...kopi },
  { id: "savana-jagung", title: "Jagung Bakar Savana", ...trackStalls[2]!.front, ...jagung },
  { id: "savana-bakso", title: "Bakso Teletubbies", ...trackStalls[3]!.front, ...bakso },
  { id: "lereng", title: "Kopi Lereng Savana", ...trackStalls[4]!.front, ...kopi },
  { id: "berbisik", title: "Warung Pasir Berbisik", ...trackStalls[5]!.front, ...jagung },
  { id: "lautan", title: "Bakso Lautan Pasir", ...trackStalls[6]!.front, ...bakso },
];

export type Stall = (typeof stalls)[number];
export const horseStall = stalls.find((s) => s.id === "kuda")!;
export const returnHorseStall = stalls.find((s) => s.id === "kuda-turun")!;

/** Rental choices, all the same price. WorldBromo::COLORS on the server lists the same paints. */
export const rentals: { name: string; paint: string; top: JeepTop; roof: string }[] = [
  { name: "Hitam", paint: "#22272d", top: "open", roof: "Terbuka" },
  { name: "Merah", paint: "#c8321f", top: "hard", roof: "Hardtop" },
  { name: "Biru", paint: "#2c62a8", top: "soft", roof: "Kanvas" },
  { name: "Hijau", paint: "#3b7d4b", top: "rack", roof: "Rak barang" },
  { name: "Kuning", paint: "#e5ab27", top: "open", roof: "Terbuka" },
  { name: "Putih", paint: "#e6e1d3", top: "hard", roof: "Hardtop" },
];
export const rental = (paint?: string | null) =>
  rentals.find((r) => r.paint === paint) ?? rentals[0]!;

/** Roof on the shared Rubicon body. */
export type JeepTop = "hard" | "soft" | "open" | "rack";
const jeepTops: JeepTop[] = ["hard", "soft", "open", "rack"];
export const jeepPaints = [
  "#e6e1d3",
  "#d8402a",
  "#2c62a8",
  "#3b7d4b",
  "#e5ab27",
  "#22272d",
  "#8f9699",
  "#4fa5a2",
  "#df7327",
  "#7a4c9c",
  "#b98a58",
];
export type Jeep = { top: JeepTop; paint: string };
/** Steps that share no factor with either list, so neighbours always differ. */
export const jeepLook = (i: number): Jeep => ({
  top: jeepTops[(i * 3 + Math.floor(i / 4)) % 4]!,
  paint: jeepPaints[(i * 7) % jeepPaints.length]!,
});
export const parked: (Jeep & { x: number; z: number; yaw: number })[] = (() => {
  const rows: [x: number, z: number, yaw: number][] = [];
  const row = (n: number, x: number, z: number, dx: number, dz: number, yaw: number) => {
    for (let i = 0; i < n; i++) rows.push([x + dx * i, z + dz * i, yaw + 0.05 * Math.sin(i * 9)]);
  };
  // Pos Jemplang keeps its middle free for rentals and passing cars.
  row(3, -8540, -1783, 3.9, 0, Math.PI);
  row(5, -8536, -1806, 4.2, 0, 0);
  row(5, -8484, -1780, 3.9, 0, Math.PI);
  // The crater lot: two ranks and a looser group on the open sand.
  row(8, -4975, -6408, 0, 4.4, Math.PI / 2);
  row(8, -4989, -6410, 0, 4.4, -Math.PI / 2);
  row(6, -4892, -6404, 5.4, 4.6, -2.2);
  row(5, -4886, -6388, 5.8, 3.4, 0.9);
  // Lay-bys beside the sand road, always leaving bays for players.
  const bay = (stop: StopName, from: number, n: number, across = 13) => {
    for (let i = 0; i < n; i++) {
      const [x, z, yaw] = spot(stop, from + i * 4.2, across + 0.5 * Math.sin(i * 5));
      rows.push([x, z, yaw + (i % 3 ? 0 : Math.PI) + 0.06 * Math.sin(i * 9)]);
    }
  };
  bay("kemah", -48, 8);
  bay("kemah", 40, 3);
  bay("savana", -20, 4);
  bay("berbisik", -22, 5);
  bay("berbisik", 18, 2, 16);
  bay("lautan", -24, 5);
  bay("lautan", 17, 3, 18);
  return rows
    .filter(([x, z]) => !nearRoad(x, z, 6.5))
    .map(([x, z, yaw], i) => ({ x, z, yaw, ...jeepLook(i) }));
})();

export type Person = {
  id: string;
  avatar: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  lines: string[];
  /** Height of the terrace underfoot. */
  lift?: number;
  /** Holds this pose, for example on a log by the fire. */
  pose?: "Sit" | "Wave" | "Talk";
  /** Holds a phone up to the view, or turned round for a selfie. */
  photo?: "view" | "selfie";
  /** Strolls to this point and back. */
  to?: [x: number, z: number];
};
const driver = [
  "Pegangan ya, di lautan pasir banyak gundukan.",
  "Ban dikempeskan sedikit, biar tidak selip di pasir.",
  "Kalau kabut turun, pelan saja dan jaga jarak.",
  "Jip saya umur empat puluh tahun, masih kuat nanjak.",
];
const tourist = [
  "Dingin banget! Untung bawa jaket.",
  "Dari Penanjakan katanya kelihatan Semeru.",
  "Kabutnya keren, kayak di atas awan.",
  "Foto dulu yuk, jipnya warna-warni.",
];
// The parking keeper stands a few metres away from the sign.
export const horseKeeper: Person = {
  id: "bromo-penuntun-kawah",
  avatar: "npc-mang-udin",
  name: "Penuntun kuda",
  x: -4958,
  z: -6352,
  yaw: 0.6,
  lines: ["Mau naik kuda sampai kaki tangga kawah, Kak?"],
};
const rider = [
  "Kalau mau naik kuda ke kaki tangga, berangkatnya dari Parkir Kawah, Kak.",
  "Kudanya jinak, sudah biasa di pasir.",
  "Tangganya lumayan, istirahat dulu di atas.",
];
const camper = [
  "Semalam dingin banget, untung ada api unggun.",
  "Bintangnya kelihatan jelas dari sini!",
  "Jagung bakarnya enak, coba deh.",
  "Duduk sini, hangat.",
];
const seller = ["Monggo, masih hangat semua.", "Mampir dulu, jalurnya masih panjang."];
const watchers = [
  "npc-shopper-3",
  "npc-hijab-a",
  "npc-pedestrian-2",
  "npc-shopper-1",
  "npc-hijab-b",
];
type Crowd = Omit<Person, "id" | "to" | "lift"> & {
  to?: [number, number] | undefined;
  lift?: number | undefined;
};
const sunrise = [
  "Yang berasap itu Bromo, yang berlekuk di depannya Gunung Batok.",
  "Yang paling tinggi di belakang itu Semeru!",
  "Minta tolong fotoin dong, Bromo-nya kelihatan ya.",
  "Bangun jam tiga pagi, terbayar lunas!",
  "Geser dikit, aku mau foto juga.",
  "Dingin banget! Habis ini kopi panas, yuk.",
];
/** The terrace at Penanjakan 1: a row of cameras at the wall, friends posing and people passing. */
export function sunriseCrowd(): Crowd[] {
  const faces = [
    ...watchers,
    "npc-shopper-2",
    "npc-pedestrian-1",
    "npc-ci-lia",
    "npc-ilham",
    "npc-usep",
    "npc-burhan",
    "npc-visitor-window",
    "npc-visitor-west",
    "npc-ajo",
    "npc-rizko",
  ];
  const list: Crowd[] = [];
  const add = (x: number, z: number, yaw: number, more: Partial<Crowd> = {}) =>
    list.push({
      avatar: faces[(list.length * 4) % faces.length]!,
      name: "Wisatawan",
      x,
      z,
      yaw,
      lines: [...sunrise.slice(list.length % 6), ...sunrise.slice(0, list.length % 6)],
      ...more,
    });
  const view = { photo: "view" } as const,
    selfie = { photo: "selfie" } as const;
  // Facing the volcanoes from the wall; a selfie turns its back to them.
  add(-5610.4, -9628.7, -0.2, view);
  add(-5608.7, -9627.5, -0.9);
  add(-5606.2, -9625.3, 0, view);
  add(-5604.3, -9624, Math.PI + 0.2, selfie);
  add(-5601.8, -9623.4, -0.1, view);
  add(-5600.6, -9623.3, -1.12, { pose: "Talk" });
  add(-5598, -9622.6, 0, view);
  add(-5595.4, -9622.7, Math.PI - 0.2, selfie);
  add(-5593.2, -9623.3, -0.1, view);
  add(-5591.9, -9623.8, 1.04);
  add(-5589.4, -9624.6, 0, view);
  // Friends taking turns in front of the lens.
  for (const [x, z] of [
    [-5605, -9629.6],
    [-5595, -9629.2],
  ] as const) {
    add(x, z, Math.PI, { pose: "Wave" });
    add(x + 0.2, z - 2.7, 0, view);
  }
  add(-5588.6, -9632.6, 1.2);
  add(-5587.4, -9632.1, -1.9);
  // Strolling along the terrace, to the stalls and back to the jeeps.
  for (const [x, z, u, v] of [
    [-5613, -9636.8, -5582, -9637],
    [-5584.5, -9635.6, -5611, -9635.2],
    [-5608, -9626.9, -5590, -9626.6],
    [-5611, -9640.5, -5631.6, -9657],
    [-5599.5, -9641.5, -5631.5, -9668],
    [-5619, -9634, -5621, -9660],
  ] as const)
    add(x, z, 0, { to: [u, v] });
  return list;
}
/** Sellers, campers, drivers and walkers at the stops along the sand road. */
function roadsidePeople(): Crowd[] {
  const faces = [...watchers, "npc-shopper-2", "npc-pedestrian-1", "npc-hijab-a"];
  const list: Crowd[] = [];
  const face = () => faces[(list.length * 3) % faces.length]!;
  const stand = (
    stop: StopName,
    along: number,
    across: number,
    turn: number,
    lines: string[],
    avatar = face(),
    name = "Wisatawan",
  ) => {
    const [x, z, yaw] = spot(stop, along, across);
    list.push({ avatar, name, x, z, yaw: yaw + turn, lines });
  };
  const stroll = (stop: StopName, from: [number, number], to: [number, number]) => {
    const [x, z] = spot(stop, ...from),
      [u, v] = spot(stop, ...to);
    list.push({ avatar: face(), name: "Wisatawan", x, z, yaw: 0, lines: tourist, to: [u, v] });
  };
  const sellers = ["npc-bu-sri", "npc-mang-udin", "npc-tukang", "npc-store-staff"];
  trackStalls.forEach(({ x, z, yaw }, i) =>
    list.push({
      avatar: sellers[i % 4]!,
      name: "Penjual",
      x: x - 0.5 * Math.sin(yaw),
      z: z - 0.5 * Math.cos(yaw),
      yaw,
      lines: seller,
    }),
  );
  for (const { at, yaw, npc } of logs) {
    if (!npc) continue;
    for (const dx of [-0.55, 0.55]) {
      const [x, , z] = at(2.1, dx);
      list.push({
        avatar: face(),
        name: "Anak kemah",
        x,
        z,
        yaw,
        lines: camper,
        lift: 0.14,
        pose: "Sit",
      });
    }
  }
  stand("kemah", -33, 17.5, 0.5, driver, "npc-bang-jali", "Sopir jip");
  stand("kemah", -31.6, 18, -2, driver, "npc-pak-darman", "Sopir jip");
  stand("kemah", 16, 17.5, 1.4, tourist);
  stand("kemah", 17.4, 17.6, -1.5, tourist);
  stand("kemah", 36, 30, 2.2, camper);
  stroll("kemah", [-40, 22], [-2, 22]);
  stroll("kemah", [2, 33], [34, 33]);
  stroll("kemah", [-8, 18], [-8, 52]);
  stroll("kemah", [24, 58], [-30, 60]);
  stand("savana", -8, 18, 0.4, driver, "npc-pak-darman", "Sopir jip");
  stand("savana", 13, 15, -0.6, tourist);
  stroll("savana", [-16, 24], [2, 24]);
  stand("berbisik", -9, 18, 0.3, driver, "npc-bang-jali", "Sopir jip");
  stand("berbisik", 12, 13, 1.5, tourist);
  stand("berbisik", 13.3, 13.2, -1.5, tourist);
  stroll("berbisik", [-20, 26], [14, 30]);
  stand("lautan", -10, 19, 0.2, rider, "npc-mang-udin", "Penuntun kuda");
  stand("lautan", 12, 13, -0.8, tourist);
  stroll("lautan", [-24, 28], [20, 26]);
  stroll("lautan", [26, 34], [-12, 40]);
  return list;
}
export const people: Person[] = (
  [
    // Keepers stand on a step behind their counters.
    [
      "npc-bu-sri",
      "Bu Sri",
      -8538.4,
      -1836.9,
      0,
      ["Mi rebusnya baru diangkat, masih panas."],
      undefined,
      0.45,
    ],
    [
      "npc-mang-udin",
      "Mang Udin",
      -8525.4,
      -1836.9,
      0,
      ["Kopi Tengger, dipetik dari lereng sini."],
      undefined,
      0.45,
    ],
    [
      "npc-store-staff",
      "Petugas loket",
      -8513,
      -1836.9,
      0,
      ["Sewa jip di sini. Satu jip muat enam orang."],
      undefined,
      0.45,
    ],
    [
      "npc-satpam",
      "Petugas pos",
      -8485,
      -1833.2,
      0.3,
      [
        "Mau ke Jakarta? Turun di pos ini, kembalikan jip kalau menyewa, lalu pilih Pulang.",
        "Kalau bawa kendaraan pribadi, ikuti jalan Malang ke Gerbang Tol Pakis.",
        "Jalur pasir bisa dilewati jip, Reptil, dan Trail MX.",
      ],
    ],
    // Drivers beside their jeeps and travellers around Pos Jemplang.
    ["npc-bang-jali", "Sopir jip", -8537.9, -1787, 0.4, driver],
    ["npc-pak-darman", "Sopir jip", -8534.2, -1786.8, -0.5, driver],
    ["npc-shopper-1", "Wisatawan", -8536, -1798, 1.4, tourist],
    ["npc-shopper-2", "Wisatawan", -8534.6, -1797.7, -1.6, tourist],
    ["npc-hijab-a", "Wisatawan", -8520, -1826, 0, tourist, [-8536, -1826]],
    ["npc-pedestrian-1", "Wisatawan", -8496, -1824, 0, tourist, [-8496, -1819]],
    ["npc-tukang", "Montir", -8480.1, -1776.6, 2.8, driver],
    // Parkir Kawah.
    ["npc-bang-jali", "Sopir jip", -4971.6, -6401.6, 1.2, driver],
    ["npc-pak-darman", "Sopir jip", -4971.4, -6384, 1.7, driver],
    ["npc-shopper-3", "Wisatawan", -4962, -6396, 2, tourist],
    ["npc-hijab-b", "Wisatawan", -4960.7, -6396.6, -1.2, tourist],
    ["npc-pedestrian-2", "Wisatawan", -4910, -6374, 0, tourist, [-4938, -6374]],
    ["npc-shopper-1", "Wisatawan", -4888, -6396, 0, tourist, [-4904, -6375]],
    ["npc-shopper-2", "Wisatawan", -4965, -6372, 0, tourist, [-4963, -6404]],
    // Kaki tangga, bibir kawah, dan Pura Poten.
    [
      "npc-mang-udin",
      "Penuntun kuda",
      returnHorseStall.x,
      returnHorseStall.z,
      0.8,
      ["Mau turun ke Parkir Kawah dengan kuda, Kak?"],
    ],
    ["npc-shopper-3", "Wisatawan", -5441, -5715, 0.2, tourist],
    ["npc-pedestrian-1", "Wisatawan", -5402, -5704, 0.1, tourist],
    ["npc-hijab-b", "Wisatawan", -5246, -6461, -1.5, tourist],
    ["npc-shopper-2", "Wisatawan", -5243, -6470, -1.2, tourist],
    // Menunggu matahari terbit di tribun Penanjakan.
    ...Array.from({ length: 8 }, (_, i) => {
      const { z, lift } = tribuneRow((i * 2) % 5);
      return [
        watchers[i % 5]!,
        "Wisatawan",
        -5594.8 + i * 2.4,
        z,
        0.2 * Math.sin(i * 7),
        tourist,
        undefined,
        lift,
      ];
    }),
  ] as [string, string, number, number, number, string[], [number, number]?, number?][]
)
  .map(([avatar, name, x, z, yaw, lines, to, lift]): Crowd => ({
    avatar,
    name,
    x,
    z,
    yaw,
    lines,
    to,
    lift,
  }))
  .concat(roadsidePeople(), sunriseCrowd())
  .map(({ avatar, name, x, z, yaw, lines, to, lift, pose, photo }: Crowd, i) => ({
    id: `bromo-${i}`,
    avatar,
    name,
    x,
    z,
    yaw,
    lines,
    ...(to && { to }),
    ...(lift && { lift }),
    ...(pose && { pose }),
    ...(photo && { photo }),
  }));
people.push(horseKeeper);

export const horseRoutes = [
  { stall: horseStall, keeper: horseKeeper, origin: "Parkir Kawah", downhill: false },
  {
    stall: returnHorseStall,
    keeper: people.find((p) => p.x === returnHorseStall.x && p.z === returnHorseStall.z)!,
    origin: "Kaki tangga kawah",
    downhill: true,
  },
] as const;

/** Where a person is now. Strollers rest for six seconds at either end. */
export function personAt(p: Person, seconds: number) {
  if (!p.to) return { x: p.x, z: p.z, yaw: p.yaw, speed: 0 };
  const length = Math.hypot(p.to[0] - p.x, p.to[1] - p.z),
    leg = length / 1.1 + 6;
  const t = seconds % (leg * 2),
    back = t >= leg;
  const done = Math.min(1, ((t % leg) * 1.1) / length),
    along = back ? 1 - done : done;
  return {
    x: p.x + (p.to[0] - p.x) * along,
    z: p.z + (p.to[1] - p.z) * along,
    yaw: Math.atan2(p.to[0] - p.x, p.to[1] - p.z) + (back ? Math.PI : 0),
    speed: done < 1 ? 1.1 : 0,
  };
}
export const positions = new Map<string, { x: number; z: number }>();
export const personHeight = (p: Person, x: number, z: number) =>
  onTerrace(x, z) ? TERRACE_Y : elevation(x, z) + (p.lift ?? 0);

// Gun maps fought on foot. Metres, Y up, boxes stand on the ground. Every collider is placed twice,
// turned half way round the centre, so neither team gets the better side. kind picks the scenery.
const STEP = 0.4;
function layout(id, wall, depth, side, build) {
  const boxes = [];
  const one = (x, z, w, d, h, kind) => boxes.push({ x, z, w, d, h, kind });
  /** `other` dresses the opposite copy differently. The collider stays the same. */
  const pair = (x, z, w, d, h, kind, other = kind) => {
    one(x, z, w, d, h, kind);
    one(-x, -z, w, d, h, other);
  };
  /** Stairs up to a deck of height h. They start at x, z and climb towards dx, dz. */
  const stairs = (x, z, dx, dz, width, h, kind) => {
    for (let i = 1; i * STEP < h - 0.01; i++) {
      const far = i - 0.5;
      pair(x + dx * far, z + dz * far, dx ? 1 : width, dz ? 1 : width, i * STEP, kind);
    }
  };
  /** Hangs in the air between two heights. */
  const raised = (x, z, w, d, from, h, kind) => boxes.push({ x, z, w, d, h, kind, from });
  build({ one, pair, stairs, raised });
  return {
    id,
    wall,
    depth,
    boxes,
    points: [
      { id: "A", x: -side, z: 0 },
      { id: "B", x: 0, z: 0 },
      { id: "C", x: side, z: 0 },
    ],
  };
}

const downtown = layout("downtown", 36, 48, 25, ({ pair, stairs }) => {
  // City blocks split three streets. The alleys between them are the rotations.
  pair(-12.5, 13, 9, 10, 9, "office", "shop");
  pair(-12.5, 29, 9, 12, 11, "shop", "office");
  pair(12.5, 14, 9, 8, 7, "shop", "office");
  pair(12.5, 30, 9, 14, 10, "office", "shop");
  pair(-33.5, 25, 5, 18, 8, "office", "shop");
  pair(33.5, 28.5, 5, 11, 9, "shop", "office");
  // The gate keeps the first seconds out of a sniper's sight.
  pair(0, 39, 12, 1, 4, "gate");
  pair(-23, 38.5, 7, 1, 4, "gate");
  pair(25, 38.5, 7, 1, 4, "gate");
  // Main street: a bus, stalled cars and a police line.
  pair(-4.6, 9.5, 2.6, 8, 3.2, "bus");
  pair(4.4, 17, 2, 4.4, 1.3, "car");
  pair(-3, 23, 4.4, 2, 1.3, "car");
  pair(3.2, 29, 5, 0.8, 1.1, "barrier");
  pair(4.8, 8, 3, 0.8, 1.1, "barrier");
  // West and east streets.
  pair(-22, 9, 2, 4.4, 1.3, "car");
  pair(-28.5, 14, 4.4, 2, 1.3, "car");
  pair(-21, 19.5, 3, 3, 3.2, "kiosk");
  pair(-25.5, 29, 5, 0.8, 1.1, "barrier");
  pair(21.5, 10, 3, 3, 3.2, "kiosk");
  pair(27, 19, 2, 4.4, 1.3, "car");
  pair(22, 28, 4.4, 2, 1.3, "car");
  pair(-31, 5, 3, 0.8, 1.1, "barrier");
  // A raised station entrance watches the outer site.
  pair(32.5, 13, 7, 6, 2.4, "deck");
  stairs(32.5, 21, 0, -1, 3, 2.4, "stair");
  pair(29.3, 13, 0.5, 6, 3.3, "rail");
});

const redrock = layout("redrock", 38, 52, 26, ({ pair, stairs, raised }) => {
  // Open training bays. The long way around still follows the canyon rim.
  for (const [x, z, w, d] of [
    [-12, 14, 12, 13],
    [12, 17, 10, 11],
  ]) {
    for (const s of [-1, 1]) {
      const side = x + (s * (w - 1.4)) / 2;
      const end = z + (s * (d - 1.4)) / 2;
      for (const t of [-1, 1]) {
        pair(side, z + (t * (d - 1.4)) / 2, 1.4, 1.4, 6.8, "pier");
        raised(t * x, t * end, w - 2.8, 1, 3.7, s * x < 0 ? 6.5 : 4.4, "lintel");
        raised(t * side, t * z, 1, d - 2.8, 6, 6.7, "lintel");
      }
      // Opposite gaps at the two ends and a low return with a view across the lane.
      pair(x + s * 2, end, w - 6.8, 0.8, 3.7, "masonry");
      pair(side, z - s * (d / 2 - 3.4), 0.8, 4, 1.2, "masonry");
    }
    pair(x, z, 1.6, 1.6, 4.4, "pier");
  }
  pair(-5, 1.5, 1.4, 1.4, 4.4, "pier");
  pair(-7.7, 1.5, 4, 0.8, 1.15, "masonry");
  pair(-10, 32, 9, 9, 8, "rock");
  pair(14, 34, 12, 8, 7, "range");
  pair(-35, 30, 6, 16, 11, "rock");
  pair(35, 20, 6, 10, 8, "rock");
  pair(0, 43, 14, 2, 5, "masonry");
  pair(-23, 43, 9, 2, 5, "masonry");
  pair(26, 43, 9, 2, 5, "masonry");
  // Fallen blocks and stranded trucks between the mesas.
  pair(-25, 28, 6, 8, 5, "rock");
  pair(-31, 13, 6, 7, 4.5, "rock");
  pair(25, 27, 5, 6, 4.5, "rock");
  pair(-1, 24, 3, 3, 1.2, "boulder");
  pair(3.6, 11, 3, 2, 1.2, "boulder");
  pair(-3.4, 8, 2, 2, 1.2, "boulder");
  pair(-1.5, 34, 4.4, 2, 1.3, "jeep");
  pair(-21.6, 17, 2, 4.4, 1.3, "jeep");
  pair(-24, 7.4, 4, 1.2, 1.1, "boulder");
  pair(22, 9, 2, 2, 1.2, "boulder");
  pair(29.5, 9, 4.4, 2, 1.3, "jeep");
  pair(21, 20, 2, 2, 6.8, "pier");
  // A ledge along the canyon wall. Climb it from the back.
  pair(35.5, 9.5, 5, 7, 2.8, "ledge");
  pair(-19, 25, 2, 2, 1.2, "boulder");
  stairs(30.7, 25, 0, -1, 2.4, 2.8, "ledge");
  pair(30.7, 16.85, 2.4, 4.3, 2.8, "ledge");
  pair(33, 13.9, 2.2, 2.2, 2.8, "ledge");
});

// Our own yard: staggered rows of freight, so no lane sees from spawn to spawn.
const crackdown = layout("crackdown", 34, 46, 23, ({ pair, stairs }) => {
  // Around the middle.
  pair(-7, 9, 2.6, 7, 2.6, "container");
  pair(6.5, 10.5, 7, 2.6, 5.2, "stack");
  pair(1.2, 6.6, 2, 2, 1.3, "crates");
  pair(0.5, 17.5, 2.6, 7, 5.2, "stack");
  pair(-6.5, 21, 7, 2.6, 2.6, "container");
  pair(-12, 15.4, 4.4, 2, 1.3, "car");
  // The west rows stand in pairs with a gap to squeeze through.
  pair(-16, 9.6, 7, 2.6, 5.2, "stack");
  pair(-29.6, 9.5, 2.6, 7, 5.2, "stack");
  pair(-19, 21, 2.6, 7, 2.6, "container");
  pair(-23.4, 22, 2.6, 7, 2.6, "container");
  pair(-30, 20.4, 7, 2.6, 2.6, "container");
  pair(-23, 15, 3, 2, 1.3, "crates");
  pair(-12, 29, 2.6, 7, 5.2, "stack");
  pair(-23, 32, 7, 2.6, 2.6, "container");
  // The east side has the loading dock and longer views.
  pair(16.4, 9, 2.6, 7, 2.6, "container");
  pair(25, 7.6, 4.4, 2, 1.3, "jeep");
  pair(10.6, 21, 2.6, 7, 2.6, "container");
  pair(18.5, 19.6, 7, 2.6, 5.2, "stack");
  pair(31, 12, 5, 6, 2.4, "deck");
  stairs(31, 20, 0, -1, 3, 2.4, "stair");
  pair(24.6, 26.6, 2.6, 7, 2.6, "container");
  pair(14, 28.6, 3, 3, 1.3, "crates");
  pair(5, 27, 4, 0.8, 1.1, "barrier");
  pair(31.4, 30, 2.6, 7, 5.2, "stack");
  // Freight across the lanes ends every line of sight into a spawn.
  pair(-1, 35, 7, 2.6, 2.6, "container");
  pair(12.5, 36, 7, 2.6, 2.6, "container");
  pair(-14, 37.4, 4, 0.8, 1.1, "barrier");
  pair(-28, 38.6, 7, 2.6, 5.2, "stack");
  pair(24, 38, 4, 0.8, 1.1, "barrier");
});

// The archipelago is painted on the floor, west behind the blue team and Papua behind the red one.
// Landmarks stand where they belong, so each half has its own houses on equal colliders.
const nusantara = layout("nusantara", 36, 50, 25, ({ one, pair, stairs }) => {
  one(0, 0, 1.6, 1.6, 0.4, "monas");
  pair(-13, 15, 8, 9, 6, "gadang", "tongkonan");
  pair(12, 20, 9, 8, 6, "joglo", "honai");
  pair(-14, 31, 9, 8, 6, "melayu", "honai");
  pair(13, 35, 8, 7, 6, "gadang", "tongkonan");
  pair(-33, 24, 6, 10, 7, "hill");
  pair(33, 28, 6, 12, 8, "hill");
  pair(0, 41, 13, 1.4, 4, "gapura");
  pair(-24, 41, 8, 1.4, 4, "gapura");
  pair(25, 42, 8, 1.4, 4, "gapura");
  // Stepped temple, climbable from two sides.
  pair(-24, 14, 8, 8, 0.4, "candi");
  pair(-24, 14, 6, 6, 0.8, "candi");
  pair(-24, 14, 4, 4, 1.2, "candi");
  pair(-24, 14, 1.6, 1.6, 2.6, "stupa");
  pair(22.5, 13, 5, 5, 4.5, "keong");
  pair(-3.8, 9, 5, 1.6, 1.2, "perahu");
  pair(4.4, 13, 1.6, 5, 1.2, "perahu");
  pair(-2.4, 21, 3, 3, 1.3, "crates");
  pair(3.4, 29, 5, 0.9, 1.1, "barrier");
  pair(-4, 33, 1.6, 5, 1.2, "perahu");
  pair(29, 8.6, 4, 0.9, 1.1, "barrier");
  pair(-30.6, 6, 4, 0.9, 1.1, "barrier");
  pair(22, 25, 1.6, 5, 1.2, "perahu");
  pair(-23, 31, 5, 1.6, 1.2, "perahu");
  // Highland with a view over the straits.
  pair(33, 17, 6, 6, 2.4, "deck");
  stairs(25, 17, 1, 0, 3, 2.4, "stair");
});

/** A house: rooms cut out of one solid block, in whole metres. Its two bases differ, so teams swap. */
function house(id, wall, depth, rooms, points, spawns, build, h = 7) {
  const open = (x, z) => rooms.some(([, a, b, c, d]) => x >= a && x < c && z >= b && z < d);
  const boxes = [],
    taken = new Set();
  const free = (x, z) => x < wall && z < depth && !open(x, z) && !taken.has(x + "," + z);
  for (let z = -depth; z < depth; z++)
    for (let x = -wall; x < wall; x++) {
      if (!free(x, z)) continue;
      let w = 1,
        d = 1;
      while (free(x + w, z)) w++;
      const row = (n) => Array.from({ length: w }, (_, i) => free(x + i, n)).every(Boolean);
      while (row(z + d)) d++;
      for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) taken.add(x + i + "," + (z + k));
      boxes.push({ x: x + w / 2, z: z + d / 2, w, d, h, kind: "wall" });
    }
  const one = (x, z, w, d, h, kind) => boxes.push({ x, z, w, d, h, kind });
  const stairs = (x, z, dx, dz, width, h, kind) => {
    for (let i = 1; i * STEP < h - 0.01; i++) {
      const far = i - 0.5;
      one(x + dx * far, z + dz * far, dx ? 1 : width, dz ? 1 : width, i * STEP, kind);
    }
  };
  const raised = (x, z, w, d, from, h, kind) => boxes.push({ x, z, w, d, h, kind, from });
  build({ one, stairs, raised });
  return { id, wall, depth, boxes, points, spawns, rooms, indoor: true };
}

const FLOOR = 3.2;

// A grand house with a library. Defenders start at the south, right beside site A. Attackers come
// from the north: west through the library halls, or east down the big corridor to site B.
const luxville = house(
  "luxville",
  46,
  30,
  [
    ["red", -10, -29, 22, -21],
    ["hall", -14, -21, 0, -8],
    ["hall", -26, -20, -14, -15],
    ["hall", -26, -12, -14, -8],
    ["library", -45, -22, -26, -8],
    ["hall", -40, -8, -6, -1],
    ["west", -40, -1, -34, 19],
    ["west", -34, 1, -17, 6],
    ["door", -25, -1, -20, 1],
    ["west", -23, 6, -17, 19],
    ["west", -34, 14, -23, 19],
    ["site", -17, 10, 4, 19],
    ["site", -6, 6, 4, 10],
    ["blue", -23, 21, 14, 29],
    ["door", -22, 19, -18, 21],
    ["door", -10, 19, -4, 21],
    ["site", 4, 12, 6, 16],
    ["mid", 6, 2, 14, 21],
    ["door", 14, 4, 17, 9],
    ["blue", 14, 24, 25, 29],
    ["bed", 20, 17, 25, 24],
    ["bed", 14, 13, 30, 17],
    ["mid", 17, 3, 34, 11],
    ["door", 26, 11, 29, 13],
    ["east", 34, -28, 45, 15],
    ["east", 22, -27, 34, -22],
    ["vault", 4, -19, 31, 0],
    ["door", 31, -11, 34, -7],
    ["door", 8, 0, 12, 2],
    ["door", 22, 0, 27, 3],
  ],
  [
    { id: "A", x: -10, z: 14.5 },
    { id: "B", x: 10, z: 11 },
    { id: "C", x: 17.5, z: -8.5 },
  ],
  // Defenders first.
  [
    { x: -4, z: 27, yaw: 0 },
    { x: 6, z: -27, yaw: Math.PI },
  ],
  ({ one, stairs, raised }) => {
    // Bases and the halls between them.
    one(-3, -24, 5, 1.2, 1.2, "desk");
    one(14, -24, 2, 2, 1.3, "crates");
    one(-7, -13, 2, 2, 3.2, "statue");
    one(-12, -18, 1.2, 3, 1, "sofa");
    one(-15, -5, 1.2, 3, 1, "sofa");
    one(-29, -4.5, 2, 2, 1.3, "crates");
    one(-31, -15, 1.2, 7, 2.4, "shelf");
    one(-35.5, -15, 1.2, 7, 2.4, "shelf");
    one(-40, -15, 1.2, 7, 2.4, "shelf");
    one(-37, 8, 1.2, 3, 1.2, "desk");
    one(-28, 16.5, 3, 1.2, 1, "sofa");
    one(-20, 11, 2, 2, 3.2, "statue");
    one(-14.5, 11, 3, 1.2, 1.2, "desk");
    one(-0.75, 16.5, 3, 2, 1.3, "piano");
    // A balcony runs from the piano stairs to mid, above the existing passage.
    one(-1, 8, 10, 4, FLOOR, "stage");
    stairs(-4.5, 17, 0, -1, 3, FLOOR, "stair");
    raised(0.5, 11, 7, 2, 2.8, FLOOR, "walk");
    raised(5.5, 13.5, 17, 3, 2.8, FLOOR, "walk");
    one(-2.8, 12.5, 0.4, 5, FLOOR + 0.9, "rail");
    raised(4, 14.9, 14, 0.2, FLOOR, FLOOR + 0.9, "banister");
    raised(10, 12.1, 8, 0.2, FLOOR, FLOOR + 0.9, "banister");
    stairs(12.5, 22, 0, -1, 3, FLOOR, "stair");
    one(-5, 24, 7, 1.2, 1.2, "desk");
    one(-15, 25, 1.4, 1.4, 7, "pillar");
    one(8, 25, 1.4, 1.4, 7, "pillar");
    one(10, 18, 2, 2, 3.2, "statue");
    one(13.4, 6, 1.2, 3, 1, "sofa");
    one(28, 15.8, 3, 2.4, 0.9, "bed");
    one(20, 7, 1.2, 4, 2.4, "shelf");
    one(29, 7, 1.2, 4, 2.4, "shelf");
    // The big corridor, with a railed gallery that looks into the vault.
    one(37, -17, 2, 2, 1.3, "crates");
    one(39, 8, 2, 2, 3.2, "statue");
    one(43, -8, 4, 12, 2.4, "deck");
    stairs(43, 3, 0, -1, 4, 2.4, "stair");
    one(41.2, -12, 0.4, 4, 3.3, "rail");
    one(41.2, -4, 0.4, 4, 3.3, "rail");
    // Site B stands between bookcases, under a gallery with stairs on both ends.
    for (const x of [12.5, 22.5]) for (const z of [-12, -5]) one(x, z, 1.2, 4, 2.4, "shelf");
    one(17.5, -17.5, 15, 3, 2.4, "deck");
    stairs(5, -17.5, 1, 0, 3, 2.4, "stair");
    stairs(30, -17.5, -1, 0, 3, 2.4, "stair");
    one(17.5, -2.5, 4, 1.2, 1, "sofa");
    one(7, -8.5, 1.2, 3, 1.2, "desk");
    one(28, -4, 2, 2, 1.3, "crates");
  },
);

// A library on two floors, for quick fights only. Galleries run along both sides and a bridge
// joins them, so people fight above and below each other.
const burninghall = {
  ...layout("burninghall", 22, 30, 13, ({ pair, stairs, raised }) => {
    // Upstairs: both galleries, the bridge, and a wider spot on either side of it.
    raised(-19.5, 0, 5, 60, 2.9, FLOOR, "walk");
    raised(19.5, 0, 5, 60, 2.9, FLOOR, "walk");
    raised(0, 0, 34, 4, 2.9, FLOOR, "walk");
    const twice = (x, z, w, d, from, h, kind) => {
      raised(x, z, w, d, from, h, kind);
      raised(-x, -z, w, d, from, h, kind);
    };
    twice(-6, 3.5, 6, 3, 2.9, FLOOR, "walk");
    const bar = (x, z, w, d) => twice(x, z, w, d, FLOOR, FLOOR + 0.9, "banister");
    bar(-12.95, 2.05, 8.1, 0.2);
    bar(6.95, 2.05, 20.1, 0.2);
    bar(-6, 5.05, 6.2, 0.2);
    bar(-9.05, 3.55, 0.2, 2.8);
    bar(-2.95, 3.55, 0.2, 2.8);
    bar(-16.95, 14, 0.2, 24);
    bar(16.95, 7, 0.2, 10);
    bar(16.95, 23, 0.2, 14);
    twice(-21.2, 10, 1.2, 4, FLOOR, FLOOR + 1.4, "shelf");
    twice(18, 21, 1.2, 3, FLOOR, FLOOR + 1.4, "shelf");
    // One way up behind the wall of each base, one from the hall.
    stairs(-10, 28, -1, 0, 3, FLOOR, "stair");
    stairs(10, 14, 1, 0, 3, FLOOR, "stair");
    pair(0, 24, 8, 1, 10, "wall");
    pair(-13.5, 24, 7, 1, 10, "wall");
    pair(13.5, 24, 7, 1, 10, "wall");
    // What carries the upper floor.
    pair(-8.5, 0, 1.2, 1.2, 2.9, "post");
    for (const x of [-17.4, 17.4]) for (const z of [8.5, 18]) pair(x, z, 1, 1, 2.9, "post");
    // Low bookcases down in the hall, with the tables between them.
    pair(-11, 9, 1.2, 5, 1.6, "shelf");
    pair(-4.5, 11, 5, 1.2, 1.6, "shelf");
    pair(3, 9.5, 1.2, 5, 1.6, "shelf");
    pair(8, 7.5, 4, 1.2, 1.6, "shelf");
    pair(-9.5, 17.5, 1.2, 5, 2.4, "shelf");
    pair(0, 18, 6, 1.2, 1.6, "shelf");
    pair(9, 19.5, 4, 1.2, 1.6, "shelf");
    pair(-3.5, 14.8, 3, 1.4, 1, "desk");
    pair(-20.4, 6.5, 1.4, 3, 1, "desk");
    pair(20.4, 13, 1.4, 3, 1, "desk");
    pair(-20.8, 20, 1.2, 4, 2.4, "shelf");
  }),
  indoor: true,
};

// Old streets with cafes in between. Defenders hold the middle of the north, between both sites.
// Attackers leave the long south street through the yard, the junk stairs or the corner cafe.
const oldtown = house(
  "oldtown",
  49,
  33,
  [
    ["street", -25, 24, 22, 32],
    ["street", -21, 16, -16, 24],
    ["street", -28, 17, -21, 20],
    ["street", -28, 13, -25, 17],
    ["street", -28, 6, -16, 13],
    ["door", -24, 5, -21, 6],
    ["cafe", -28, 0, -16, 5],
    ["door", -26, -1, -23, 0],
    ["street", -32, -5, -18, -1],
    ["street", -32, -21, -29, -5],
    ["street", -36, -27, -4, -21],
    ["street", -23, -21, -11, -20],
    ["street", -28, -20, -11, -13],
    ["door", -26, -13, -22, -12],
    ["shop", -28, -12, -17, -6],
    ["door", -27, -6, -24, -5],
    ["door", -17, -11, -16, -9],
    ["street", -16, -14, 1, -9],
    ["door", -16, 2, -15, 4],
    ["street", -15, 1, -7, 5],
    ["street", -14, -3, 1, 1],
    ["street", -3, 1, 1, 6],
    ["door", -4, -9, -1, -8],
    ["shop", -7, -8, 1, -4],
    ["door", -4, -4, -1, -3],
    ["street", -4, 6, 13, 13],
    ["street", -4, 13, 1, 24],
    ["street", 1, 20, 8, 24],
    ["street", 8, 13, 20, 24],
    ["street", 1, -19, 11, -9],
    ["street", 11, -13, 12, -9],
    ["street", 12, -13, 16, -1],
    ["door", 11, -4, 12, -2],
    ["shop", 2, -3, 11, 5],
    ["door", 4, 5, 7, 6],
    ["cafe", 14, 3, 25, 11],
    ["door", 15, 11, 18, 13],
    ["door", 25, 5, 26, 7],
    ["street", 16, -13, 35, -9],
    ["street", 29, -9, 35, 2],
    ["street", 23, -2, 29, 2],
    ["street", 26, 2, 30, 9],
    ["door", 30, 6, 31, 8],
    ["cafe", 31, 3, 40, 9],
    ["door", 36, 2, 39, 3],
    ["street", 35, -2, 48, 2],
    ["street", 12, -23, 35, -15],
    ["street", 12, -15, 16, -13],
    ["street", 23, -15, 28, -13],
    ["street", 25, -27, 35, -23],
    ["street", 30, -32, 42, -27],
    ["street", 38, -27, 42, -2],
  ],
  [
    { id: "A", x: -19.5, z: -16.5 },
    { id: "B", x: 5, z: 9.5 },
    { id: "C", x: 23, z: -19 },
  ],
  // Defenders first.
  [
    { x: 6, z: -15, yaw: Math.PI },
    { x: -12, z: 27, yaw: 0 },
  ],
  ({ one, stairs }) => {
    // The south street and its three ways out.
    one(-13, 29.5, 4.4, 2, 1.3, "car");
    one(4, 26, 5, 0.8, 1.1, "barrier");
    one(15, 28.5, 2, 4.4, 1.3, "car");
    one(-3, 17, 1.6, 1.6, 1.3, "crates");
    one(17.5, 16, 3, 3, 3.2, "kiosk");
    one(-18, 9.5, 2, 2, 1.3, "crates");
    one(-25, 8, 3, 0.8, 1.1, "barrier");
    // The cafe, the truck lane and the shop behind site A.
    one(-19, 0.9, 4, 1.2, 1.2, "desk");
    one(-20.2, -4, 4.4, 2, 1.3, "car");
    one(-22, -8, 4, 1.2, 1.2, "desk");
    one(-27.4, -9.5, 1.2, 3, 2.4, "shelf");
    one(-26.5, -18.5, 2, 2, 1.3, "crates");
    one(-14, -18.5, 2, 2, 1.3, "crates");
    one(-24.5, -15, 0.8, 3, 1.1, "barrier");
    one(-27, -25.6, 4.4, 2, 1.3, "car");
    one(-10, -25.6, 8, 2.6, 3.2, "bus");
    one(-8, -10.4, 3, 0.8, 1.1, "barrier");
    one(-13.3, -2.3, 1.2, 1.2, 1.3, "crates");
    one(-6.3, -6, 1.2, 3, 2.4, "shelf");
    // The middle.
    one(10.5, 11, 2, 2, 1.3, "crates");
    one(-1, 11.2, 3, 0.8, 1.1, "barrier");
    one(6.5, -1, 4, 1.2, 1.2, "desk");
    one(10.2, 2.5, 1.2, 3, 2.4, "shelf");
    one(6, -11, 4, 0.8, 1.1, "barrier");
    // The corner cafes and the lane to site B.
    one(19.5, 4.6, 5, 1.2, 1.2, "desk");
    one(21.5, 8.6, 2, 1.2, 1, "desk");
    one(35.5, 7.4, 4, 1.2, 1.2, "desk");
    one(29, -0.4, 5, 0.8, 1.1, "barrier");
    one(33.6, -6, 2, 4.4, 1.3, "car");
    one(20, -11, 0.8, 1.6, 1.1, "barrier");
    // Site B, with a loading platform behind it.
    one(17, -20, 2, 2, 1.3, "crates");
    one(28.5, -17.5, 2, 2, 1.3, "crates");
    one(18.5, -15.8, 3, 0.8, 1.1, "barrier");
    one(27.5, -25, 5, 4, 1.2, "deck");
    stairs(32, -25, -1, 0, 3, 1.2, "stair");
    one(26.2, -26, 2, 1.6, 2.5, "crates");
    one(40.8, -16, 1.6, 1.6, 1.3, "crates");
  },
  10,
);

export const fields = {
  downtown,
  redrock,
  crackdown,
  nusantara,
  luxville,
  oldtown,
  burninghall,
};
/** `air` keeps the jet, the grapple and wall jumps. The others are fought on foot. */
export const gunMaps = [
  { id: "cawang", name: "Markas Cawang", air: true, detail: "Arena cepat dengan jet dan kait" },
  { id: "downtown", name: "Simpang Kota", detail: "Jalan kota, gang sempit dan stasiun" },
  {
    id: "redrock",
    name: "Ngarai Merah",
    detail: "Reruntuhan pusat latihan di antara tebing merah",
  },
  { id: "crackdown", name: "Depo Gurun", detail: "Lapangan peti kemas di tengah gurun" },
  { id: "nusantara", name: "Mini Indonesia", detail: "Kepulauan dengan rumah adat dan candi" },
  {
    id: "luxville",
    name: "Vila Lux",
    detail: "Rumah mewah dengan perpustakaan dan lorong sempit",
    modes: ["bomb"],
  },
  {
    id: "oldtown",
    name: "Downtown",
    detail: "Jalan kota tua, kafe dan gang belakang",
    modes: ["bomb"],
  },
  {
    id: "burninghall",
    name: "Burning Hall",
    detail: "Perpustakaan dua lantai dengan jembatan di tengah",
    modes: ["deathmatch"],
  },
];
/** Some maps are made for one mode and stay locked in the others. */
export const playable = (id, mode) =>
  gunMaps.some((v) => v.id === id && (!v.modes || v.modes.includes(mode)));

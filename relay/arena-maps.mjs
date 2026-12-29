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
  build({ one, pair, stairs });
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

const redrock = layout("redrock", 38, 52, 26, ({ pair, stairs }) => {
  // Two mesas squeeze the centre. The outer canyon runs long and straight for rifles.
  pair(-12, 14, 12, 13, 9, "rock");
  pair(12, 17, 10, 11, 7, "rock");
  pair(-10, 32, 9, 9, 8, "rock");
  pair(14, 34, 12, 8, 10, "rock");
  pair(-35, 30, 6, 16, 11, "rock");
  pair(35, 20, 6, 10, 8, "rock");
  pair(0, 43, 14, 2, 5, "rock");
  pair(-23, 43, 9, 2, 5, "rock");
  pair(26, 43, 9, 2, 5, "rock");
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
  pair(21, 20, 2, 2, 7, "rock");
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

export const fields = { downtown, redrock, crackdown, nusantara };
/** `air` keeps the jet, the grapple and wall jumps. The others are fought on foot. */
export const gunMaps = [
  { id: "cawang", name: "Markas Cawang", air: true, detail: "Arena cepat dengan jet dan kait" },
  { id: "downtown", name: "Simpang Kota", detail: "Jalan kota, gang sempit dan stasiun" },
  { id: "redrock", name: "Ngarai Merah", detail: "Ngarai berlapis, batu besar dan truk rusak" },
  { id: "crackdown", name: "Depo Gurun", detail: "Lapangan peti kemas di tengah gurun" },
  { id: "nusantara", name: "Mini Indonesia", detail: "Kepulauan dengan rumah adat dan candi" },
];

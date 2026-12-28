import type { AvatarAnimation } from "../avatar/avatar-source";
import { BELT_SPEED, displays, LEVEL, LOWER, UPPER } from "./layout.ts";
import { linePosition, REGISTERS, type Shop } from "./registers.ts";

const point = (x: number, z: number, y = 0) => ({ x, y, z });
const upstairs = (x: number, z: number) => point(x, z, LEVEL);
type Point = ReturnType<typeof point>;
type Stop = Point & { yaw?: number; action?: AvatarAnimation; wait?: number; step?: boolean };

function browse(id: string): Stop[] {
  const d = displays.find((d) => d.id === id)!;
  const at = {
    ...point(d.x + Math.sin(d.yaw) * 1.22, d.z + Math.cos(d.yaw) * 1.22, d.y),
    yaw: d.yaw + Math.PI,
  };
  return [
    { ...at, action: "Idle", wait: 1.8 },
    { ...at, action: "PickItem", wait: 1.7 },
  ];
}

const ADVANCE = 0.8,
  SERVICE = 4.6,
  SLOT = ADVANCE + SERVICE;

// Schedule each counter separately. The next customer steps forward only after the handover.
function queue(shop: Shop, rank: number): Stop[] {
  const yaw = REGISTERS[shop].front === 1 ? Math.PI : 0;
  const facing = shop === "cafe" ? Math.PI / 2 : yaw;
  const till = { ...linePosition(shop, 0), yaw };
  const line: Stop[] = [];
  for (let place = rank; place > 0; place--) {
    const spot = linePosition(shop, place);
    // Arrivals are two seconds apart. A full line advances together by one place.
    const wait = place === rank ? SLOT - 2 * rank : SERVICE;
    line.push({ ...spot, yaw: facing, action: "Idle", wait }, { ...spot, step: true });
  }
  line.push(
    { ...till, action: "Talk", wait: 1.2 },
    { ...till, action: "UsePhone", wait: 2 },
    { ...till, action: "Checkout", wait: SERVICE - 3.2 },
  );
  return line;
}

type Visit = { avatar: string; before: Stop[]; after: Stop[] };
function store(shop: Shop, phase: number, duration: number, visits: Visit[]) {
  return visits.map(({ avatar, before, after }, rank) => {
    const path = [...before, ...queue(shop, rank), ...after];
    // Finish stationary actions in place before starting the next walk.
    const stops = path.flatMap((s, i): Stop[] => {
      const next = path[(i + 1) % path.length]!;
      return s.wait && (s.x !== next.x || s.z !== next.z || s.y !== next.y)
        ? [s, point(s.x, s.z, s.y)]
        : [s];
    });
    const till = stops.findIndex((s) => s.action === "Talk");
    const handover = stops.findIndex((s) => s.action === "Checkout");
    // Fit the walk to this store's cycle without speeding up the queue or the escalators.
    let metres = 0,
      walking = duration;
    const legs = stops.map((from, i) => {
      const to = stops[(i + 1) % stops.length]!;
      const dx = to.x - from.x,
        dz = to.z - from.z;
      const length = Math.hypot(dx, dz),
        belt = from.y !== to.y;
      const seconds = from.wait ?? (from.step ? ADVANCE : belt ? length / BELT_SPEED : 0);
      if (seconds) walking -= seconds;
      else metres += length;
      return {
        from,
        to,
        start: 0,
        seconds,
        length,
        bag: shop !== "cafe" && i > handover,
        yaw: from.yaw ?? Math.atan2(dx, dz),
        action: from.action ?? (belt ? "Idle" : "Walk"),
        speed: 0,
      };
    });
    let elapsed = 0;
    for (const leg of legs) {
      leg.start = elapsed;
      if (!leg.seconds) leg.seconds = (leg.length * walking) / metres;
      if (leg.action === "Walk") leg.speed = leg.length / leg.seconds;
      elapsed += leg.seconds;
    }
    const offset = (duration + legs[till]!.start + phase - rank * SLOT) % duration;
    return { avatar: "npc-" + avatar, shop, rank, offset, duration, legs };
  });
}
export type Trip = ReturnType<typeof store>[number];

const shops = [-1, 1].flatMap((side) => {
  const west = side < 0;
  const aisle = (x: number, z: number) => point(x * side, z);
  const exit = [aisle(14.13, -7), aisle(14.18, 0)];
  return store(west ? "sports" : "everyday", west ? 0 : 15, 40, [
    {
      avatar: west ? "shopper-1" : "shopper-2",
      before: [
        ...browse(west ? "tennis" : "argyle"),
        ...browse(west ? "sprint" : "tshirt"),
        aisle(10.07, 0),
        aisle(10.07, -6.38),
      ],
      after: [
        ...exit,
        aisle(8, 0),
        aisle(5, 2.1),
        { ...aisle(3.68, 4.8), yaw: -side * Math.PI * 0.64, action: "Idle", wait: 2.8 },
        aisle(7.65, 5.6),
        aisle(8.35, 1.1),
        aisle(14.5, 1.1),
      ],
    },
    {
      avatar: west ? "ilham" : "salma",
      before: [
        ...browse(west ? "headphones" : "straw-hat"),
        aisle(10.52, 0),
        ...browse(west ? "sneakers" : "slip-on"),
      ],
      after: [...exit, aisle(8.2, -0.45), aisle(7.45, -5.6), aisle(7.35, 3.9), aisle(10.67, 4.2)],
    },
    {
      avatar: west ? "pedestrian-1" : "ableh",
      before: [
        ...browse(west ? "idol" : "royal"),
        aisle(4.5, 5.23),
        aisle(8.4, 2),
        aisle(10.59, 0),
      ],
      after: [
        ...exit,
        aisle(7.82, 0),
        aisle(4.84, 4.25),
        aisle(2.6, 5.5),
        aisle(1.8, 11.2),
        aisle(0.78, 12.8),
        aisle(0.7, 8.4),
      ],
    },
  ]);
});

const gallery = [
  upstairs(5, -18.58),
  upstairs(5, -UPPER),
  point(5, -LOWER),
  point(5, -5.5),
  point(3, -3.55),
  point(-2.85, -3.6),
  point(-5, -5.55),
  point(-5, -LOWER),
  upstairs(-5, -UPPER),
  upstairs(-5, -18),
];

function eastShop(work: boolean) {
  const aisle = (x: number, z: number) => upstairs(x, work ? -z : z);
  return store(work ? "workwear" : "accessories", work ? 10 : 19, 24, [
    {
      avatar: work ? "rizko" : "shopper-3",
      before: [...browse(work ? "beanie" : "heart-glasses"), aisle(10.7, 8.3)],
      after: [aisle(14.57, 10.95), aisle(14.44, 3), aisle(10.68, 3)],
    },
    {
      avatar: work ? "ajo" : "agus",
      before: [...browse(work ? "priest" : "cat-band"), aisle(14.48, 3.27), aisle(10.75, 3.29)],
      after: [aisle(14.7, 10.95)],
    },
  ]);
}

export const SHOPPERS = [
  ...shops,
  ...store("jewelry", 28, 42, [
    {
      avatar: "visitor-window",
      before: [
        ...browse("earrings"),
        ...browse("mini-crown"),
        upstairs(4.1, -17.28),
        upstairs(7.05, -17.28),
      ],
      after: gallery,
    },
    {
      avatar: "irman",
      before: [
        upstairs(-4, -17.12),
        upstairs(1.5, -17.12),
        ...browse("pearl-strand"),
        ...browse("star-tie"),
        upstairs(4.1, -17.28),
      ],
      after: gallery,
    },
  ]),
  ...store("salon", 6, 31, [
    {
      avatar: "visitor-west",
      before: [
        ...browse("hair:hime"),
        ...browse("hair:curtains"),
        upstairs(-14.28, 0),
        upstairs(-10.2, 0),
        upstairs(-10.2, 7.62),
      ],
      after: [upstairs(-14.36, 8.86), upstairs(-14.28, -8.6)],
    },
    {
      avatar: "hijab-a",
      before: [
        ...browse("hair:ponytail"),
        upstairs(-14.45, -0.75),
        upstairs(-10.65, -0.75),
        ...browse("flower-crown"),
      ],
      after: [upstairs(-14.56, 8.86)],
    },
  ]),
  ...eastShop(true),
  ...eastShop(false),
  ...store(
    "cafe",
    12,
    22,
    ["pedestrian-2", "burhan"].map((avatar, i) => ({
      avatar,
      before: [point(-12.35, 10.65), point(-12.35, 14.49), point(-13.61, 15.77)],
      after: [
        point(-7.35, 15.25),
        point(-7.4, 10.5),
        { ...point(-9.7 + i * 1.3, 10.68), yaw: 0, action: "Drink" as const, wait: 3.2 },
      ],
    })),
  ),
];

function shopperLeg(trip: Trip, time: number) {
  const t = (time + trip.offset) % trip.duration;
  return trip.legs.find((s) => t < s.start + s.seconds)!;
}
export function shopperPose(trip: Trip, time: number) {
  const t = (time + trip.offset) % trip.duration;
  const leg = shopperLeg(trip, time);
  const { from, to, yaw, bag, speed, action } = leg;
  const u = (t - leg.start) / leg.seconds;
  return {
    x: from.x + (to.x - from.x) * u,
    y: from.y + (to.y - from.y) * u,
    z: from.z + (to.z - from.z) * u,
    yaw,
    bag,
    speed,
    action,
  };
}

export function cashierAction(shop: Shop, time: number): AvatarAnimation {
  for (const trip of SHOPPERS) {
    if (trip.shop !== shop) continue;
    switch (shopperLeg(trip, time).action) {
      case "Talk":
        return "Talk";
      case "UsePhone":
        return "Checkout";
      case "Checkout":
        return "PickItem";
    }
  }
  return "Idle";
}

import type { Vec3 } from "../world/layout";
import type { VehicleDefinition, VehicleSeatDefinition } from "./definitions";

/** Reference proportions enlarged only enough to fit the existing, unscaled avatars. +Z is front. */
export const CAR_BLUEPRINTS = {
  car: {
    name: "Sedan",
    width: 2.04,
    length: 4.85,
    roof: 1.97,
    seat: 0.73,
    belt: 1.22,
    radius: 0.38,
    axles: [-1.5, 1.48],
    cabin: [-1.62, 1.3],
    roofEnds: [-1.05, 0.61],
    rows: [0.55, -0.65],
    doors: [
      [-0.02, 1.12],
      [-1.18, -0.06],
    ],
  },
  "family-mpv": {
    name: "Toyota Kijang Innova Zenix 2023",
    color: "#191e26",
    rig: {
      seatX: 0.434,
      boarding: [
        [1.68, -0.045],
        [1.68, -1.325],
      ],
      driverZ: 0.394,
      grips: [
        [-0.619, 1.27, 0.586],
        [-0.224, 1.27, 0.586],
      ],
      height: 2.106,
      wheelX: 0.9276,
      stagger: 0,
      headlights: { x: 0.78, y: 1.15, z: 2.55, round: false },
    },
    width: 2.208,
    length: 5.702,
    roof: 2.01,
    seat: 0.845,
    belt: 1.394,
    radius: 0.4086,
    axles: [-1.685, 1.737],
    cabin: [-2.59, 1.509],
    roofEnds: [-2.18, 0.58],
    rows: [0.322, -0.933],
    doors: [
      [-0.137, 1.142],
      [-1.521, -0.115],
    ],
  },
  "luxury-van": {
    name: "Toyota Alphard 2025",
    rig: {
      seatX: 0.452,
      boarding: [[1.5, 0.25]],
      driverZ: 0.448,
      grips: [
        [-0.622, 1.26, 0.675],
        [-0.259, 1.26, 0.669],
      ],
      height: 2.128,
      wheelX: 0.88,
      stagger: 0,
      headlights: { x: 0.718, y: 1.017, z: 2.586, round: false },
    },
    width: 2.04,
    length: 5.495,
    roof: 2.1,
    seat: 0.892,
    belt: 1.37,
    radius: 0.401,
    axles: [-1.602, 1.698],
    cabin: [-2.48, 1.61],
    roofEnds: [-2.17, 0.74],
    rows: [0.294, -0.735],
    doors: [
      [0.02, 1.166],
      [-1.48, 0.0165],
    ],
  },
  convertible: {
    name: "Roadster",
    width: 2.04,
    length: 4.4,
    roof: 1.84,
    seat: 0.8,
    belt: 1.14,
    radius: 0.4,
    axles: [-1.4, 1.4],
    cabin: [-0.93, 1.1],
    roofEnds: [-0.7, 0.31],
    rows: [-0.1],
    doors: [[-0.78, 0.78]],
  },
  sport: {
    name: "GT-R R34",
    rig: {
      seatX: 0.435,
      boarding: [[1.72, -0.05]],
      driverZ: 0.07,
      grips: [
        [-0.565, 0.946, 0.318],
        [-0.305, 0.946, 0.318],
      ],
      height: 1.8,
      wheelX: 0.95,
      stagger: 0,
      headlights: { x: 0.685, y: 0.765, z: 2.532, round: false },
    },
    width: 2.14,
    length: 5.1,
    roof: 1.72,
    seat: 0.6,
    belt: 1.13,
    radius: 0.39,
    axles: [-1.58, 1.59],
    cabin: [-1.92, 1.32],
    roofEnds: [-0.77, 0.18],
    rows: [-0.12],
    doors: [[-0.93, 0.83]],
  },
  sedan: {
    name: "Honda Civic Type R",
    rig: {
      seatX: 0.427,
      height: 1.75,
      wheelX: 0.966,
      stagger: 0,
      headlights: { x: 0.869, y: 0.855, z: 2.54, round: false },
    },
    width: 2.295,
    length: 5.52,
    roof: 1.74,
    seat: 0.52,
    belt: 1.18,
    radius: 0.3997,
    axles: [-1.685, 1.635],
    cabin: [-2.03, 1.25],
    roofEnds: [-1.28, 0.4],
    rows: [0.22, -0.81],
    doors: [
      [-0.316, 0.986],
      [-1.52, -0.313],
    ],
  },
  pickup: {
    name: "Pickup Bak",
    width: 1.94,
    length: 4.3,
    roof: 2.26,
    seat: 0.81,
    belt: 1.29,
    radius: 0.35,
    axles: [-1.36, 1.35],
    cabin: [0.49, 1.98],
    roofEnds: [0.55, 1.64],
    rows: [1.08, -0.65],
    doors: [[0.53, 1.78]],
  },
  "double-cabin": {
    name: "Pickup Double Cabin",
    width: 2.12,
    length: 5.5,
    roof: 2.29,
    seat: 0.81,
    belt: 1.38,
    radius: 0.43,
    axles: [-1.78, 1.66],
    cabin: [-0.91, 1.54],
    roofEnds: [-0.83, 0.94],
    rows: [0.73, -0.44],
    doors: [
      [0.15, 1.31],
      [-0.9, 0.1],
    ],
  },
  "baja-ev": {
    name: "Mazda 3 Hatchback 2020",
    color: "#bf0c02",
    rig: {
      seatX: 0.456,
      boarding: [
        [1.65, -0.232],
        [1.65, -1.46],
      ],
      driverZ: 0.132,
      grips: [
        [0.235, 0.983, 0.316],
        [0.678, 0.983, 0.316],
      ],
      height: 1.7113,
      wheelX: [0.901, 0.933],
      stagger: 0,
      headlights: { x: 0.852, y: 0.785, z: 2.26, round: false },
    },
    width: 2.18,
    length: 5.362,
    roof: 1.675,
    seat: 0.556,
    belt: 1.149,
    radius: 0.3883,
    axles: [-1.6902, 1.5942],
    cabin: [-2.467, 1.288],
    roofEnds: [-1.761, 0.19],
    rows: [0.085, -0.993],
    doors: [
      [-0.448, 0.918],
      [-1.59, -0.327],
    ],
  },
  mpv: {
    name: "MPV",
    width: 2.08,
    length: 4.8,
    roof: 2.28,
    seat: 0.81,
    belt: 1.37,
    radius: 0.39,
    axles: [-1.5, 1.47],
    cabin: [-2.05, 1.57],
    roofEnds: [-1.78, 0.8],
    rows: [0.64, -0.63],
    doors: [
      [0.04, 1.27],
      [-1.23, -0.01],
    ],
  },
  angkot: {
    name: "Angkot",
    rig: {
      seatX: 0.51,
      height: 2.4,
      wheelX: 0.84,
      stagger: 0,
      headlights: { x: 0.755, y: 0.92, z: 2.179, round: false },
    },
    width: 1.94,
    length: 4.65,
    roof: 2.28,
    seat: 0.81,
    belt: 1.35,
    radius: 0.344,
    axles: [-1.235, 1.274],
    cabin: [-2.23, 2.04],
    roofEnds: [-1.9, 1.48],
    rows: [1.13, -0.38],
    doors: [
      [0.55, 1.87],
      [-0.99, 0.5],
    ],
  },
  "city-car": {
    name: "Wuling Air ev",
    color: "#ddab30",
    rig: {
      seatX: 0.415,
      height: 2.015,
      wheelX: 0.83322,
      // The wheel pairs on the original GLB are slightly staggered along Z.
      stagger: 0.00326,
      headlights: { x: 0.754, y: 0.755, z: 1.785, round: false },
    },
    width: 1.995,
    length: 3.77052,
    roof: 2.012,
    seat: 0.748,
    belt: 1.293,
    radius: 0.33734,
    axles: [-1.33393, 1.29646],
    cabin: [-1.625, 1.295],
    roofEnds: [-1.515, 0.54],
    rows: [0.128, -0.939],
    doors: [[-0.745, 0.843]],
  },
} as const;
export type BlueprintModel = keyof typeof CAR_BLUEPRINTS;
export function carBlueprint(model: string): BlueprintModel | undefined {
  return Object.hasOwn(CAR_BLUEPRINTS, model) ? (model as BlueprintModel) : undefined;
}

export function isSportBody(model: string | undefined) {
  return model === "sport" || model === "sedan" || model === "baja-ev" || model === "convertible";
}

export function sculptedNose(model: string | undefined) {
  return isSportBody(model) || model === "car" || model === "mpv" || model === "luxury-van";
}

export function blueprintDefinition(model: BlueprintModel): VehicleDefinition {
  const b = CAR_BLUEPRINTS[model];
  const rig = "rig" in b ? b.rig : undefined;
  const seatX = rig?.seatX ?? (model === "convertible" ? 0.49 : 0.47);
  const alphard = model === "luxury-van";
  const rightHandDrive = alphard || model === "family-mpv" || model === "sport";
  // The GLB anchors describe the steering rim and the outside approach [abs(x), z] for each row.
  const anchors = rig && "boarding" in rig ? rig : undefined;
  const seats: VehicleSeatDefinition[] = b.rows.flatMap((rowZ, row) =>
    // Right-hand-drive models have the steering wheel at -X. Keep rear seat IDs unchanged.
    (rightHandDrive && row === 0 ? [-1, 1] : [1, -1]).map((side, column) => {
      const bed = model === "pickup" && row === 1;
      const doorRow = Math.min(row, b.doors.length - 1);
      const [rear, front] = b.doors[doorRow]!;
      const sliding = alphard && row === 1;
      const driver = row === 0 && column === 0 ? anchors : undefined;
      const z = driver?.driverZ ?? rowZ;
      const [doorX, doorZ] = anchors?.boarding[row] ?? [
        b.width / 2 + 0.65,
        bed ? z : (rear + front) / 2,
      ];
      const x = side * (sliding ? 0.416 : seatX),
        y = b.seat;
      return {
        cushion: [x, y, z] as Vec3,
        door: [side * doorX, 0.93, doorZ] as Vec3,
        ...(!bed ? { hinge: [side * (b.width / 2 - 0.055), 0, front] as Vec3 } : {}),
        ...(sliding && { slide: { x: side * 0.3, z: -1.23 } }),
        ...(row > doorRow && !bed ? { doorSeat: column } : {}),
        doorWidth: front - rear,
        foot: [x, y - 0.45, z + 0.47] as Vec3,
        grips: (driver
          ? [[...driver.grips[0]], [...driver.grips[1]]]
          : [
              [x - 0.22, y + 0.37, z + 0.22],
              [x + 0.22, y + 0.37, z + 0.22],
            ]) as [Vec3, Vec3],
      };
    }),
  );
  const height = rig?.height ?? b.roof + 0.08;
  const wheelX = rig?.wheelX ?? b.width / 2 - 0.12;
  const stagger = rig?.stagger ?? 0;
  return {
    size: [b.width, height, b.length],
    roof: model === "convertible" ? 0 : b.roof,
    collision: {
      half: [b.width / 2, (height - 0.22) / 2, b.length / 2],
      centerY: (height + 0.22) / 2,
    },
    cabin: [...b.cabin],
    wheels: [-1, 1].flatMap((side) =>
      b.axles.map((z, axle) => {
        // Some models have different front and rear track widths.
        const x = typeof wheelX === "number" ? wheelX : wheelX[axle]!;
        return [side * x, b.radius, z - side * stagger] as Vec3;
      }),
    ),
    wheelRadius: b.radius,
    headlights: rig?.headlights ?? {
      x: b.width * 0.32,
      y: b.belt - 0.36,
      z: b.length / 2 - 0.018,
      round: model === "pickup",
    },
    seats,
  };
}

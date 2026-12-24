// Our own parody brands: emblem shapes, and where each model carried the real maker's marks.
const DARK = "#14202b",
  SILVER = "#dfe4e9";
const frame = (points, fill = DARK, edge = SILVER) =>
  `<polygon points='${points}' fill='${fill}' stroke='${edge}' stroke-width='6' stroke-linejoin='round'/>`;
const glyph = (points, fill = SILVER) => `<polygon points='${points}' fill='${fill}'/>`;
const curve = (d, color = SILVER, width = 12) =>
  `<path d='${d}' fill='none' stroke='${color}' stroke-width='${width}' stroke-linecap='round' stroke-linejoin='round'/>`;

export const MARKS = {
  // Handuk: H with a lightning crossbar in a hexagon.
  H:
    frame("50,3 91,26 91,74 50,97 9,74 9,26") +
    glyph("27,29 41,21 41,79 27,71") +
    glyph("59,21 73,29 73,71 59,79") +
    glyph("41,55 59,43 59,55 41,67", "#ffb52e"),
  // Toyib: T on a downward shield.
  T:
    frame("5,9 95,9 78,60 50,96 22,60", "#0d4a52") +
    glyph("22,22 78,22 74,36 57,36 50,80 43,36 26,36"),
  // Masdar: sharp M on a wide plate.
  M:
    frame("16,14 84,14 97,50 84,86 16,86 3,50", "#3a1f12", "#e9b25a") +
    glyph("22,72 22,28 34,28 50,49 66,28 78,28 78,72 67,72 67,46 50,67 33,46 33,72", "#f4d9a4"),
  // Mitos: a rounded M on a pentagon.
  E:
    frame("8,8 92,8 92,70 50,97 8,70", "#46206b", "#cdb7e6") +
    curve("M24 66 V30 Q37 18 50 44 Q63 18 76 30 V66", "#f3e9ff", 11),
  // Engkol: a square E on a hexagon.
  EN:
    frame("50,3 91,26 91,74 50,97 9,74 9,26", "#8a1f1f", "#f0b7a8") +
    glyph("32,24 70,24 70,36 45,36 45,44 65,44 65,56 45,56 45,64 70,64 70,76 32,76", "#ffeae4"),
  // Bemo: B on a square-topped shield.
  B:
    frame("9,7 91,7 91,56 50,96 9,56", "#215c3c") +
    `<path d='M34 20H54Q69 20 69 33Q69 41 62 44Q73 47 73 58Q73 72 56 72H34ZM46 30V40H53Q58 40 58 35Q58 30 53 30ZM46 50V62H54Q61 62 61 56Q61 50 54 50Z' fill='${SILVER}' fill-rule='evenodd'/>`,
  // Fulus: leaning F.
  F:
    frame("24,18 97,18 76,82 3,82", "#8c2f1b") +
    glyph("38,28 80,28 77,39 48,39 45,47 68,47 65,57 42,57 37,72 24,72"),
  // Nisanak: N on a rounded square.
  N:
    `<rect x='5' y='5' width='90' height='90' rx='24' fill='#7a1420' stroke='${SILVER}' stroke-width='6'/>` +
    glyph("25,74 25,26 38,26 62,55 62,26 75,26 75,74 62,74 38,45 38,74"),
  // Mak Lari: two running chevrons.
  L: glyph("2,78 34,22 50,50 66,22 98,78 82,78 66,48 50,74 34,48 18,78", "#ff8a1f"),
  // Minim Kuper: rounded lowercase m.
  K:
    `<rect x='4' y='14' width='92' height='72' rx='30' fill='#f1ead6' stroke='#143c2c' stroke-width='6'/>` +
    curve("M28 68V44Q28 34 39 34Q50 34 50 46V68M50 46Q50 34 61 34Q72 34 72 44V68", "#143c2c", 11),
  // Rol Rambut: R on a hair roller seen end-on.
  R:
    `<circle cx='50' cy='50' r='45' fill='#2a2015' stroke='#d8b25c' stroke-width='6'/>` +
    `<path d='M34 76V24H54Q70 24 70 40Q70 52 58 55L72 76H58L47 57V76ZM47 35V46H53Q58 46 58 40Q58 35 53 35Z' fill='#f0d48b' fill-rule='evenodd'/>`,
  // Poros: P on a leaf.
  P:
    `<path d='M50 3Q96 30 88 68Q74 96 50 97Q26 96 12 68Q4 30 50 3Z' fill='#0c5b66' stroke='${SILVER}' stroke-width='6'/>` +
    `<path d='M36 80V28H55Q72 28 72 44Q72 60 55 60H48V80ZM48 38V50H54Q60 50 60 44Q60 38 54 38Z' fill='${SILVER}' fill-rule='evenodd'/>`,
  // Santuy: round S.
  S:
    `<circle cx='50' cy='50' r='45' fill='#1c6b3f' stroke='${SILVER}' stroke-width='6'/>` +
    curve("M68 34C60 21 33 24 34 40C36 54 66 48 66 63C66 80 38 80 31 66"),
  // Waduh: W in a hexagon.
  W:
    frame("50,3 91,26 91,74 50,97 9,74 9,26", "#1b4b86") +
    glyph("18,30 31,30 38,58 50,34 62,58 69,30 82,30 69,74 58,74 50,57 42,74 31,74"),
  // Jip Rubik: J in a cube.
  J:
    `<rect x='7' y='7' width='86' height='86' rx='10' fill='#5c4a1c' stroke='#e2c97c' stroke-width='6'/>` +
    curve("M42 26H66V58Q66 76 48 76Q34 76 32 62", "#f3e3b1", 13),
};

const RED = "#c63a22";
const NOS = [
  [0, 0, 0.4, 0.56, "#b9bcbf", { word: "MITOS", turn: -90, flip: true, color: "#15181b" }],
  [0.42, 0, 0.82, 0.56, "#b9bcbf", { word: "MITOS", turn: -90, flip: true, color: "#15181b" }],
  [0, 0.76, 0.55, 1, "#d92320", { word: "NGOS", flip: true }],
  [0.77, 0.57, 0.86, 1, "#d92320"],
];
const VS = [
  [/^vs-(momotext|vs-decal|decal|carrozzeria_badge)$/, [[0, 0, 1, 1, null]]],
  [/^vs-momohorn$/, [[0.15, 0.4, 0.85, 0.64, "#1d1e1f", { word: "MASDAR" }]]],
  [
    /^vs-seat_decal$/,
    [
      [0, 0, 1, 1, null],
      [0, 0.02, 1, 0.26, undefined, { word: "MASDAR" }],
    ],
  ],
  [
    /^vs-n2o_decal$/,
    [
      [0, 0, 0.55, 0.24, "#d92320", { word: "NGOS" }],
      [0, 0.43, 0.42, 1, "#b9bcbf", { word: "MASDAR", turn: -90, color: "#15181b" }],
      [0.42, 0.43, 0.85, 1, "#b9bcbf", { word: "MASDAR", turn: -90, color: "#15181b" }],
      [0.76, 0, 0.86, 0.43, "#d92320"],
    ],
  ],
  [
    /^vs-alpine$/,
    [
      [0.33, 0.43, 0.72, 0.57, "#c9cacb", { mark: "M" }],
      [0.4, 0.7, 0.64, 0.77, "#b9babb"],
    ],
  ],
  [/^rim-badge$/, [[0, 0, 1, 1, null, { mark: "M", back: "round", flip: true }]]],
  [/^brake-logo$/, [[0, 0, 1, 1, "#c33", {}]]],
];
const GSX_CABIN = [
  [
    /^gsx-interior$/,
    [
      [0, 0.33, 0.32, 0.42, null, { word: "MITOS", flip: true, color: "#e7d21f" }],
      [0, 0.42, 0.32, 0.5, null, { word: "MITOS", flip: true }],
      [0.36, 0.52, 0.6, 0.575, "#d8d8d8", { word: "NGOS", flip: true, color: RED }],
    ],
  ],
  [/^gsx-nos$/, NOS],
];
const both = (name, car) => ({ [name]: car, [name + "-lite"]: car });
const V = "vehicles/";

export const CARS = {
  ...both(V + "garage/civic-type-r", {
    cap: [0.036, "H"],
    swaps: [
      { box: [0.39, 1.035, 0.42, 0.46, 1.085, 0.447], side: "b", mark: "H" },
      { box: [-0.08, 0.72, 2.6, 0.08, 0.85, 2.8], side: "f", mark: "H" },
      { box: [0.2, 0.7, 2.66, 0.4, 0.77, 2.73], side: "f", word: "SIPIL R" },
      { box: [-0.07, 1.07, -2.7, 0.07, 1.18, -2.61], side: "b", mark: "H" },
      { box: [0.3, 0.955, -2.7, 0.75, 1.005, -2.6], side: "b", word: "HANDUK" },
      { box: [-0.75, 0.955, -2.7, -0.3, 1.005, -2.6], side: "b", word: "SIPIL R" },
    ],
  }),
  [V + "showroom/bmw-m4-csl-2023"]: {
    cap: [0.043, "B"],
    tex: [[/^badge$/, [[0, 0, 1, 1, "#0f1c17", { mark: "B", flip: true }]]]],
    swaps: [{ box: [0.15, 0.67, 2.55, 0.26, 0.71, 2.66], side: "f", word: "BEMO" }],
  },
  [V + "showroom/ford-f150-raptor"]: {
    tex: [[/^badge$/, [[0, 0, 1, 1, "#0a0a0a", { mark: "F", flip: true }]]]],
    swaps: [
      { box: [-0.6, 1.04, 2.95, 0.6, 1.2, 3.2], only: /paint/, side: "f", word: "FULUS" },
      {
        box: [-0.78, 1.03, -3.08, -0.5, 1.11, -3.03],
        only: /paint/,
        side: "b",
        word: "REPTIL",
        color: "#20242a",
      },
      { box: [0.5, 1.02, -3.08, 0.8, 1.11, -3.035], side: "b", word: "FULUS", color: "#20242a" },
      // The old name is pressed into the tailgate itself, so a plate covers it.
      {
        box: [-0.8, 1.13, -3.1, 0.8, 1.32, -3.092],
        only: /nothing/,
        add: true,
        side: "b",
        word: "FULUS",
        back: "#262a30",
        size: [1.66, 0.2],
      },
    ],
  },
  ...both(V + "garage/gtr-r34", {
    // The spoke lettering is part of the casting, so a small plate covers it.
    tag: {
      word: "GETER",
      back: "#23262d",
      out: 0.186,
      deg: 18.5,
      x: 0.174,
      lean: 0.55,
      size: [0.148, 0.036],
    },
    tex: [
      [
        /^r34-(EXT_Emblem|EXT_Badges|EXT_Lights-002)$/,
        [
          [0.515, 0.14, 0.72, 0.3, null, { mark: "N" }],
          [0.74, 0.14, 0.83, 0.22, null, { mark: "N" }],
          [0.87, 0.32, 0.93, 0.38, null, { mark: "N" }],
          [0.55, 0.41, 0.79, 0.46, null, { word: "GETER" }],
          [0.64, 0.48, 0.82, 0.61, null, { mark: "N" }],
          [0, 0.77, 0.25, 0.96, "#6d7278"],
          [0.25, 0.77, 0.5, 0.98, "#b9bec4"],
          [0.94, 0.6, 1, 1, null, { word: "GETER", turn: -90 }],
        ],
      ],
      [
        /^r34-INT_BANNER$/,
        [
          [0, 0, 1, 1, null],
          [0.18, 0.02, 0.98, 0.11, undefined, { word: "NISANAK" }],
        ],
      ],
      [
        /^r34-R_logo$/,
        [
          [0, 0, 1, 1, null],
          [0.38, 0.36, 0.82, 0.78, undefined, { mark: "N" }],
        ],
      ],
      [/^r34-interior_logo$/, [[0.53, 0.66, 0.9, 0.95, "#000", { mark: "N" }]]],
      [/^r34-sw_logos$/, [[0.33, 0.87, 0.52, 0.95, "#000"]]],
      [/^r34-INT_DEcals$/, [[0.83, 0.83, 1, 1, null, { mark: "N" }]]],
      [/^r34-dash_text$/, [[0, 0.19, 0.38, 0.31, null]]],
    ],
    swaps: [
      { box: [-0.06, 0.985, -2.52, 0.06, 1.09, -2.47], side: "b", mark: "N" },
      {
        box: [0.8985, 0.31, -1.412, 0.8995, 0.46, -1.375],
        only: /caliper/,
        on: "gt-caliper-2-caliper",
        add: true,
        side: "l",
        word: "BROMO",
        turn: true,
        size: [0.036, 0.144],
      },
      {
        box: [0.8985, 0.31, 1.758, 0.8995, 0.46, 1.795],
        only: /caliper/,
        on: "gt-caliper-3-caliper",
        add: true,
        side: "l",
        word: "BROMO",
        turn: true,
        size: [0.036, 0.144],
      },
      {
        box: [-0.8995, 0.31, -1.412, -0.8985, 0.46, -1.375],
        only: /caliper/,
        on: "gt-caliper-0-caliper",
        add: true,
        side: "r",
        word: "BROMO",
        turn: true,
        size: [0.036, 0.144],
      },
      {
        box: [-0.8995, 0.31, 1.758, -0.8985, 0.46, 1.795],
        only: /caliper/,
        on: "gt-caliper-1-caliper",
        add: true,
        side: "r",
        word: "BROMO",
        turn: true,
        size: [0.036, 0.144],
      },
      { box: [-0.08, 0.69, 2.475, 0.1, 0.81, 2.51], side: "f", mark: "N" },
      { box: [-0.37, 0.925, -2.5, -0.26, 1.02, -2.465], side: "b", mark: "N" },
      {
        box: [-0.42, 0.81, -2.53, 0.42, 0.9, -2.46],
        only: /skyline/,
        side: "b",
        word: "NISANAK",
        color: "#aeb6c0",
      },
    ],
  }),
  ...both(V + "showroom/honda-nsx-r", {
    cap: [0.045, "H"],
    swaps: [{ box: [-0.05, 0.555, 2.55, 0.05, 0.61, 2.63], only: /badge/, side: "f", mark: "H" }],
    tex: [
      [
        /^badge$/,
        [
          [0, 0, 0.64, 0.18, "#565656", { word: "HANDUK R" }],
          [0, 0.19, 0.6, 0.67, null, { mark: "H" }],
          [0, 0.67, 0.42, 1, "#14202b", { mark: "H" }],
          [0.63, 0.18, 0.75, 0.84, "#333", { word: "HANDUK", turn: 90 }],
          [0.76, 0.19, 1, 0.48, null, { mark: "H" }],
          [0.86, 0.49, 0.99, 0.97, "#111", { word: "HANDUK", turn: 90 }],
          [0.42, 0.85, 0.84, 1, "#4a4a4a"],
        ],
      ],
      [/^nsx-plate$/, [[0.05, 0.05, 0.95, 0.95, "#e9e9e9", { word: "HANDUK", color: "#3c4147" }]]],
      [
        /^nsx-interior$/,
        [
          [0.87, 0.345, 1, 0.45, "#222"],
          [0.53, 0.9, 0.81, 0.975, "#fff", { word: "HANDUK", color: "#222" }],
          [0.695, 0.215, 0.91, 0.295, "#7d7d7d", { word: "HANDUK" }],
          [0.18, 0.64, 0.5, 0.69, "#fff"],
        ],
      ],
      [
        /^rim$/,
        [
          [0.29, 0.885, 0.82, 0.985, "#f4f4f4"],
          [0.17, 0.05, 0.3, 0.19, "#f4f4f4"],
        ],
      ],
    ],
  }),
  ...both(V + "garage/mazda-3-hatchback-2020", {
    cap: [0.034, "M"],
    tex: [
      [
        /^rim$/,
        [
          [0, 0.05, 1, 0.35, "#4a4a4a"],
          [0.05, 0.36, 0.95, 1, "#0a0a0a", { mark: "M", flip: true }],
        ],
      ],
    ],
    swaps: [
      { box: [0.42, 1.03, 0.29, 0.492, 1.085, 0.322], side: "b", mark: "M" },
      { box: [-0.11, 0.59, 2.6, 0.11, 0.78, 2.67], side: "f", mark: "M" },
      { box: [-0.09, 0.98, -2.61, 0.09, 1.15, -2.53], side: "b", mark: "M" },
      { box: [0.4, 0.9, -2.6, 0.85, 0.99, -2.42], side: "b", word: "MASDAR" },
      { box: [-0.85, 0.9, -2.6, -0.4, 0.99, -2.42], side: "b", word: "TIGA" },
    ],
  }),
  ...both(V + "fleet/mazda-6-patrol", {
    cap: [0.034, "M"],
    swaps: [
      { box: [-0.1, 0.6, 2.6, 0.1, 0.78, 2.7], side: "f", mark: "M" },
      { box: [-0.1, 0.94, -2.68, 0.1, 1.13, -2.5], side: "b", mark: "M" },
      { box: [0.38, 0.8, -2.66, 0.75, 0.87, -2.5], side: "b", word: "MASDAR" },
      { box: [-0.75, 0.8, -2.66, -0.38, 0.87, -2.5], side: "b", word: "ENAM" },
    ],
  }),
  ...both(V + "showroom/mazda-rx7", {
    tex: [
      [
        /^badge$/,
        [
          [0, 0, 0.72, 0.585, null, { mark: "M", flip: true }],
          [0, 0.6, 0.68, 0.73, null, { word: "MASDAR", flip: true }],
          [0, 0.74, 0.62, 0.86, null, { word: "ROTARI", flip: true }],
          [0.8, 0, 0.895, 0.49, null, { word: "ROTARI", turn: 90, flip: true, color: "#33373b" }],
          [0.895, 0, 0.99, 0.49, null, { word: "MASDAR", turn: 90, flip: true, color: "#33373b" }],
          [0.71, 0.79, 0.95, 0.96, "#141414", { word: "ROTARI", flip: true }],
        ],
      ],
      ...VS,
    ],
  }),
  ...both(V + "showroom/mazda-rx7-fortune", {
    tex: [
      [
        /^badging$/,
        [
          [0, 0, 1, 0.235, null, { word: "MASDAR" }],
          [0, 0.225, 1, 0.49, null, { word: "FORTUNA" }],
          [0.02, 0.52, 0.6, 0.71, "#f2f2ee", { word: "MASDAR", color: "#1b1b1b" }],
          [0.02, 0.77, 0.61, 0.96, "#f2f2ee", { word: "MASDAR", color: "#1b1b1b" }],
          [0.67, 0.5, 0.95, 0.98, "#161616", { mark: "M" }],
        ],
      ],
      [
        /^logoplate$/,
        [
          [0.04, 0.065, 0.96, 0.235, "#202020", { word: "FORTUNA" }],
          [0.11, 0.39, 0.88, 0.91, "#202020", { mark: "M", turn: -90 }],
        ],
      ],
      [/^decal$/, [[0.275, 0.43, 0.665, 0.55, "#000", { word: "FORTUNA", color: "#fff" }]]],
      [/^(stanley|branding)$/, [[0, 0, 1, 1, null]]],
      ...VS,
    ],
  }),
  [V + "showroom/mclaren-spider"]: {
    swaps: [
      {
        box: [-0.08, 0.59, 2.54, 0.08, 0.63, 2.61],
        side: "f",
        mark: "L",
        back: "round",
        size: [0.1, 0.1],
        tilt: 63,
        at: [0, 0.605, 2.6],
        dn: 0.008,
      },
      { box: [-0.11, 0.73, -2.77, 0.11, 0.785, -2.73], side: "b", word: "MAK LARI" },
    ],
  },
  [V + "fleet/mikrotrans"]: {
    tex: [
      [
        /^livery$/,
        [
          [0.17, 0.195, 0.41, 0.265, "auto", { word: "ANGKOT" }],
          [0.67, 0.2, 0.83, 0.3, "auto", { word: "ANGKOT", color: "#1c49b8" }],
          [0.16, 0.58, 0.32, 0.68, "auto", { word: "ANGKOT", color: "#1c49b8" }],
          [0.6, 0.565, 0.84, 0.635, "auto", { word: "ANGKOT" }],
          [0.61, 0.855, 0.9, 0.93, "auto", { word: "ANGKOT" }],
          [0.06, 0.835, 0.34, 0.915, "auto", { word: "WARGA", color: "#1c49b8" }],
          [0.35, 0.88, 0.43, 0.905, "auto", { word: "SANTUY", color: "#333" }],
        ],
      ],
    ],
    swaps: [{ box: [-0.08, 0.8, 2.26, 0.08, 1, 2.31], side: "f", mark: "S" }],
  },
  ...both(V + "showroom/mini-cooper-s", {
    swaps: [
      {
        box: [-0.09, 0.93, 2.15, 0.09, 1.03, 2.2],
        only: /nothing/,
        add: true,
        side: "f",
        mark: "K",
        size: [0.13, 0.13],
      },
      { box: [0.35, 0.7, 2.23, 0.43, 0.765, 2.27], side: "f", mark: "K" },
    ],
  }),
  ...both(V + "showroom/mitsubishi-eclipse-gsx", {
    swaps: [
      {
        box: [-0.35, 0.96, -2.53, 0.35, 1.02, -2.49],
        only: /badge/,
        side: "b",
        word: "EKLIPS",
        size: [0.4, 0.034],
      },
      { box: [-0.06, 0.58, 2.49, 0.06, 0.69, 2.59], side: "f", mark: "E" },
    ],
    tex: [
      [
        /^badge$/,
        [
          [0, 0, 0.58, 0.545, null, { mark: "E", flip: true }],
          [0.61, 0.23, 0.99, 0.5, null, { word: "MITOS", flip: true }],
          [0.03, 0.55, 0.3, 0.625, null, { word: "MITOS", flip: true }],
          [0.34, 0.52, 0.96, 0.645, null, { word: "TURBO", flip: true, color: "#3a3d40" }],
          [0, 0.645, 0.8, 0.755, null, { word: "IPS", flip: true }],
          [0, 0.755, 0.84, 0.865, null, { word: "EKL", flip: true }],
          [0, 0.875, 0.13, 1, null, { mark: "E", flip: true }],
          [0.15, 0.865, 1, 1, null, { word: "MITOS", flip: true, color: "#4a4d50" }],
        ],
      ],
      [/^rubber$/, [[0, 0, 0.36, 0.14, "#1a1a1a"]]],
      ...GSX_CABIN,
    ],
  }),
  ...both(V + "showroom/mitsubishi-eclipse-robocar", {
    swaps: [{ box: [-0.06, 0.58, 2.49, 0.06, 0.69, 2.59], side: "f", mark: "E" }],
    tex: [
      [
        /^paint$/,
        [
          [0, 0, 0.94, 0.535, "#5fc61f"],
          [0.84, 0.06, 1, 0.5, "#5fc61f"],
          [0.42, 0.01, 0.93, 0.07, undefined, { word: "TOKO CUNG", flip: true, color: "#111" }],
          [0.41, 0.08, 1, 0.17, undefined, { word: "ROBOKAR", flip: true, color: RED }],
          [0.41, 0.19, 0.83, 0.29, undefined, { word: "MITOS", flip: true, color: RED }],
          [0.85, 0.18, 0.95, 0.49, undefined, { word: "NGOS", turn: -90, flip: true, color: RED }],
          [0.2, 0.27, 0.36, 0.49, undefined, { word: "8", flip: true, color: RED }],
          [0.16, 0.13, 0.4, 0.26, undefined, { word: "GAS", flip: true, color: RED }],
          [0.37, 0.31, 0.84, 0.4, undefined, { word: "KENCANG", flip: true, color: RED }],
          [0.39, 0.42, 0.83, 0.48, undefined, { word: "NGEBUT", flip: true, color: RED }],
          [0.16, 0.01, 0.4, 0.1, undefined, { word: "CUNG", flip: true, color: RED }],
          [
            0.075,
            0.02,
            0.155,
            0.39,
            undefined,
            { word: "MITOS", turn: -90, flip: true, color: RED },
          ],
          [
            0.01,
            0.01,
            0.065,
            0.39,
            undefined,
            { word: "BENGKEL JAYA", turn: -90, flip: true, color: RED },
          ],
          [0.01, 0.42, 0.19, 0.52, undefined, { word: "MITOS", flip: true, color: RED }],
        ],
      ],
      [/^graphics$/, NOS],
      [
        /^plate$/,
        [[0.03, 0.04, 0.97, 0.96, "#dedede", { word: "MITOS", flip: true, color: "#3c4147" }]],
      ],
      [/^engine$/, [[0.02, 0.14, 0.37, 0.285, "#f0962b", { word: "NGOS", flip: true }]]],
      [
        /^reflector$/,
        [[0.09, 0.07, 0.9, 0.17, "auto", { word: "MITOS", flip: true, color: "#5c5c5c" }]],
      ],
      ...GSX_CABIN,
    ],
  }),
  [V + "showroom/rolls-royce-dawn-2016"]: {
    cap: [0.054, "R"],
    tex: [[/^label$/, [[0.05, 0.3, 0.19, 0.5, null]]]],
    swaps: [
      { box: [0.43, 1.13, 0.438, 0.455, 1.156, 0.456], side: "b", mark: "R", size: [0.03, 0.03] },
      {
        box: [-0.05, 1.085, 2.71, 0.05, 1.22, 2.82],
        side: "f",
        mark: "R",
        size: [0.075, 0.075],
        dn: -0.01,
      },
      { box: [-0.03, 0.95, 2.83, 0.03, 1.04, 2.9], side: "f", mark: "R" },
      { box: [-0.022, 1.08, -2.87, 0.022, 1.15, -2.835], side: "b", mark: "R" },
    ],
  },
  ...both(V + "showroom/taycan", {
    swaps: [
      {
        box: [-0.05, 0.75, 2.4, 0.05, 0.85, 2.56],
        only: /nothing/,
        add: true,
        side: "f",
        mark: "P",
        size: [0.1, 0.1],
      },
    ],
  }),
  ...both(V + "garage/toyota-alphard-2025", {
    cap: [0.036, "T"],
    tex: [[/^plate$/, [[0.02, 0.04, 0.98, 0.96, "#fff", { word: "ALPA", color: "#5b6167" }]]]],
    swaps: [
      { box: [-0.475, 1.285, 0.67, -0.405, 1.332, 0.7], side: "b", mark: "T" },
      { box: [-0.12, 0.93, 2.68, 0.12, 1.1, 2.76], side: "f", mark: "T" },
      { box: [-0.075, 1.35, -2.77, 0.075, 1.455, -2.72], side: "b", mark: "T" },
      {
        box: [0.4, 0.7, -2.77, 0.95, 0.81, -2.66],
        side: "b",
        word: "TOYIB",
        color: "#5b6167",
        dn: 0.014,
      },
      {
        box: [-0.95, 0.7, -2.77, -0.4, 0.81, -2.66],
        side: "b",
        word: "HIBRIDA",
        color: "#5b6167",
        dn: 0.014,
        size: [0.2, 0.034],
      },
      {
        box: [-0.35, 1.305, -2.75, 0.35, 1.335, -2.72],
        side: "b",
        word: "ALPA",
        size: [0.36, 0.028],
      },
    ],
  }),
  ...both(V + "garage/toyota-innova-zenix-2023", {
    cap: [0.038, "T"],
    tex: [
      [
        /^(decal|dials)$/,
        [
          [0.68, 0.55, 0.99, 0.65, "#111", { word: "TOYIB" }],
          [0.68, 0.65, 0.99, 0.72, "#111"],
        ],
      ],
    ],
    swaps: [
      { box: [-0.46, 1.32, 0.575, -0.37, 1.378, 0.612], side: "b", mark: "T" },
      { box: [-0.11, 0.98, 2.8, 0.11, 1.14, 2.87], side: "f", mark: "T" },
      { box: [-0.09, 1.26, -2.87, 0.09, 1.39, -2.81], side: "b", mark: "T" },
      { box: [0.38, 0.99, -2.83, 0.82, 1.055, -2.77], side: "b", word: "INOPAH" },
      { box: [-0.82, 0.94, -2.83, -0.38, 1.055, -2.74], side: "b", word: "HIBRIDA" },
      { box: [1.005, 1.238, 0.93, 1.03, 1.29, 1.12], side: "l", word: "HIBRIDA" },
      { box: [-1.03, 1.238, 0.93, -1.005, 1.29, 1.12], side: "r", word: "HIBRIDA" },
    ],
  }),
  ...both(V + "showroom/toyota-supra-mk4", {
    cap: [0.06, "T"],
    tex: [
      [
        /^plate$/,
        [[0.03, 0.04, 0.97, 0.96, "#e8e8e8", { word: "TOYIB", flip: true, color: "#4a4f55" }]],
      ],
      [
        /^interior$/,
        [[0, 0.47, 0.28, 0.6, "#fff", { word: "TOYIB", flip: true, color: "#d39a18" }]],
      ],
      [/^brembo$/, [[0, 0, 1, 1, null, { word: "BROMO", flip: true }]]],
    ],
    swaps: [
      { box: [-0.065, 0.71, 2.47, 0.065, 0.78, 2.56], side: "f", mark: "T" },
      { box: [-0.065, 1.0, -2.55, 0.065, 1.09, -2.5], side: "b", mark: "T" },
      { box: [0.45, 1.04, -2.5, 0.68, 1.11, -2.4], only: /badge/, side: "b", word: "TOYIB" },
      { box: [-0.68, 1.04, -2.5, -0.4, 1.11, -2.4], only: /badge/, side: "b", word: "SUPRI" },
    ],
  }),
  ...both(V + "garage/wuling-air-ev", {
    swaps: [
      {
        box: [-0.14, 0.9, 1.68, 0.14, 1.04, 1.727],
        only: /nothing/,
        add: true,
        side: "f",
        mark: "W",
        back: "#f3d27a",
        size: [0.27, 0.13],
      },
    ],
  }),
  ...both(V + "motorcycles/trail-mx", {
    swaps: [
      { box: [0.07, 0.99, -0.66, 0.11, 1.07, -0.4], only: /Graphics/, side: "l", word: "HANDUK" },
      { box: [-0.11, 0.99, -0.66, -0.07, 1.07, -0.4], only: /Graphics/, side: "r", word: "HANDUK" },
      { box: [0.055, 1.045, -1.08, 0.1, 1.085, -0.74], only: /Graphics/, side: "l" },
      { box: [-0.1, 1.045, -1.08, -0.055, 1.085, -0.74], only: /Graphics/, side: "r" },
      {
        box: [0.12, 0.74, 0.45, 0.14, 0.95, 0.58],
        only: /Trim|Metal/,
        side: "l",
        word: "SUWER",
        color: "#3a1a1a",
        rot: 60,
        size: [0.22, 0.045],
      },
      {
        box: [-0.14, 0.74, 0.45, -0.12, 0.95, 0.58],
        only: /Trim|Metal/,
        side: "r",
        word: "SUWER",
        color: "#3a1a1a",
        rot: -60,
        size: [0.22, 0.045],
      },
      {
        box: [0.125, 0.42, 0.61, 0.14, 0.7, 0.76],
        only: /Trim/,
        side: "l",
        word: "BANDEL",
        color: "#1b2530",
        rot: 65,
        size: [0.28, 0.045],
      },
      {
        box: [-0.14, 0.42, 0.61, -0.125, 0.7, 0.76],
        only: /Trim/,
        side: "r",
        word: "BANDEL",
        color: "#1b2530",
        rot: -65,
        size: [0.28, 0.045],
      },
      {
        box: [0.125, 0.355, -0.755, 0.135, 0.442, -0.615],
        side: "l",
        word: "DUIT",
        color: "#3a1a1a",
        back: "#f1f1f1",
        rot: -12,
        size: [0.135, 0.055],
      },
      {
        box: [-0.135, 0.355, -0.755, -0.125, 0.442, -0.615],
        side: "r",
        word: "DUIT",
        color: "#3a1a1a",
        back: "#f1f1f1",
        rot: 12,
        size: [0.135, 0.055],
      },
      { box: [0.165, 0.88, -0.845, 0.175, 0.97, -0.75], only: /Graphics/, side: "l", mark: "H" },
      { box: [-0.175, 0.88, -0.845, -0.165, 0.97, -0.75], only: /Graphics/, side: "r", mark: "H" },
      {
        box: [-0.06, 0.91, 0.92, 0.06, 0.995, 1.01],
        only: /Graphics/,
        side: "f",
        mark: "H",
        size: [0.09, 0.09],
      },
      { box: [-0.06, 1.084, -1.13, 0.06, 1.0905, -0.82], only: /Graphics/, side: "l" },
      { box: [-0.055, 0.59, -0.99, -0.04, 0.68, -0.82], only: /Graphics_0/, side: "r" },
      { box: [0.04, 0.59, -0.82, 0.055, 0.68, -0.64], only: /Graphics_0/, side: "l" },
      { box: [-0.05, 0.48, 1, -0.04, 0.63, 1.11], only: /Graphics_1/, side: "r" },
    ],
  }),
  // Built by art/world/rubicon.py, not in BASE: run with FROM.
  "bromo/rubicon": {
    swaps: [
      {
        box: [0.84, 0.78, 0.94, 0.9, 0.9, 1.18],
        only: /badge/,
        side: "l",
        word: "JIP",
        color: "#15181c",
      },
      {
        box: [-0.9, 0.78, 0.94, -0.84, 0.9, 1.18],
        only: /badge/,
        side: "r",
        word: "JIP",
        color: "#15181c",
      },
    ],
    tex: [
      [
        /^rubicon_logo$/,
        [
          [0, 0, 1, 1, null],
          [0.42, 0.79, 0.965, 0.87, undefined, { word: "RUBIK", color: "#15181c" }],
          [0.43, 0.895, 0.965, 0.98, undefined, { word: "RUBIK", color: "#15181c" }],
        ],
      ],
    ],
  },
  "bromo/rubicon-wheel": { hub: [0.045, "J"] },
  // Workshop rims and brakes.
  [V + "rims/bbs-rims"]: { hub: [0.075, "B"] },
  [V + "rims/e30-m5"]: { hub: [0.088, "B"] },
  [V + "rims/hrs-original"]: { hub: [0.07, "H"] },
  [V + "rims/hsr-rfg-arb"]: { hub: [0.095, "H"] },
  [V + "rims/melber-kreuzspeiche"]: { hub: [0.075, "M"] },
  [V + "rims/mst-demon-716"]: { hub: [0.066, "M"] },
  [V + "rims/mst-faster-gt-715"]: { hub: [0.066, "M"] },
  [V + "rims/mst-fission-718"]: { hub: [0.066, "M"] },
  [V + "rims/n40-ck11"]: { hub: [0.075, "N"] },
  [V + "rims/spoon-sw388"]: {
    hub: [0.05, "S"],
    tex: [[/^Spoon$/, [[0.79, 0.105, 0.95, 0.15, "#0c0c0c"]]]],
  },
  [V + "rims/work-vs-xx"]: { hub: [0.056, "W"] },
  [V + "rims/work-meister-l1"]: {
    hub: [0.055, "W"],
    tex: [
      [
        /^tampo$/,
        [
          [0, 0, 1, 1, null],
          [0.05, 0.42, 0.95, 0.68, undefined, { word: "WIRA WIRI", flip: true, color: "#1d3a9c" }],
        ],
      ],
    ],
  },
  [V + "rims/work-crag-s1j"]: {
    tex: [
      [
        /^rimB$/,
        [
          [0, 0.455, 1, 0.83, null],
          [0.02, 0.6, 0.98, 0.82, undefined, { word: "WIRA WIRI", flip: true, color: "#1d2f55" }],
          [0.02, 0.46, 0.66, 0.57, undefined, { word: "WIRA WIRI", flip: true, color: "#222" }],
        ],
      ],
    ],
  },
  [V + "rims/advan-gt"]: {
    tex: [
      [
        /^Material_52$/,
        [
          [0, 0, 1, 1, null],
          [0.02, 0.25, 0.98, 0.9, undefined, { word: "ADVOKAT" }],
        ],
      ],
      [/^Material_53$/, [[0, 0, 1, 1, "#000"]]],
    ],
  },
  [V + "rims/advan-oni-2"]: {
    tex: [
      [
        /^emblem$/,
        [
          [0, 0, 1, 1, null],
          [0.05, 0.2, 0.95, 0.75, undefined, { word: "ADVOKAT", flip: true }],
        ],
      ],
      [
        /^emblem\.001$/,
        [
          [0, 0, 1, 1, null],
          [0.05, 0.2, 0.95, 0.75, undefined, { word: "ADVOKAT", flip: true, color: "#111" }],
        ],
      ],
    ],
  },
  [V + "rims/enkei-rs05rr"]: {
    tex: [[/^badge$/, [[0.68, 0.7, 1, 0.8, "#292929"]]]],
    hub: [0.05, "EN"],
  },
  [V + "rims/rays-57cr"]: {
    swaps: [
      { box: [0.13, 0.085, 0.315, 0.151, 0.145, 0.41], side: "l" },
      {
        box: [0.12, 0.015, 0.12, 0.155, 0.165, 0.43],
        side: "l",
        word: "RAYAP",
        color: "#111",
        back: "#ffe100",
        rot: -19,
        size: [0.265, 0.062],
        at: [0.152, 0.09, 0.288],
      },
    ],
  },
  [V + "rims/veilside-andrew"]: {
    swaps: [
      {
        box: [0.07, 0.045, -0.39, 0.085, 0.16, -0.18],
        side: "l",
        word: "VILASAID",
        rot: 28,
        size: [0.22, 0.04],
      },
    ],
  },
  [V + "brakes/brembo"]: {
    swaps: [
      { box: [-9, -9, -9, 9, 9, 9], only: /BremboLogo/, side: "l", word: "BROMO", turn: true },
    ],
  },
  [V + "brakes/sport"]: {
    tex: [
      [
        /^BrakeDisk_Mat\d?$/,
        [
          [0.045, 0.545, 0.125, 0.87, "#a87c06"],
          [0.2, 0.545, 0.245, 0.87, "#a87c06"],
        ],
      ],
    ],
  },
};

import { type BufferGeometry, CircleGeometry, PlaneGeometry, SphereGeometry, Vector3 } from "three";
import { isCat } from "./catCoats";
import type { PetKind } from "./model";
import type { Pieces } from "./pieces";
import { lance, steel, ice, ink, shell as ivory } from "./mecha-armor";

const cream = "#fff8e6";
const palette: Record<PetKind, [shell: string, print: string, accent: string]> = {
  oyen: ["#ffac56", cream, "#f37d35"],
  kucing: ["#abeee0", "#168e99", "#ffc562"],
  persia: [cream, "#ec96ab", "#ffbbcb"],
  nila: ["#4e679d", "#fffdf7", "#ffd374"],
  shiba: ["#ffce72", cream, "#ac5732"],
  husky: ["#91daff", "#ffffff", "#ffffff"],
  panda: ["#fffdf0", "#474456", "#353345"],
  gorila: ["#554559", "#efc697", "#392c40"],
  naga: ["#131933", "#54f9ff", "#196adf"],
  pegasus: ["#fffaff", "#b092ee", "#ffe08a"],
  feniks: ["#ff8b2c", "#fff3ac", "#ef4033"],
  naga_merah: ["#bd282b", "#ffe498", "#ffae2c"],
  raptor: ["#425978", "#ffdd87", "#182f49"],
  kirana: ["#64d6c6", cream, "#f6ae39"],
  naga_mecha: [ink, ivory, ice],
  celestial: ["#fff6ff", "#4057c6", "#e5a849"],
  doberman: ["#47404f", "#facdad", "#29222f"],
  poodle: ["#fff2e9", "#ef8cad", "#ffbcd1"],
  samoyed: ["#697894", cream, "#354767"],
};

// Both the egg and its painted markings use the same tapered sphere and normals.
function curve(g: BufferGeometry, offset = 0) {
  const p = g.getAttribute("position"),
    n = g.getAttribute("normal");
  const normal = new Vector3();
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j);
    const radius = 0.36 * (1 - 0.15 * y);
    normal.set(x, (0.36 / 0.46) * (y + 0.15 * (1 - 2 * y * y)), z).normalize();
    n.setXYZ(j, normal.x, normal.y, normal.z);
    p.setXYZ(
      j,
      x * radius + offset * normal.x,
      y * 0.46 + offset * normal.y,
      z * radius + offset * normal.z,
    );
  }
  return g;
}

function printPaw(
  b: Pieces,
  color: string,
  longitude: number,
  latitude: number,
  size: number,
  tilt: number,
) {
  // Subdivide the large pad so the triangles follow the curvature at the edges.
  function pad(x: number, y: number, width: number, height: number, slant: number, main = false) {
    const g = main ? new PlaneGeometry(2, 2, 6, 6) : new CircleGeometry(1, 12);
    const p = g.getAttribute("position");
    for (let j = 0; j < p.count; j++) {
      // Bend the large pad's square grid into a circle, keeping the centre subdivided.
      const a = p.getX(j),
        h = p.getY(j);
      const u = main ? a * Math.sqrt(1 - 0.5 * h * h) : a;
      const v = main ? h * Math.sqrt(1 - 0.5 * a * a) : h;
      const dx = x + width * u + slant * v;
      const dy = y + height * v * (main && v < 0 ? 1 - 0.28 * (1 - u * u) ** 5 : 1);
      const lon = longitude + size * (dx * Math.cos(tilt) - dy * Math.sin(tilt));
      const lat = latitude + size * 0.78 * (dy * Math.cos(tilt) + dx * Math.sin(tilt));
      p.setXYZ(j, Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
    }
    b.geometry(curve(g, 0.003), color);
  }
  pad(0, -0.17, 0.36, 0.27, 0, true);
  for (const side of [-1, 1]) {
    pad(0.416 * side, 0.088, 0.117, 0.155, 0.058 * side);
    pad(0.15 * side, 0.312, 0.121, 0.174, 0.021 * side);
  }
}

// Follow the same oval as the shell so the chevrons meet cleanly at the front and back.
function mechaEgg(b: Pieces, armor: string, cyan: string) {
  function chevron(color: string, base: number, width: number, slope: number) {
    const band = new PlaneGeometry(2, 2, 40, 3);
    const p = band.getAttribute("position");
    for (let j = 0; j < p.count; j++) {
      const lon = p.getX(j) * Math.PI;
      const lat = base + width * p.getY(j) + slope * Math.abs(Math.sin(lon));
      p.setXYZ(j, Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
    }
    b.geometry(curve(band, 0.008), color);
  }
  chevron(armor, 0.22, 0.146, 0.43);
  chevron(cyan, -0.13, 0.037, 0.53);
  chevron(armor, -0.35, 0.123, 0.52);
  chevron(steel, -0.62, 0.067, 0.48);
  for (const side of [-1, 1]) {
    // Use the same faceted lances as the adult's visor and swept horns.
    lance(b, steel, [0.218 * side, 0.312, -0.033], [0.417 * side, 0.524, -0.241], 0.092, 0.123);
    lance(b, cyan, [0.221 * side, 0.33, 0.056], [0.417 * side, 0.524, -0.241], 0.036, 0.026);
    lance(b, armor, [0.116 * side, 0.379, 0.098], [0.147 * side, 0.576, 0.136], 0.041, 0.048);
  }
  const front: [number, number, number] = [Math.PI / 2, 0, 0];
  b.tube(steel, [0, -0.054, 0.349], 0.171, 0.208, 0.068, front, 8);
  b.tube(armor, [0, -0.054, 0.39], 0.153, 0.17, 0.026, front, 8);
  b.tube("#1262b8", [0, -0.054, 0.411], 0.122, 0.131, 0.021, front, 8);
  b.ring(cyan, [0, -0.054, 0.421], 0.112, 0.011, [0, 0, 0]);
  b.paw("#cbffff", [0, -0.054, 0.424], 0.159);
  printPaw(b, armor, Math.PI, 0.79, 0.45, 0);
}

// Paint Nila's gold and turquoise forehead strokes directly on the shell.
function nilaMark(b: Pieces, gold: string) {
  for (const side of [-1, 1]) {
    for (const inner of [true, false]) {
      const patch = new PlaneGeometry(2, 2, 2, 8);
      const p = patch.getAttribute("position");
      for (let j = 0; j < p.count; j++) {
        const t = (p.getY(j) + 1) / 2;
        const lat = inner ? 0.4 + 0.63 * t : 0.41 + 0.34 * t;
        const lon =
          side * (inner ? 0.04 + 0.32 * t * t : 0.34 + 0.28 * t) +
          p.getX(j) * (0.012 + 0.071 * Math.sin(Math.PI * t));
        p.setXYZ(j, Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
      }
      b.geometry(curve(patch, 0.004), inner ? gold : "#49eedc");
    }
  }
}

export function eggShell(b: Pieces, kind: PetKind): void {
  const [shell, print, accent] = palette[kind];
  b.geometry(curve(new SphereGeometry(1, 32, 20)), shell);
  if (kind === "naga_mecha") return mechaEgg(b, print, accent);
  if (kind === "nila") nilaMark(b, accent);
  if (kind === "celestial") {
    // The guardian's gold halo, pair of sapphire drops and forehead jewel.
    b.ring(accent, [0, 0.365, 0], 0.366, 0.016);
    for (const side of [-1, 1]) {
      b.tube(accent, [side * 0.366, 0.293, 0], 0.009, 0.009, 0.15);
      b.ball(print, [side * 0.366, 0.205, 0], [0.05, 0.054, 0.05]);
    }
    b.box(accent, [0, 0.253, 0.276], [0.127, 0.127, 0.03], 0.008, [-0.56, 0, Math.PI / 4]);
    b.box("#429ffe", [0, 0.267, 0.297], [0.092, 0.092, 0.025], 0.006, [-0.56, 0, Math.PI / 4]);
  }
  printPaw(b, print, 0, -0.055, 0.86, 0.09);
  printPaw(b, print, Math.PI, 0.04, 0.74, -0.23);
  for (const i of [-1, 1]) {
    printPaw(b, print, i * 1.38, kind === "shiba" ? -0.1 : 0.32, 0.54, -i * 0.33);
    printPaw(b, print, i * 1.98, -0.55, 0.48, i * 0.42);
    if (isCat(kind)) {
      // Rounded triangular ears with a smaller inset of pink.
      b.plume(
        shell,
        [i * 0.17, 0.25, 0],
        [i * 0.26, 0.4, 0],
        [i * 0.296, 0.505, 0],
        0.113,
        0.66,
        [1, 0, 0],
      );
      b.plume(
        kind === "nila" ? "#b6a8ea" : "#f58b98",
        [i * 0.206, 0.329, 0.063],
        [i * 0.26, 0.396, 0.069],
        [i * 0.282, 0.46, 0.032],
        0.055,
        0.4,
        [1, 0, 0],
      );
    } else if (kind === "poodle") {
      for (const j of [-1, 0, 1])
        b.ball(accent, [i * (0.32 + j * 0.021), 0.21 - j * 0.087, 0.04], [0.105, 0.106, 0.09]);
      b.ball(cream, [i * 0.08, 0.43, 0.04], [0.115, 0.096, 0.105]);
    } else if (kind === "samoyed") {
      b.plume(
        accent,
        [i * 0.152, 0.239, 0],
        [i * 0.244, 0.373, 0],
        [i * 0.264, 0.538, 0],
        0.104,
        0.88,
        [1, 0, 0],
      );
      b.plume(
        cream,
        [i * 0.18, 0.3, 0.087],
        [i * 0.237, 0.377, 0.09],
        [i * 0.255, 0.49, 0.045],
        0.052,
        0.45,
        [1, 0, 0],
      );
    } else if (kind === "doberman") {
      b.plume(
        accent,
        [i * 0.146, 0.276, 0.064],
        [i * 0.339, 0.396, 0.078],
        [i * 0.382, 0.145, 0.122],
        0.116,
        0.63,
        [0, 0, 1],
      );
    } else if (kind === "shiba") {
      b.ball(accent, [0.291 * i, 0.25, 0.055], [0.107, 0.179, 0.097], [0.26, 0, i * 0.64]);
    } else if (kind === "panda" || kind === "gorila") {
      b.ball(accent, [i * 0.244, 0.325, -0.02], [0.123, 0.129, 0.081]);
      b.ball(
        kind === "panda" ? "#68586a" : "#c78777",
        [i * 0.255, 0.336, 0.03],
        [0.077, 0.08, 0.04],
      );
    } else if (kind === "kirana") {
      b.loft(accent, [
        [i * 0.135, 0.32, 0, 0.063, 0.063],
        [i * 0.165, 0.431, 0, 0.063, 0.059],
        [i * 0.222, 0.509, -0.022, 0.047, 0.041],
        [i * 0.247, 0.573, -0.04, 0.027, 0.025],
        [i * 0.231, 0.632, -0.045, 0, 0],
      ]);
      b.plume(
        "#ff9d71",
        [i * 0.06, 0.408, 0.033],
        [i * 0.089, 0.534, 0.171],
        [0, 0.33, 0.245],
        0.063,
        0.68,
        [1, 0, 0],
      );
    } else if (kind === "raptor") {
      for (const j of [-1, 0, 1]) {
        const y = j * 0.119;
        b.plume(
          accent,
          [i * 0.25, y, 0.194],
          [i * 0.411, y + 0.053, 0.047],
          [i * 0.29, y + 0.084, -0.08],
          0.04,
        );
      }
    } else if (kind === "naga" || kind === "naga_merah" || kind === "celestial") {
      if (kind === "naga_merah") {
        b.plume(
          accent,
          [i * 0.207, 0.424, -0.032],
          [i * 0.341, 0.459, 0],
          [i * 0.381, 0.536, -0.031],
          0.036,
        );
      }
      b.plume(
        accent,
        [i * 0.148, 0.316, 0],
        [i * 0.272, 0.414, 0],
        [i * 0.256, 0.587, -0.12],
        0.087,
        0.93,
        [1, 0, 0],
      );
      b.plume(
        print,
        [i * 0.186, 0.357, 0.057],
        [i * 0.267, 0.46, 0.049],
        [i * 0.256, 0.587, -0.12],
        0.034,
        0.87,
        [1, 0, 0],
      );
    } else if (kind === "pegasus" || kind === "feniks") {
      for (let j = 0; j < 3; j++) {
        b.plume(
          j === 1 ? print : kind === "pegasus" ? shell : "#ffca38",
          [i * 0.29, -0.08, 0.01],
          [i * 0.46, -0.014 + 0.063 * j, -0.06],
          [i * (0.493 + 0.035 * j), 0.015 + 0.132 * j, -0.18],
          0.06,
        );
      }
    }
  }
  if (kind === "pegasus") b.ring(accent, [0, 0.417, 0], 0.137, 0.019);
  if (kind === "feniks" || kind === "gorila" || kind === "naga") {
    for (let j = -1; j <= 1; j++)
      b.plume(
        j ? accent : print,
        [j * 0.062, 0.398, 0.048],
        [j * 0.097, 0.506, 0],
        [j * 0.128, j ? 0.502 : 0.589, -0.097],
        0.059,
        0.69,
        [1, 0, 0],
      );
  }
}

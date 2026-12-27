import {
  CanvasTexture,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Group,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { vehiclePerformance } from "../../vehicles/performance.ts";
import type { COLUMNS } from "./steering-wheel";

// Centre, width, height and face angles in the GLB body frame, shared by both LODs.
type Panel = [
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  pitch: number,
  yaw?: number,
];
type Displays = [clock: Panel | null, instruments: Panel];
export const DISPLAYS: Partial<Record<keyof typeof COLUMNS, Displays>> = {
  "cung-raptor": [null, [0.48, 1.477, 1.259, 0.3, 0.091, -0.035]],
  "cung-supra": [null, [0.405, 0.937, 0.451, 0.335, 0.095, 0.157]],
  "cung-taycan": [
    [0, 0.971, 0.811, 0.285, 0.101, 0.026, -0.078],
    [0.544, 1.051, 0.906, 0.343, 0.114, 0.059],
  ],
  "cung-mini": [
    [0, 1.059, 0.401, 0.195, 0.093, 0.252],
    [0.401, 1.126, 0.394, 0.222, 0.089, 0.315],
  ],
  "family-mpv": [
    [0, 1.482, 0.883, 0.272, 0.155, 0.133],
    [-0.396, 1.357, 0.904, 0.326, 0.126, 0.45],
  ],
  "city-car": [
    [0, 1.179, 0.713, 0.36, 0.158, 0],
    [0.415, 1.213, 0.713, 0.346, 0.104, 0],
  ],
  "luxury-van": [
    [0, 1.368, 0.909, 0.306, 0.184, 0.449, 0.052],
    [-0.444, 1.323, 0.959, 0.252, 0.082, -0.196, 0.035],
  ],
  sedan: [
    [-0.012, 1.176, 0.684, 0.22, 0.122, 0.126],
    [0.427, 1.083, 0.763, 0.27, 0.078, 0.41],
  ],
  "baja-ev": [
    [0.016, 1.17, 0.71, 0.31, 0.088, 0, -0.146],
    [0.456, 1.101, 0.648, 0.35, 0.108, 0.091],
  ],
  "cung-m4-csl": [
    [-0.028, 1.066, 0.593, 0.311, 0.097, 0.37, -0.137],
    [0.42, 1.042, 0.667, 0.265, 0.079, 0.3],
  ],
};

export function displaySurface([x, y, z, w, h, pitch, yaw = 0]: Panel) {
  return new PlaneGeometry(w, h).rotateY(Math.PI).rotateX(pitch).rotateY(yaw).translate(x, y, z);
}

// The clock and skyline occupy the top of the atlas. The instrument strip uses
// the lower portion. Only the local driver owns a texture, never the cached car.
export function cabinDisplays(body: Group, model: keyof typeof COLUMNS) {
  const panels = DISPLAYS[model];
  if (!panels) return;
  const { sport, electric, nosKmh } = vehiclePerformance(model);
  const dialScale = (320 * panels[1][4]) / (96 * panels[1][3]);
  const speedScale = Math.ceil(nosKmh / 40) * 40;
  const accent = electric ? "#50e0ce" : sport ? "#fc724d" : "#9acbe9";
  const wide = panels[0] && panels[0][3] > 2.6 * panels[0][4];
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  const surfaces = panels.flatMap((panel, i) => {
    if (!panel) return [];
    const g = displaySurface(panel);
    const uv = g.getAttribute("uv");
    for (let j = 0; j < uv.count; j++)
      uv.setY(j, (i ? 1 + 94 * uv.getY(j) : 97 + 158 * uv.getY(j)) / 256);
    return [g];
  });
  const mesh = new Mesh(
    mergeGeometries(surfaces),
    new MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  mesh.name = "cabin-displays";
  body.add(mesh);
  const circle = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  function clock(time: string, night: boolean) {
    const sky = ctx.createLinearGradient(0, 0, 0, 160);
    sky.addColorStop(0, night ? "#0a1832" : "#104265");
    sky.addColorStop(1, night ? "#396b94" : "#65c5c3");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 320, 160);
    ctx.save();
    if (wide) ctx.transform(0.68, 0, 0, 1, 90, 0);
    ctx.fillStyle = "#ffda8b";
    circle(260, 43, 19);
    if (night) {
      ctx.fillStyle = sky;
      circle(267, 37, 17);
      ctx.fillStyle = "#b6daf1";
      for (let i = 0; i < 18; i++) circle(162 + ((i * 67) % 149), 7 + ((i * 19) % 58), 1.4);
    }
    // Monas against the city skyline.
    ctx.fillStyle = "#b2dbe6";
    ctx.fillRect(210, 55, 9, 71);
    ctx.fillRect(201, 51, 27, 6);
    ctx.fillRect(189, 112, 51, 8);
    ctx.fillStyle = "#ffbf63";
    circle(214, 41, 6);
    ctx.fillRect(214, 32, 4, 10);
    ctx.restore();
    let x = 0;
    for (const h of [30, 39, 32, 60, 44, 73, 50, 25, 28, 22, 29, 58, 45, 71, 53]) {
      ctx.fillStyle = "#0c2036";
      ctx.fillRect(x, 160 - h, 23, h);
      ctx.fillStyle = night ? "#ffc681" : "#4e8094";
      for (let j = 8; j < h - 3; j += 11) ctx.fillRect(x + 5, 160 - h + j, j % 3 === 0 ? 6 : 12, 3);
      x += 23;
    }
    ctx.fillStyle = "#f2fdff";
    ctx.font = wide ? "bold 68px sans-serif" : "bold 52px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(time, 18, wide ? 77 : 66, wide ? 130 : 164);
  }
  function dial(x: number, fraction: number) {
    ctx.save();
    ctx.translate(x, 209);
    ctx.scale(dialScale, 1);
    ctx.beginPath();
    ctx.arc(0, 0, 42, Math.PI * 0.78, Math.PI * 2.22);
    ctx.strokeStyle = electric ? "#205c68" : "#42637a";
    ctx.lineWidth = electric ? 7 : 3;
    ctx.stroke();
    if (electric && fraction > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, 42, Math.PI * 0.78, Math.PI * 0.78 + 4.5 * Math.min(fraction, 1));
      ctx.strokeStyle = accent;
      ctx.stroke();
    }
    ctx.rotate(-2.25);
    for (let i = 0; i <= 16; i++) {
      ctx.fillStyle =
        i > 13 ? (electric ? accent : "#fc865e") : i % 4 === 0 ? "#ddfdff" : "#7cb5dc";
      ctx.fillRect(-1.5, -40, 3, i % 4 === 0 ? 11 : 6);
      ctx.rotate(4.5 / 16);
    }
    ctx.rotate((-4.5 * 17) / 16 + 4.5 * Math.min(fraction, 1));
    ctx.fillStyle = electric ? accent : "#ff7250";
    ctx.fillRect(-2, -33, 4, 35);
    circle(0, 0, 5);
    ctx.restore();
  }
  let lastTime = "",
    lastSpeed = -1,
    lastRev = -1,
    lastGear = "",
    next = 0;
  return {
    update(speed: number, rpm: number, gear: string, time: string, night: boolean) {
      const now = performance.now();
      if (now < next) return;
      next = now + 125;
      const kmh = Math.round(Math.abs(speed) * 3.6);
      const rev = Math.round(rpm * 24);
      if (panels[0] && lastTime !== time) {
        clock(time, night);
        lastTime = time;
      } else if (kmh === lastSpeed && rev === lastRev && gear === lastGear) return;
      lastSpeed = kmh;
      lastRev = rev;
      lastGear = gear;
      ctx.fillStyle = "#091827";
      ctx.fillRect(0, 160, 320, 96);
      dial(60, rev / 24);
      dial(260, kmh / speedScale);
      // Keep the numeric reading in the HUD, including when the driver looks sideways.
      if (sport) {
        for (let i = 0; i < 12; i++) {
          ctx.fillStyle = i * 2 < rev ? (i >= 10 ? "#ff552d" : "#ffbd4d") : "#493138";
          ctx.fillRect(110 + i * 8.5, 170, 6, 8);
        }
      }
      ctx.fillStyle = electric ? "#123746" : "#1e3449";
      ctx.beginPath();
      ctx.moveTo(138, sport ? 184 : 174);
      ctx.lineTo(182, sport ? 184 : 174);
      ctx.lineTo(211, 256);
      ctx.lineTo(109, 256);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#94bed9";
      ctx.beginPath();
      ctx.roundRect(136, 198, 48, 33, 8);
      ctx.fill();
      ctx.fillStyle = "#102033";
      ctx.fillRect(143, 204, 34, 11);
      ctx.fillStyle = gear === "R" ? "#f3ffff" : "#f86654";
      ctx.fillRect(138, 219, 12, 5);
      ctx.fillRect(170, 219, 12, 5);
      texture.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      texture.dispose();
    },
  };
}

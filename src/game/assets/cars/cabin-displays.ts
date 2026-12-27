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
  "cung-velocity": [null, [0.384, 0.934, 0.751, 0.258, 0.063, 0.04]],
  "cung-raptor": [null, [0.48, 1.477, 1.259, 0.3, 0.091, -0.035]],
  "cung-supra": [null, [0.405, 0.937, 0.451, 0.335, 0.095, 0.157]],
  "cung-taycan": [
    [0, 0.971, 0.811, 0.285, 0.101, 0.026, -0.078],
    [0.544, 1.051, 0.906, 0.343, 0.114, 0.059],
  ],
  "cung-mini": [
    [0, 1.105, 0.413, 0.176, 0.09, 0.252],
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

const accents: Partial<Record<keyof typeof COLUMNS, string>> = {
  "cung-mini": "#ffb448",
  "city-car": "#64f5cd",
  "luxury-van": "#f0ce88",
  "cung-taycan": "#86e7ff",
  "cung-raptor": "#ff9c28",
  "cung-m4-csl": "#54caff",
  "cung-velocity": "#ff993e",
  "cung-supra": "#ff7253",
  sedan: "#ff6450",
  "baja-ev": "#f2bc99",
};

export function displaySurface([x, y, z, w, h, pitch, yaw = 0]: Panel) {
  return new PlaneGeometry(w, h).rotateY(Math.PI).rotateX(pitch).rotateY(yaw).translate(x, y, z);
}

// The model-specific clock occupies the top of the atlas. The instrument strip uses
// the lower portion. Only the local driver owns a texture, never the cached car.
export function cabinDisplays(body: Group, model: keyof typeof COLUMNS) {
  const panels = DISPLAYS[model];
  if (!panels) return;
  const { electric, nosKmh } = vehiclePerformance(model);
  const dialScale = (320 * panels[1][4]) / (96 * panels[1][3]);
  const speedScale = Math.ceil(nosKmh / 40) * 40;
  const accent = accents[model] ?? "#9acbe9";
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
  // Only the top half needs redrawing on a change of minute or light.
  function clock(time: string, night: boolean) {
    ctx.save();
    const sky = ctx.createLinearGradient(0, 0, 0, 160);
    sky.addColorStop(0, night ? "#09142a" : "#143550");
    sky.addColorStop(1, night ? "#213550" : "#347391");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 320, 160);
    // Put the reading above the touch controls, on the side nearest the driver.
    let x = 98;
    let y = wide ? 85 : 66;
    let width = 149;
    if (model === "family-mpv") {
      x = 222;
      ctx.fillStyle = "#ffda8b";
      circle(46, 43, 19);
      if (night) {
        ctx.fillStyle = sky;
        circle(53, 37, 17);
        ctx.fillStyle = "#b6daf1";
        for (let i = 0; i < 16; i++) circle(4 + ((i * 67) % 139), 7 + ((i * 19) % 58), 1.5);
      }
      ctx.fillStyle = "#b2dbe6";
      ctx.fillRect(103, 55, 9, 71);
      ctx.fillRect(94, 51, 27, 6);
      ctx.fillRect(82, 112, 51, 8);
      ctx.fillStyle = "#ffbf63";
      circle(107, 41, 6);
      ctx.fillRect(107, 32, 4, 10);
      let left = 0;
      for (const h of [30, 39, 32, 60, 28, 22, 29, 58, 45, 71, 53, 44, 56, 61]) {
        ctx.fillStyle = "#0c2036";
        ctx.fillRect(left, 160 - h, 23, h);
        ctx.fillStyle = night ? "#ffc681" : "#4e8094";
        for (let j = 8; j < h - 3; j += 11)
          ctx.fillRect(left + 5, 160 - h + j, j % 3 === 0 ? 6 : 12, 3);
        left += 23;
      }
    } else if (model === "luxury-van") {
      x = 254;
      y = 51;
      width = 111;
      ctx.fillStyle = night ? "#251b24" : "#4a3028";
      ctx.fillRect(0, 0, 320, 160);
      ctx.fillStyle = accent;
      for (const line of [87, 94, 101]) ctx.fillRect(143, line, 153, 3);
      const hour = Number(time.slice(0, 2)),
        minute = Number(time.slice(3));
      ctx.save();
      ctx.translate(77, 76);
      ctx.scale(0.84, 1);
      for (let i = 0; i < 12; i++) {
        ctx.fillRect(-3, -60, 6, 12);
        ctx.rotate(Math.PI / 6);
      }
      circle(0, 0, 6);
      const hourAngle = ((hour + minute / 60) * Math.PI) / 6;
      ctx.rotate(hourAngle);
      ctx.fillRect(-4, -32, 8, 33);
      ctx.rotate((minute * Math.PI) / 30 - hourAngle);
      ctx.fillRect(-2, -46, 4, 50);
      ctx.restore();
    } else if (model === "baja-ev") {
      ctx.fillStyle = night ? "#e8d8c1" : "#ffab61";
      ctx.beginPath();
      ctx.ellipse(242, 54, 19, 33, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = night ? "#554358" : "#bb5a39";
      ctx.fill(new Path2D("M0 139L82 106L121 124L201 46L274 117L320 93V160H0Z"));
      ctx.fillStyle = "#121e31";
      ctx.fill(new Path2D("M0 152L85 131L147 145L221 101L255 126L320 62V160H0Z"));
    } else if (model === "cung-m4-csl") {
      ctx.fillStyle = "#151821";
      ctx.fillRect(0, 0, 320, 160);
      ctx.fillStyle = "#156c94";
      ctx.fill(new Path2D("M106 160L201 0H237L142 160Z"));
      ctx.fillStyle = "#75ceee";
      ctx.fill(new Path2D("M162 160L257 0H270L175 160Z"));
      ctx.fillStyle = "#ff9356";
      ctx.fill(new Path2D("M229 160L320 8V56L259 160Z"));
      x = 89;
    } else if (model === "sedan") {
      ctx.fillStyle = night ? "#2b111e" : "#491926";
      ctx.fillRect(0, 0, 320, 160);
      // On short screens the exit button sits over the top edge of this display.
      x = 98;
      y = 132;
      ctx.save();
      const stripe = new Path2D("M-24 69L95 0H145L26 69Z");
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i === 4 ? "#ffce85" : "#e8463e";
        ctx.fill(stripe);
        ctx.translate(58, 0);
      }
      ctx.restore();
    } else if (model === "city-car") {
      ctx.fillStyle = night ? "#0f353e" : "#086164";
      ctx.fillRect(0, 0, 320, 160);
      ctx.fillStyle = "#0b2936";
      circle(250, 68, 57);
      ctx.fillStyle = accent;
      ctx.fill(new Path2D("M255 23L216 74H246L237 114L282 58H253Z"));
      ctx.fillRect(24, 91, 144, 6);
    } else if (model === "cung-mini") {
      x = 204;
      y = 72;
      ctx.fillStyle = "#211a31";
      ctx.fillRect(0, 0, 320, 160);
      for (const [i, color] of ["#f68732", "#f3b537", "#fbe6a3", "#261f39"].entries()) {
        ctx.fillStyle = color;
        circle(18, 112, 99 - i * 16);
      }
    } else {
      // Curved ribbon across the electric tourer's wide glass.
      x = 171;
      width = 123;
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = i === 2 ? "#bffafe" : "#698ad7";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-8, 8 + i * 16);
        ctx.bezierCurveTo(65, 20 + i * 23, 120, 240, 329, 42 + i * 18);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#fff9ed";
    ctx.font = wide ? "bold 72px sans-serif" : "bold 54px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(time, x, y, width);
    ctx.restore();
  }
  function dial(x: number, fraction: number) {
    ctx.save();
    ctx.translate(x, 209);
    ctx.scale(dialScale, 1);
    const ivory = model === "luxury-van" || model === "cung-supra";
    if (ivory) {
      ctx.fillStyle = model === "luxury-van" ? "#ede1c5" : "#e8e6e1";
      circle(0, 0, 44);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 42, Math.PI * 0.78, Math.PI * 2.22);
    ctx.strokeStyle = electric ? "#205c68" : accent;
    ctx.lineWidth = electric ? 7 : model === "cung-mini" ? 6 : 3;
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
        i > 13
          ? electric
            ? accent
            : "#fc865e"
          : ivory
            ? "#23303b"
            : i % 4 === 0
              ? "#ddfdff"
              : "#7cb5dc";
      ctx.fillRect(-1.5, -40, 3, i % 4 === 0 ? 11 : 6);
      ctx.rotate(4.5 / 16);
    }
    ctx.rotate((-4.5 * 17) / 16 + 4.5 * Math.min(fraction, 1));
    ctx.fillStyle = electric ? accent : "#ff7250";
    ctx.fillRect(-2, -33, 4, 35);
    circle(0, 0, 5);
    ctx.restore();
  }
  function read(value: string | number, x: number, size: number, color = accent) {
    ctx.fillStyle = color;
    ctx.font = "bold " + size + "px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(value), x, 208 + size * 0.35, 106);
  }
  function bars(x: number, y: number, count: number, power: number, step: number, height: number) {
    for (let i = 0; i < count; i++) {
      ctx.fillStyle =
        i < count * power ? (i >= count * 0.87 && !electric ? "#ff5636" : accent) : "#364250";
      ctx.fillRect(x + step * i, y, step - 3, height);
    }
  }
  function cluster(kmh: number, power: number, gear: string) {
    ctx.fillStyle = "#071420";
    ctx.fillRect(0, 160, 320, 96);
    const speed = kmh / speedScale;
    switch (model) {
      case "family-mpv":
        dial(60, power);
        dial(260, speed);
        ctx.fillStyle = "#1e3449";
        ctx.beginPath();
        ctx.moveTo(138, 174);
        ctx.lineTo(182, 174);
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
        break;
      case "cung-m4-csl":
      case "cung-velocity": {
        const spider = model === "cung-velocity";
        bars(16, 168, 18, power, 16, spider ? 16 : 10);
        read(kmh, spider ? 121 : 194, spider ? 52 : 58, "#fff9ee");
        read(gear, spider ? 239 : 68, 43);
        if (!spider) {
          ctx.fillStyle = accent;
          ctx.fillRect(22, 244, speed * 276, 5);
        }
        break;
      }
      case "city-car":
        dial(71, speed);
        read(kmh, 179, 61, "#dcfffa");
        read(gear, 265, 35);
        bars(121, 244, 12, power, 14, 6);
        break;
      case "cung-taycan":
        dial(50, power);
        dial(270, speed);
        read(kmh, 142, 50, "#c9f6ff");
        read(gear, 206, 35);
        break;
      case "cung-raptor":
        // Chunky off-road gauges climb toward the central gear indicator.
        for (let i = 0; i < 6; i++) {
          const height = 19 + i * 7;
          ctx.fillStyle = i < power * 6 ? accent : "#435262";
          ctx.fillRect(18 + i * 16, 237 - height, 12, height);
          ctx.fillStyle = i < speed * 6 ? "#9cd7eb" : "#435262";
          ctx.fillRect(290 - i * 16, 237 - height, 12, height);
        }
        ctx.fillStyle = accent;
        ctx.fillRect(119, 241, 82, 4);
        read(gear, 160, 50, "#fff5d1");
        break;
      case "baja-ev":
        dial(159, power);
        read(kmh, 59, 45, "#f8eada");
        read(gear, 259, 34);
        break;
      case "sedan":
        dial(65, power);
        read(kmh, 171, 51, "#fff3da");
        read(gear, 264, 40);
        bars(122, 169, 12, power, 14, 7);
        break;
      case "cung-mini":
        dial(85, speed);
        dial(235, power);
        read(gear, 160, 29, "#fff6cf");
        break;
      default:
        dial(56, power);
        dial(264, speed);
        read(gear, 160, 42);
        if (model === "cung-supra") bars(109, 241, 10, power, 10.5, 9);
    }
  }
  let lastTime = "",
    lastNight = false,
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
      if (panels[0] && (lastTime !== time || lastNight !== night)) {
        clock(time, night);
        lastTime = time;
        lastNight = night;
      } else if (kmh === lastSpeed && rev === lastRev && gear === lastGear) return;
      lastSpeed = kmh;
      lastRev = rev;
      lastGear = gear;
      cluster(kmh, rev / 24, gear);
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

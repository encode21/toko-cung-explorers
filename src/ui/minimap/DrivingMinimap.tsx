import { useLayoutEffect, useRef } from "react";
import { useCommunity } from "@/game/social/community";
import { drawTouringRoads, tourPoint } from "./touring-roads";
import { nearest, restAreas } from "@/game/touring/model";
import { inBromo, landmarks } from "@/game/bromo/model";
import { gangHalte, housePose, sameGang } from "@/game/gang/model";
import { useGang } from "@/game/gang/store";
import { useIncidents } from "@/game/incidents/store";
import { drivingPose, useDriveGuide } from "@/game/navigation/drive-guide";
import { pursuingCar } from "@/game/traffic/police";
import { ownVehicle, rideTelemetry } from "@/game/vehicles/runtime";
import { VISITOR_PARKING } from "@/game/world/jakarta";
import { TOWN_PARKING } from "@/game/world/visitor-parking";
import { useNet } from "@/net/net-store";
import { remoteStates } from "@/net/useWorldChannel";
import { inAirport, PARKING } from "@/game/airport/model";
import { drawAirport } from "./airport-layout";
import { drawRoute } from "./draw-route";
import { drawDrivingRoads } from "./driving-roads";
import { drivingView } from "./driving-view";
import { DRIVE_PALETTE } from "./map-palette";

const parking = [...TOWN_PARKING, ...VISITOR_PARKING].map(({ bounds: b }) => ({
  x: (b.minX + b.maxX) / 2,
  z: (b.minZ + b.maxZ) / 2,
}));
const ivory = "#fffef5";
const ink = "#153746";

function disc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  label?: string,
) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = ivory;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  if (label) {
    ctx.fillStyle = ivory;
    ctx.fillText(label, x, y + 0.5);
  }
}

function drawCompass(
  ctx: CanvasRenderingContext2D,
  view: ReturnType<typeof drivingView>,
  size: number,
) {
  const radius = size / 2;
  ctx.save();
  ctx.translate(radius, radius);
  ctx.rotate(view.rotation);
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 6 === 0 ? ivory : "#fffef588";
    ctx.fillRect(-0.8, -radius + 3, 1.6, i % 6 === 0 ? 5 : 2.5);
    ctx.rotate(Math.PI / 12);
  }
  ctx.restore();
  disc(ctx, view.northX, view.northY, 8, ink, "U");
  ctx.save();
  ctx.translate(view.originX, view.originY);
  ctx.scale(size < 150 ? 0.85 : 1, size < 150 ? 0.85 : 1);
  const beam = ctx.createLinearGradient(0, 0, 0, -44);
  beam.addColorStop(0, "#39bedcd9");
  beam.addColorStop(1, "#39bedc00");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-22, -44);
  ctx.lineTo(22, -44);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(10, 10);
  ctx.lineTo(0, 6);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fillStyle = ivory;
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = "#ffa415";
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(5, 5);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5, 5);
  ctx.fill();
  ctx.restore();
}

/** Heading-up navigation for road vehicles. The walking HUD and full map stay north-up. */
export function DrivingMinimap({ touch }: { touch: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    const size = touch ? 120 : 184;
    const middle = size / 2;
    const dpr = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
    element.width = element.height = Math.round(size * dpr);
    ctx.scale(element.width / size, element.height / size);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    const fade = ctx.createRadialGradient(middle, middle, middle * 0.55, middle, middle, middle);
    fade.addColorStop(0, "#fff");
    fade.addColorStop(0.8, "#ffffff9c");
    fade.addColorStop(1, "#ffffff00");
    let frame = 0,
      last = -Infinity;
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (time - last < 32) return;
      last = time;
      const pose = drivingPose(ownVehicle());
      if (!pose) return;
      const { inside, data } = useGang.getState();
      const gang = inside !== null ? data : null;
      const base = gang ? 94 : touch ? 178 : 230;
      const range = base + Math.min(160, Math.abs(rideTelemetry.speed) * 2.2);
      const view = drivingView(pose, size, range);
      const { originX, originY, rotation, scale, project } = view;
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.translate(originX, originY);
      ctx.rotate(rotation);
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(-pose.x, -pose.z);
      const airport = inAirport(pose.x, pose.z);
      if (airport) drawAirport(ctx);
      else drawDrivingRoads(ctx, pose.x, pose.z, scale, gang);
      const group = useCommunity.getState().inbox.touring;
      const [tx, tz] = tourPoint(pose.x, pose.z);
      const segment = nearest(tx, tz)?.segment;
      if (
        segment ||
        Math.hypot(pose.x + 158, pose.z - 850) < 300 ||
        Math.hypot(pose.x + 8495, pose.z - 2180) < 300
      ) {
        ctx.translate(pose.x - tx, pose.z - tz);
        drawTouringRoads(ctx, scale, segment?.route, group?.branch);
      }
      ctx.restore();
      if (!airport && !segment)
        drawRoute(
          ctx,
          (x) => (x - pose.x) * scale,
          (z) => (z - pose.z) * scale,
          !!gang,
          6,
        );
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, size, size);
      ctx.restore();

      // Symbols stay upright when the road rotates. Keep the immediate junction
      // clear of secondary destinations and prioritise an active route.
      const guide = useDriveGuide.getState();
      if (airport) {
        const lot = project(...PARKING);
        disc(ctx, lot.x, lot.y, 8, "#197d99", "P");
      } else if (gang) {
        const [ox, , oz] = gang.layout.origin;
        const [hx, , hz] = gangHalte(gang.layout);
        const stop = project(hx, hz);
        disc(ctx, stop.x, stop.y, 7, ink, "H");
        const home = gang.houses.find((h) => h.mine);
        if (home) {
          const p = housePose(home.number, gang.layout);
          const house = project(ox + p.x, oz + p.z);
          disc(ctx, house.x, house.y, 5, "#ffa415");
        }
      } else if (inBromo(pose.x, pose.z)) {
        for (const [, x, z] of landmarks) {
          const p = project(x, z);
          disc(ctx, p.x, p.y, 4, "#ffa415");
        }
      } else if (!guide.points.length) {
        let closest = Infinity;
        let lot: ReturnType<typeof project> | undefined;
        for (const spot of parking) {
          const p = project(spot.x, spot.z);
          const distance = Math.hypot(p.x - originX, p.y - originY);
          if (
            distance < 22 ||
            distance >= closest ||
            Math.hypot(p.x - middle, p.y - middle) > middle - 18
          )
            continue;
          closest = distance;
          lot = p;
        }
        if (lot) disc(ctx, lot.x, lot.y, 7, "#197d99", "P");
      }
      for (const stop of restAreas) {
        const p = project(stop.spawn[0], stop.spawn[2]);
        if (
          Math.hypot(p.x - middle, p.y - middle) < middle - 8 &&
          (segment || stop.id === group?.meeting)
        )
          disc(
            ctx,
            p.x,
            p.y,
            7,
            stop.id === group?.meeting ? "#dc513c" : ink,
            stop.id === group?.meeting ? "★" : "P",
          );
      }
      const members =
        group &&
        new Set(
          useNet
            .getState()
            .roster.filter((p) => group.members.some((m) => m.id === p.userId))
            .map((p) => p.id),
        );
      for (const remote of remoteStates.values()) {
        if (!sameGang(inside, remote.gangId) || remote.y < -5) continue;
        const p = project(remote.x, remote.z);
        if (members?.has(remote.id)) {
          const k = Math.min(1, (middle - 8) / Math.max(1, Math.hypot(p.x - middle, p.y - middle)));
          disc(ctx, middle + (p.x - middle) * k, middle + (p.y - middle) * k, 5, "#0ab58e");
        } else if (Math.hypot(p.x - middle, p.y - middle) <= middle - 5)
          disc(ctx, p.x, p.y, 3.5, DRIVE_PALETTE.remote);
      }
      const incident = useIncidents.getState().visible;
      if (!gang && incident) {
        const p = project(incident.at[0], incident.at[2]);
        disc(ctx, p.x, p.y, 7, "#dc513c", "!");
      }
      const patrol = pursuingCar();
      if (patrol) {
        const p = project(patrol.x, patrol.z);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(7, -5);
        ctx.quadraticCurveTo(7, 4, 0, 8);
        ctx.quadraticCurveTo(-7, 4, -7, -5);
        ctx.closePath();
        ctx.fillStyle = "#1865da";
        ctx.fill();
        ctx.strokeStyle = ivory;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = ivory;
        ctx.fillRect(-4, -1, 8, 2);
        ctx.restore();
      }
      drawCompass(ctx, view, size);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [touch]);
  return <canvas className="driving-minimap" ref={canvas} aria-hidden />;
}

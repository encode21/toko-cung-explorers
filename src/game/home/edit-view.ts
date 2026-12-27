import { Box3, MathUtils, PerspectiveCamera, Ray, Vector3 } from "three";
import { create } from "zustand";
import {
  floorArea,
  footprint,
  homeItem,
  tableSurface,
  type HomeWall,
  type Placement,
} from "./design.ts";
import { loftPlan } from "./loft-rooms.ts";
import { HOME_ORIGIN, homeRoom } from "./model.ts";

const { clamp } = MathUtils;
export const useEditView = create(() => ({
  left: 0,
  top: 0,
  width: 1,
  height: 1,
  canvasWidth: 1,
  x: 0,
  z: 0,
  y: 0.9,
  yaw: 0.35,
  pitch: 0.57,
  zoom: 1,
  standFocus: false,
  walkRun: false,
  walkX: 0,
  walkZ: 0,
}));
type Frame = ReturnType<typeof useEditView.getState>;

export function orbit(dx: number, dy: number) {
  useEditView.setState((v) => ({
    yaw: v.yaw - (dx * 4.8) / v.height,
    pitch: clamp(v.pitch + (dy * 2) / v.height, -0.18, 1.22),
  }));
}
export function zoomTo(zoom: number) {
  useEditView.setState({ zoom: clamp(zoom, 0.65, 2.5) });
}
export function focusRoom(level: number, floor: 0 | 1, player: readonly number[]) {
  const area = floorArea(level, floor);
  const same = floor === Number(!!homeRoom(level).loft && player[1]! >= homeRoom(level).loft!.y);
  useEditView.setState({
    x: same ? player[0]! - HOME_ORIGIN[0] : 0,
    z: same ? player[2]! - HOME_ORIGIN[2] : area.center,
    y: 0.9,
    pitch: 0.57,
    yaw: 0.35,
    zoom: 1,
    standFocus: false,
    walkRun: false,
    walkX: 0,
    walkZ: 0,
  });
}

export function focusItem(p: Placement) {
  const { yaw, width, height } = useEditView.getState();
  const [w, d, h] = footprint(p);
  const item = homeItem(p.itemId);
  const stand = item?.stand;
  const tank = item?.aquarium ? item.size : undefined;
  // Look through the long pane, including when placement turned the tank to fit.
  const tankZoom =
    tank &&
    clamp(
      6.7 /
        (Math.max(
          ((tank[0]! + tank[1]! * 0.34) * height) / (width * 0.83),
          (h + tank[1]! * 0.18) / 0.71,
        ) +
          tank[1]! * 0.42),
      0.65,
      2.35,
    );
  // Enlarge small shop previews while keeping the widest side visible beside the catalogue.
  const shopZoom = clamp(Math.min(2.35 / h, (4 * width) / (height * Math.hypot(w, d))), 1.1, 1.95);
  useEditView.setState({
    x: p.x,
    z: p.z,
    y: (p.height ?? 0) + (stand && w === d ? 0.62 : h * 0.5),
    yaw: tank
      ? (p.rotation * Math.PI) / 2 + 0.43
      : p.tableId
        ? (p.rotation * Math.PI) / 2 + 0.29
        : p.wall
          ? (p.rotation * Math.PI) / 2
          : yaw,
    pitch: p.wall ? 0.16 : tank ? 0.245 : stand && w !== d ? 0.32 : 0.51,
    standFocus: !!stand || !!tank,
    zoom:
      tankZoom ??
      (stand
        ? clamp(Math.min(4.1, (4.2 * width) / height) / Math.max(w, d), 0.65, 1.2)
        : p.pending
          ? shopZoom
          : p.wall
            ? 1.32
            : 1.13),
  });
}

export type Surface =
  | { kind: "table"; tableId: string; x: number; z: number }
  | { kind: "floor"; x: number; z: number }
  | { kind: "wall"; wall: HomeWall; along: number; centerY: number };

/** Render, handles and pointer rays share one perspective frustum in room-local metres. */
export function editView(level: number, floor: 0 | 1, v: Frame = useEditView.getState()) {
  const { w, back, front, y } = floorArea(level, floor);
  const room = homeRoom(level);
  const margin = 0.26;
  const distance = 6.7 / v.zoom;
  const dir = new Vector3(
    Math.sin(v.yaw) * Math.cos(v.pitch),
    Math.sin(v.pitch),
    Math.cos(v.yaw) * Math.cos(v.pitch),
  );
  const aim = new Vector3(
    clamp(v.x, -w / 2 + 0.75, w / 2 - 0.75),
    y + v.y,
    clamp(v.z, back + 0.75, front - 0.75),
  );
  const camera = new PerspectiveCamera(61, v.canvasWidth / v.height, 0.045, 180);
  // The catalogue covers the right of the canvas. Keep the same perspective centred in the exposed pane.
  camera.setViewOffset(
    v.canvasWidth,
    v.height,
    (v.canvasWidth - v.width) / 2,
    0,
    v.canvasWidth,
    v.height,
  );
  const eye = camera.position.copy(aim).addScaledVector(dir, distance);
  eye.x = clamp(eye.x, -w / 2 + margin, w / 2 - margin);
  eye.z = clamp(eye.z, back + margin, room.d / 2 - margin);
  // Do not look through the underside of the mezzanine when arranging downstairs.
  const ceiling =
    !floor && room.loft && Math.min(eye.z, aim.z) < room.loft.frontZ + 0.2
      ? room.loft.y - 0.32
      : room.h;
  eye.y = clamp(eye.y, y + 0.45, ceiling - margin);
  // Trace the actual solid sections, including lintels but leaving the doorways open.
  const loft = floor ? loftPlan(level) : null;
  const partitions =
    loft?.colliders.map(({ position, args }) => {
      const center = new Vector3(...position);
      center.y += y;
      const half = new Vector3(...args);
      return new Box3(center.clone().sub(half), center.add(half));
    }) ?? [];
  function partitionDistance(ray: Ray) {
    let nearest = Infinity;
    const contact = new Vector3();
    for (const box of partitions) {
      if (ray.intersectBox(box, contact))
        nearest = Math.min(nearest, ray.origin.distanceTo(contact));
    }
    return nearest;
  }
  if (partitions.length) {
    const boom = new Ray(aim, eye.clone().sub(aim).normalize());
    const limit = partitionDistance(boom);
    if (limit < aim.distanceTo(eye) + 0.12 && limit > 0.01)
      boom.at(Math.max(0.01, limit - 0.12), eye);
  }
  // Walls shorten the camera boom. Widen the view for large stands without
  // moving the eye outside the room or changing the player's chosen direction.
  if (v.standFocus) {
    camera.zoom = clamp(eye.distanceTo(aim) / distance, 0.68, 1);
    camera.updateProjectionMatrix();
  }
  camera.lookAt(aim);
  camera.updateMatrixWorld();
  const screen = (pos: Vector3) => {
    const projected = pos.project(camera);
    return [
      v.left + ((projected.x + 1) * v.canvasWidth) / 2,
      v.top + ((1 - projected.y) * v.height) / 2,
    ] as const;
  };
  const point = (x: number, z: number, height = 0) => screen(new Vector3(x, y + height, z));
  const center = (p: Placement) => point(p.x, p.z, (p.height ?? 0) + footprint(p)[2] / 2);
  function pointer(px: number, py: number) {
    const dest = new Vector3(
      ((px - v.left) * 2) / v.canvasWidth - 1,
      1 - ((py - v.top) * 2) / v.height,
      0.5,
    ).unproject(camera);
    return new Ray(eye, dest.sub(eye).normalize());
  }
  // A floor ray stops at the wall. A wall ray never extends through the floor.
  function surface(px: number, py: number, tables?: Placement[]): Surface | null {
    const ray = pointer(px, py);
    const { direction: d } = ray;
    const tx = d.x === 0 ? Infinity : ((d.x > 0 ? w / 2 : -w / 2) - eye.x) / d.x;
    const tz = d.z === 0 ? Infinity : ((d.z > 0 ? room.d / 2 : back) - eye.z) / d.z;
    const ground = d.y < 0 ? (y - eye.y) / d.y : Infinity;
    const divider = partitionDistance(ray);
    if (tables && d.y < 0) {
      let distance = Math.min(tx, tz, ground, divider);
      let result: Surface | null = null;
      for (const table of tables) {
        if (table.floor !== floor) continue;
        const top = tableSurface(table);
        if (!top) continue;
        const t = (y + top.height - eye.y) / d.y;
        if (t <= 0 || t >= distance) continue;
        const { x, z } = ray.at(t, new Vector3());
        if (Math.abs(x - top.x) <= top.w / 2 && Math.abs(z - top.z) <= top.d / 2) {
          distance = t;
          result = { kind: "table", tableId: table.id, x, z };
        }
      }
      return result;
    }
    if (loft && divider < Math.min(tx, tz, ground)) {
      const pos = ray.at(divider, new Vector3());
      for (const face of loft.faces) {
        const side = face.rotation % 2;
        if ((side ? d.x : d.z) * (face.rotation < 2 ? 1 : -1) >= 0) continue;
        const along = side ? pos.z : pos.x;
        if (
          Math.abs((side ? pos.x : pos.z) - face.plane) < 0.0001 &&
          along >= face.min &&
          along <= face.max
        )
          return { kind: "wall", wall: face.wall, along, centerY: pos.y - y };
      }
      return null;
    }
    if (!floor && room.loft && d.x > 0) {
      const { stairsX, stairsWidth, bottomZ, frontZ, y: rise } = room.loft;
      const t = (stairsX - stairsWidth / 2 - eye.x) / d.x;
      if (t > 0 && t < Math.min(ground, tx, tz)) {
        const pos = ray.at(t, new Vector3());
        if (
          pos.z >= frontZ &&
          pos.z <= bottomZ &&
          pos.y <= (rise * (bottomZ - pos.z)) / (bottomZ - frontZ)
        )
          return { kind: "wall", wall: "stairs", along: pos.z, centerY: pos.y };
      }
    }
    if (ground <= Math.min(tx, tz)) {
      const pos = ray.at(ground, new Vector3());
      return pos.z <= front ? { kind: "floor", x: pos.x, z: pos.z } : null;
    }
    const pos = ray.at(Math.min(tx, tz), new Vector3());
    const limit =
      !floor && room.loft && !(tx < tz && d.x > 0 && pos.z >= room.loft.frontZ)
        ? room.loft.y
        : room.h;
    if (pos.z > front + 0.0001 || pos.y > limit || pos.y < y) return null;
    const wall = tx < tz ? (d.x > 0 ? "right" : "left") : d.z > 0 ? "front" : "back";
    return { kind: "wall", wall, along: tx < tz ? pos.z : pos.x, centerY: pos.y - y };
  }
  function hit(px: number, py: number, placements: Placement[]) {
    const ray = pointer(px, py),
      box = new Box3(),
      contact = new Vector3();
    let nearest = partitionDistance(ray) ** 2,
      selected: Placement | undefined;
    for (const p of placements) {
      if (p.floor !== floor) continue;
      const [width, depth, height] = footprint(p);
      // Hit the mat below the contents rather than an invisible lid over the pen.
      const pickHeight = homeItem(p.itemId)?.penInset ? 0.032 : height;
      const bottom = y + (p.height ?? 0);
      box.min.set(p.x - width / 2 - 0.04, bottom, p.z - depth / 2 - 0.04);
      box.max.set(p.x + width / 2 + 0.04, bottom + pickHeight + 0.04, p.z + depth / 2 + 0.04);
      // A close-up can put the lens inside a tall cabinet. Its back face is not a pick target.
      if (box.containsPoint(eye) || !ray.intersectBox(box, contact)) continue;
      const range = eye.distanceToSquared(contact);
      if (selected?.tableId === p.id) continue;
      if (range < nearest || (p.tableId && p.tableId === selected?.id)) {
        selected = p;
        nearest = range;
      }
    }
    return selected;
  }
  return { camera, point, center, hit, surface };
}

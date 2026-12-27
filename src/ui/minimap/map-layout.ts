export type MapView = { width: number; height: number; range: number; x: number; z: number };
export function projectMapPoint(x: number, z: number, view: MapView) {
  const scale = Math.min(view.width, view.height) / view.range;
  return { x: (x - view.x) * scale + view.width / 2, y: (z - view.z) * scale + view.height / 2 };
}

/** Keep each group on its first real location, independent of pan or viewport edges. */
export function groupMapPins<T extends { x: number; y: number }>(pins: T[]) {
  const groups: { anchor: T; members: T[] }[] = [];
  for (const pin of pins) {
    const group = groups.find(
      ({ anchor }) => Math.abs(pin.x - anchor.x) < 48 && Math.abs(pin.y - anchor.y) < 48,
    );
    if (group) group.members.push(pin);
    else groups.push({ anchor: pin, members: [pin] });
  }
  return groups;
}

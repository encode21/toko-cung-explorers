import { create } from "zustand";
import { MathUtils, PerspectiveCamera, type Camera } from "three";
import { BOWLING, LANES } from "./layout.ts";

export const PINS = Array.from({ length: 4 }, (_, row) =>
  Array.from({ length: row + 1 }, (_, i) => ({ x: (i - row / 2) * 0.49, z: -8.2 - row * 0.43 })),
).flat();

const initial = {
  lane: 0,
  phase: "aim" as "aim" | "rolling" | "done",
  fallen: [] as number[],
  attempt: 1,
};

export const useBowling = create(() => initial);
export function rack(lane: number) {
  bowlingShot.travel = 0;
  useBowling.setState({ ...initial, lane });
}
export function roll() {
  if (useBowling.getState().phase === "aim") useBowling.setState({ phase: "rolling" });
}
export function scoreRoll(fallen: number[]) {
  const { attempt } = useBowling.getState();
  const done = attempt === 2 || fallen.length === PINS.length;
  useBowling.setState({ fallen, phase: done ? "done" : "aim", attempt: done ? attempt : 2 });
}

// The camera travels behind the ball, stopping short of the pin deck.
export const CAMERA_TRAVEL = 12.2;
export const bowlingShot = { travel: 0 };
export function bowlingCamera(camera: Camera) {
  const lane = LANES[useBowling.getState().lane]!;
  const x = BOWLING.block.x - lane.x;
  const z = BOWLING.block.z;
  const travel = bowlingShot.travel;
  // Include neighboring approaches while aiming, then follow the ball to the same pin deck.
  const wide = 1 - travel / CAMERA_TRAVEL;
  const tablet =
    camera instanceof PerspectiveCamera
      ? wide * (1 - MathUtils.smoothstep(camera.aspect, 4 / 3, 16 / 9))
      : 0;
  camera.position.set(
    x,
    3.5 - travel * 0.15 + 0.2 * wide + 3.1 * tablet,
    z - 8.2 + travel - 3.5 * wide - 0.44 * tablet,
  );
  camera.lookAt(x, 0.16, z - 0.5 + travel * 0.76 - 1.5 * tablet);
}

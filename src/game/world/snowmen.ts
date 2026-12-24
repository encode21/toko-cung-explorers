type Point = [number, number, number];
/** Where the children play: the city park, and each gang relative to its own origin. */
export const SNOW_PLAY: { taman: Point; gang: Point } = {
  taman: [106, -0.04, 69],
  gang: [-15, 0, -5],
};
export const SNOWMAN: Point = [-1.6, 0, -1.4];

/** The finished snowman in the city park, or in the gang at `origin`. */
export function snowmanAt(origin?: readonly number[] | null): Point {
  const [x, y, z] = origin ? SNOW_PLAY.gang : SNOW_PLAY.taman;
  return [
    (origin?.[0] ?? 0) + x + SNOWMAN[0],
    (origin?.[1] ?? 0) + y,
    (origin?.[2] ?? 0) + z + SNOWMAN[2],
  ];
}

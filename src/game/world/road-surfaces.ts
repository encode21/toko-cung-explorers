import { JAKARTA_GROUND_ROADS, JAKARTA_SIDEWALKS, JAKARTA_WALKS } from "./jakarta.ts";
import {
  ROADS,
  SIDEWALKS,
  DRIVEWAYS,
  PARKING,
  PEDESTRIAN,
  PEDESTRIAN_PAVING_Y,
  contains,
} from "./outdoor-layout.ts";
import { surfaceContours, visibleStrips } from "./road-geometry.ts";
export const ROAD_STYLE = {
  width: 6.4,
  laneWidth: 3.2,
  asphaltY: 0.042,
  sidewalkY: 0.085,
  curbY: 0.075,
  curbHeight: 0.15,
  asphalt: "#343b43",
};
// Roads extend past the playable bounds into the existing fog.
export const ROAD_EXTENSIONS = JAKARTA_GROUND_ROADS.map(({ bounds }) => bounds);
export const ASPHALT_CONTOURS = surfaceContours(ROADS, [], 1.1, ROAD_EXTENSIONS);
export const WALK_CONTOURS = surfaceContours(SIDEWALKS, [], 1.1, JAKARTA_SIDEWALKS);
export const CITY_WALK_STRIPS = visibleStrips(JAKARTA_WALKS, [...SIDEWALKS, ...ROADS]);
export const CITY_ROAD_STRIPS = visibleStrips(JAKARTA_GROUND_ROADS, ROADS);
export const DRIVE_CONTOURS = surfaceContours([...DRIVEWAYS, ...PARKING], ROADS, 0.1);

// The plaza tiles are batched visuals. Without a transition the player hits the
// sidewalk's exposed 12.5 cm edge at low joystick speeds. Bury the other edges
// below ground so walking in from the side doesn't create another step.
function shopFrontRamp() {
  const left = DRIVEWAYS.find((zone) => zone.id === "parking-entry")!.maxX;
  const right = DRIVEWAYS.find((zone) => zone.id === "pickup-entry")!.minX;
  const walk = PEDESTRIAN.find((zone) => zone.id === "shop-front-walk")!;
  const curb = SIDEWALKS.find((b) => contains(b, { x: 0, z: walk.maxZ }))!;
  const buried = -0.05;
  const profile = [
    [walk.minZ - 1.3, buried],
    [walk.minZ, PEDESTRIAN_PAVING_Y],
    [curb.minZ, ROAD_STYLE.sidewalkY],
    [walk.maxZ, buried],
  ] as const;
  const vertices = [];
  for (const [z, y] of profile) {
    vertices.push(left - 1, buried, z, left, y, z);
    vertices.push(right, y, z, right + 1, buried, z);
  }
  const indices = [];
  for (let row = 0; row < profile.length - 1; row++) {
    for (let col = 0; col < 3; col++) {
      const i = row * 4 + col;
      indices.push(i, i + 4, i + 5, i, i + 5, i + 1);
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
export const SHOP_FRONT_RAMP = shopFrontRamp();

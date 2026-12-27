import { JAKARTA_GROUND_ROADS, JAKARTA_SIDEWALKS, JAKARTA_WALKS } from "./jakarta.ts";
import { ROADS, SIDEWALKS, DRIVEWAYS, PARKING } from "./outdoor-layout.ts";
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

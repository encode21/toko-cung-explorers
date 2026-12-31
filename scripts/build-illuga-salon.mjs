// Rebuild from the supplied Aether / Illuga fitting. See aether-illuga-v1.txt.
import { buildPaintedSalon } from "./build-painted-salon.mjs";

await buildPaintedSalon({
  cut: "illuga",
  title: "Illuga",
  meshName: "Illuga_Hair",
  source: "aether-illuga-v1.glb",
  dimensions: 1024,
  edge: 640,
  fill: 166,
  size: 512,
});

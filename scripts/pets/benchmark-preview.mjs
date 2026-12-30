// Actual R3F preview. Count draw vertices in this isolated page, excluding the plinth-only frame.
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { addAfterEffect } from "@react-three/fiber";
import { PetPreview } from "@/ui/hud/PetPreview";
const vertices = new WeakMap();
for (const name of ["drawElements", "drawArrays"]) {
  const draw = WebGL2RenderingContext.prototype[name];
  WebGL2RenderingContext.prototype[name] = function (...args) {
    const count = name === "drawElements" ? args[1] : args[2];
    vertices.set(this.canvas, (vertices.get(this.canvas) ?? 0) + count);
    return draw.apply(this, args);
  };
}
const view = createRoot(document.querySelector("main"));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
import { lineup } from "./benchmark-lineup.mjs";
window.checkCatalog = async () => {
  const times = [];
  const sheet = document.createElement("canvas");
  sheet.width = 1500;
  sheet.height = 900;
  const ctx = sheet.getContext("2d");
  ctx.fillStyle = "#e9eff9";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  for (const [i, kind] of lineup.entries()) {
    const start = performance.now();
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(Error("No visible model in PetPreview: " + kind)),
        6000,
      );
      const stop = addAfterEffect(() => {
        const canvas = document.querySelector(".pet-stage canvas");
        if (!canvas) return;
        const count = vertices.get(canvas) ?? 0;
        vertices.set(canvas, 0);
        if (count < 2500) return;
        ctx.drawImage(canvas, 300 * (i % 5), 300 * Math.floor(i / 5), 300, 300);
        times.push({ kind, ms: Math.round(performance.now() - start) });
        clearTimeout(timeout);
        stop();
        resolve();
      });
      view.render(createElement(PetPreview, { kind, stage: 3, bond: 500 }));
    });
    view.render(null);
    await nextFrame();
    await nextFrame();
    if (document.querySelector(".pet-stage")) throw Error("Preview remained open");
  }
  return { times, sheet: sheet.toDataURL("image/webp", 0.93) };
};

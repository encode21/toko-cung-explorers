/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

/** The same illuminated fascia faces the street and the main gallery. */
export function MotorWordmark({ width }: { width: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 448;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createLinearGradient(0, 0, 0, 448);
    gradient.addColorStop(0, "#14191f");
    gradient.addColorStop(0.5, "#29333b");
    gradient.addColorStop(1, "#10151c");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 2048, 448);
    ctx.translate(149, 224);
    ctx.transform(1, 0, -0.25, 1, 0, 0);
    ctx.shadowBlur = 24;
    ctx.shadowColor = "#ffb05477";
    for (const [i, color] of ["#a36c3c", "#edb975", "#ffe2ae"].entries()) {
      ctx.fillStyle = color;
      ctx.fillRect(i * 68, -82, 48, 164);
    }
    ctx.shadowColor = "#ffedd559";
    ctx.fillStyle = "#fff8ea";
    ctx.font = "900 192px system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.letterSpacing = "10px";
    ctx.fillText("CUNG MOTOR", 249, 0, 1500);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh>
      <planeGeometry args={[width, (width * 448) / 2048]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

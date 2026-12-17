// The single-file preview does not need Drei's remote font download.
import { useEffect, useMemo, type ReactNode } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

export function Text({
  children,
  color,
  fontSize,
  position,
  outlineColor,
  maxWidth,
}: {
  children: ReactNode;
  color: string;
  fontSize: number;
  position?: [number, number, number];
  outlineColor?: string;
  maxWidth?: number;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const font = "500 96px system-ui, sans-serif";
    const title = String(children);
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(title).width) + 40;
    canvas.height = 144;
    ctx.font = font;
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    if (outlineColor) {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 16;
      ctx.strokeText(title, 20, 72);
    }
    ctx.fillStyle = color;
    ctx.fillText(title, 20, 72);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, [children, color, outlineColor]);
  useEffect(() => () => texture.dispose(), [texture]);
  const width = Math.min(maxWidth ?? Infinity, (fontSize * texture.image.width) / 96);
  return (
    <mesh position={position ?? [0, 0, 0]}>
      <planeGeometry args={[width, fontSize * 1.5]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

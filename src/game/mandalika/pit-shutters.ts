import * as T from "three";

/** One painted sheet for the numbered doors. Match the pitch and slight skew of paddock.glb. */
export function pitShutters(colors: string[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let number = 1; number <= 38; number++) {
    const i = number - 1;
    const u = (i % 8) * 128,
      v = Math.floor(i / 8) * 96;
    const color = colors[Math.floor(i / 3) % colors.length]!;
    ctx.setTransform(1, 0, 0, 1, u, v);
    ctx.fillStyle = "#d6d9d6";
    ctx.fillRect(0, 0, 128, 96);
    ctx.fillStyle = "#adb6b9";
    for (let y = 4; y < 96; y += 6) ctx.fillRect(0, y, 128, 1);
    ctx.fillStyle = "#273439";
    ctx.fillRect(0, 0, 128, 7);
    ctx.fillRect(0, 88, 128, 8);
    for (let x = 6; x < 120; x += 24) {
      ctx.fillStyle = "#182731";
      ctx.fillRect(x, 21, 19, 15);
      ctx.fillStyle = "#607983";
      ctx.fillRect(x + 1, 22, 17, 6);
    }
    ctx.fillStyle = color;
    ctx.fillRect(0, 49, 128, 31);
    ctx.fillStyle = "#172531";
    ctx.fillRect(42, 43, 44, 43);
    ctx.fillStyle = "#fff9e5";
    ctx.font = "italic 900 31px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(number).padStart(2, "0"), 64, 76, 38);
    ctx.transform(1, 0, -0.35, 1, 22, 0);
    for (const x of [12, 20, 102, 110]) ctx.fillRect(x, 55, 5, 19);

    const x = -4.4 + (20 - number) * 6.635;
    const z = -31.28 - x * 0.0024;
    const k = positions.length / 3;
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ] as const) {
      positions.push(x + dx * 3.04, 0.06 + dy * 3.66, z);
      uv.push((u + 64 + dx * 63) / canvas.width, 1 - (v + 95 - dy * 94) / canvas.height);
    }
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return { geometry, map };
}

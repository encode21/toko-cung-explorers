import * as T from "three";

// Cast letters on the two entrance plinths. The coordinates are outlines on
// a ten-unit cap height. Both words share one mesh, including their returns.
const outlines = {
  A: [0, 0, 3.1, 10, 5.9, 10, 9, 0, 6.6, 0, 6.05, 2, 2.95, 2, 2.4, 0],
  L: [0, 0, 0, 10, 2.3, 10, 2.3, 2.1, 6.6, 2.1, 6.6, 0],
  U: [
    0, 10, 2.3, 10, 2.3, 3, 3.1, 2, 4.9, 2, 5.7, 3, 5.7, 10, 8, 10, 8, 2.4, 7.3, 1, 5.6, 0, 2.4, 0,
    0.7, 1, 0, 2.4,
  ],
  N: [0, 0, 0, 10, 2.3, 10, 6, 4, 6, 10, 8.2, 10, 8.2, 0, 6, 0, 2.2, 6.1, 2.2, 0],
  "-": [0, 4, 0, 5.8, 4.2, 5.8, 4.2, 4],
  M: [0, 0, 0, 10, 2.5, 10, 5, 5.5, 7.5, 10, 10, 10, 10, 0, 7.8, 0, 7.8, 6, 5, 1.6, 2.2, 6, 2.2, 0],
  G: [
    8.4, 5.8, 8.4, 1.6, 6.5, 0.2, 4.6, 0, 2, 0.6, 0.4, 2.4, 0, 5, 0.5, 7.7, 2.4, 9.5, 4.6, 10, 6.9,
    9.6, 8.25, 8.5, 6.8, 6.9, 5.7, 7.8, 4.4, 7.95, 3, 7.3, 2.3, 5.3, 2.65, 3.2, 3.9, 2.1, 5.6, 2.1,
    6.3, 2.6, 6.3, 4, 4.5, 4, 4.5, 5.8,
  ],
};

export function parkLetters() {
  const shapes: T.Shape[] = [];
  for (const [text, center] of [
    ["ALUN-ALUN", -7],
    ["MALANG", 7],
  ] as const) {
    const glyphs = [...text].map((key) => outlines[key as keyof typeof outlines]);
    const width = glyphs.map((g) => Math.max(...g.filter((_, i) => i % 2 === 0)));
    const gap = 2.45;
    const scale = 7.29 / (width.reduce((a, b) => a + b) + gap * (text.length - 1));
    let x = center - 7.29 / 2;
    glyphs.forEach((outline, i) => {
      function points(coords: number[]) {
        const result: T.Vector2[] = [];
        for (let j = 0; j < coords.length; j += 2)
          result.push(new T.Vector2(x + coords[j]! * scale, coords[j + 1]! * 0.109));
        return result;
      }
      const shape = new T.Shape(points(outline));
      if (text[i] === "A") shape.holes.push(new T.Path(points([3.4, 3.9, 5.6, 3.9, 4.5, 7.7])));
      shapes.push(shape);
      x += scale * (width[i]! + gap);
    });
  }
  return new T.ExtrudeGeometry(shapes, {
    depth: 0.23,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 1,
  }).translate(0, 0, -0.23);
}

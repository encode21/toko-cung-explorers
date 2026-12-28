/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { type Group, MeshStandardMaterial, PlaneGeometry } from "three";
import { MountainLantern } from "../mountain/MountainLantern";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { carBays, jeepBays, visitorBays } from "./jemplang-parking";
import { post } from "./model";
import { contactShadowMaterial } from "../world/contact-shadows";
import { postBuildings, postZ, stalls, tables } from "./places";
import { shadeRoad } from "./sand-material";

// Reuse the mountain road's aggregate, worn paint and rain response. The two
// surfaces share a curb at local z = -24. UVs run south to north on the plane.
function surface(width: number, depth: number) {
  const g = new PlaneGeometry(width, depth);
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width, (1 - uv.getY(i)) * depth);
  return g;
}
const lot = surface(82, 64),
  terrace = surface(66, 12);
const asphalt = new MeshStandardMaterial({ color: "#575655", roughness: 0.95 });
asphalt.onBeforeCompile = (shader) =>
  shadeRoad(
    shader,
    `
  vec2 lot = roadAt - vec2(43.,24.);
  float edge = min(41.-abs(lot.x+2.),32.-abs(lot.y-8.));
  diffuseColor.rgb += vec3(.062,.043,.023)*(1.-smoothstep(.0,3.,edge));
  tracks = max(wheel(lot.x+3.,1.9),wheel(lot.y-5.,1.8));
  // Pedestrian crossing from the rental row to the counter.
  if (abs(lot.x+13.) < 1.65 && lot.y < -17. && lot.y > -23.8)
    white = .82*dash(1.,.5);
  if (lot.x < 23.) paint = stripe(lot.y+23.45,.07);
`,
  );
const paving = new MeshStandardMaterial({ color: "#8c8277", roughness: 1 });
paving.onBeforeCompile = (shader) =>
  shadeRoad(
    shader,
    `
  vec2 grid = roadAt / vec2(.56,.28);
  grid.x += .5*mod(floor(grid.y),2.);
  vec2 d = abs(fract(grid)-.5);
  vec2 aa = max(fwidth(roadAt / vec2(.56,.28)), vec2(.002));
  vec2 seam = smoothstep(.47-aa*.5,.47+aa*.5,d);
  float line = max(seam.x,seam.y);
  float shadeBrick = texture2D(hollows, floor(grid)/128.).r;
  float detail = 1.-smoothstep(14.,42.,length(vViewPosition));
  diffuseColor.rgb *= (.83+.29*shadeBrick)*(1.-.38*line*detail);
  diffuseColor.rgb *= .68+.32*smoothstep(2.,6.,roadAt.y);
`,
  );

// Local metres relative to the arrival point. Keep both through lanes open.
const shadowPlane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const contacts: OutdoorPart[] = tables.map(([x, z]) => ({
  p: [x - post[0], 0.038, z - post[2]],
  s: [3.1, 1, 3.3],
  color: "#fff",
}));
const paint: OutdoorPart[] = [],
  trim: OutdoorPart[] = [];
trim.push(
  { p: [24, 1.4, 40], s: [0.16, 2.8, 0.16], color: "#545951" },
  { p: [24, 2.9, 40], s: [6, 1.25, 0.14], color: "#ede9d9" },
  { p: [24, 2.9, 40], s: [5.86, 1.11, 0.16], color: "#155447" },
);
for (const row of [carBays, jeepBays, visitorBays]) {
  row.forEach(({ x, z, yaw }, i) => {
    for (const side of i ? [2] : [-2, 2])
      paint.push({
        p: [x - side * Math.cos(yaw), 0.072, z - side * Math.sin(yaw)],
        s: [0.13, 0.025, 7],
        ry: yaw,
        color: "#f1e6bf",
      });
  });
}
// The eleven player bays match WorldBromo::rent. Short T marks leave the road visible.
for (let i = 0; i <= 11; i++) {
  const x = -27.5 + i * 5;
  paint.push(
    { p: [x, 0.069, -16.2], s: [0.11, 0.02, 1.6], color: "#eee5ce" },
    { p: [x, 0.069, -17], s: [0.85, 0.02, 0.11], color: "#eee5ce" },
  );
}
for (let x = -42.5; x < 20; x++) {
  if (Math.abs(x + 13) < 2 || Math.abs(x + 26) < 2 || Math.abs(x - 10) < 2) continue;
  trim.push({
    p: [x, 0.064, -24.15],
    s: [0.99, 0.15, 0.32],
    color: Math.floor(x / 2) % 2 ? "#e4ded0" : "#494944",
  });
}
const front = postZ - post[2];
for (const [id, , worldX] of postBuildings) {
  const x = worldX - post[0];
  contacts.push({ p: [x, 0.04, front + 3.7], s: [12, 1, 6.5], color: "#fff" });
  // Shallow striped canvas valances below the eaves. Keep the counter and lamps clear.
  const accent = id === "warung" ? "#af412c" : id === "ticket" ? "#315978" : "#236153";
  if (id !== "ranger") {
    for (let i = -9; i <= 9; i++) {
      const color = i % 2 ? "#f8e4b7" : accent;
      trim.push(
        { p: [x + i * 0.46, 2.88, front + 5.6], s: [0.46, 0.05, 0.85], rx: 0.29, color },
        { p: [x + i * 0.46, 2.65, front + 6], s: [0.46, 0.23, 0.045], color },
      );
    }
  }
  trim.push(
    { p: [x, 2.98, front + 5.35], s: [10.4, 0.17, 0.18], color: "#553b29" },
    { p: [x, 3.62, front + 5.44], s: [5.28, 0.71, 0.04], color: "#1d473e" },
  );
  // Price boards at the counters and the visitor information board.
  if (id !== "ranger") {
    trim.push(
      { p: [x, 0.8, front + 2.45], s: [3.8, 0.78, 0.08], color: "#e3b268" },
      { p: [x, 0.8, front + 2.5], s: [3.65, 0.66, 0.04], color: "#243936" },
    );
  }
}
// Draw the arrow with the board so it also works with fonts lacking arrow glyphs.
trim.push({ p: [6.65, 3.52, 24.88], s: [0.095, 0.84, 0.045], color: "#fffef5" });
for (const side of [-1, 1]) {
  trim.push(
    {
      p: [6.65 + side * 0.14, 3.8, 24.88],
      s: [0.1, 0.46, 0.045],
      rz: side * 0.74,
      color: "#fffef5",
    },
    { p: [4 + side * 2.65, 1.75, 25], s: [0.18, 3.5, 0.18], color: "#545951" },
    { p: [4 + side * 2.65, 0.4, 25], s: [0.45, 0.8, 0.45], color: "#898478" },
  );
}
trim.push(
  { p: [4, 3.55, 25], s: [7.3, 1.68, 0.16], color: "#ede9d9" },
  { p: [4, 3.55, 25], s: [7.16, 1.54, 0.2], color: "#155447" },
);

export function Jemplang() {
  const group = useRef<Group>(null);
  const get = useThree((s) => s.get);
  useEffect(() => {
    // Prepare the paving and lanterns while the post is still out of sight.
    const { gl, camera, scene } = get();
    gl.compile(group.current!, camera, scene);
  }, [get]);
  return (
    <group ref={group} name="Pos Jemplang" position={[post[0], 850, post[2]]}>
      <mesh
        position={[-2, 0.054, 8]}
        rotation-x={-Math.PI / 2}
        material={asphalt}
        geometry={lot}
        receiveShadow
        dispose={null}
      />
      <mesh
        position={[-12, 0.026, -30]}
        rotation-x={-Math.PI / 2}
        material={paving}
        geometry={terrace}
        receiveShadow
        dispose={null}
      />
      <OutdoorBatch
        items={contacts}
        geometry={shadowPlane}
        material={contactShadowMaterial}
        shadows={false}
      />
      <OutdoorBatch items={paint} shadows={false} />
      <OutdoorBatch items={trim} />
      <Text position={[24, 2.9, 39.9]} rotation-y={Math.PI} fontSize={0.51} color="#fffef5">
        P · Pengunjung
      </Text>
      <Text position={[3.55, 3.55, 24.88]} rotation-y={Math.PI} fontSize={0.57} color="#fffef5">
        Jakarta via GT Pakis
      </Text>
      <Text position={[4, 3.55, 25.12]} fontSize={0.6} color="#fffef5">
        Pos Jemplang
      </Text>
      {postBuildings.map(([id, name, x]) => {
        const menu = stalls.find((s) => s.id === id);
        return (
          <group key={id} position={[x - post[0], 0, front]}>
            <Text fontSize={0.46} maxWidth={5.2} position={[0, 3.62, 5.48]} color="#fff6dc">
              {name}
            </Text>
            {id !== "ranger" && (
              <Text fontSize={0.29} position={[0, 0.8, 2.54]} color="#fff3c4">
                {menu
                  ? menu.label + "   Rp" + menu.price.toLocaleString("id-ID")
                  : "SEWA JIP   •   6 ORANG"}
              </Text>
            )}
            <MountainLantern position={[5.6, 0, 5.9]} active />
          </group>
        );
      })}
    </group>
  );
}

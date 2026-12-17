/** @jsxImportSource @/game/jsx */
import { Suspense } from "react";
import { Text } from "@react-three/drei";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { MeshBasicMaterial, MeshStandardMaterial } from "three";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { MOTOR_STANDS, SALES_DESK, STAND_HEIGHT } from "./gallery";
import { SHOWROOM_ROOM } from "./layout";
import { MotorWordmark } from "./MotorWordmark";
import { ShowroomGearDisplay } from "./ShowroomGearDisplay";
import { ShowroomSalesNpc } from "./ShowroomSalesNpc";

const { halfWidth: w, halfDepth: d, height: h, doorWidth, doorHeight } = SHOWROOM_ROOM;
const stages = Object.values(MOTOR_STANDS);
const rounds = stages.filter((stage) => "radius" in stage);
const bays = stages.filter((stage) => "width" in stage);
const graphite = "#242931",
  ink = "#14191f",
  alloy = "#535d65",
  bronze = "#ae8157",
  gold = "#ffd89b",
  pearl = "#fff8ec";
const leds = new MeshBasicMaterial({ toneMapped: false });
const satin = new MeshStandardMaterial({ metalness: 0.26, roughness: 0.39 });
const sideWidth = w - doorWidth / 2;
const sides = [-1, 1];
const shell: OutdoorPart[] = [
  { p: [0, -0.15, 0], s: [2 * w, 0.3, 2 * d], color: alloy },
  { p: [0, h + 0.12, 0], s: [2 * w, 0.24, 2 * d], color: ink },
  { p: [0, h / 2, -d - 0.12], s: [2 * w, h, 0.24], color: graphite },
  { p: [0, (h + doorHeight) / 2, d + 0.12], s: [doorWidth, h - doorHeight, 0.24], color: graphite },
];
const panels: OutdoorPart[] = [];
const furniture: OutdoorPart[] = [];
const lighting: OutdoorPart[] = [];
const railY = 5.85;
const { x: deskX, z: deskZ } = SALES_DESK;
const counter: OutdoorPart = { p: [deskX, 0.47, deskZ], s: [5.2, 0.94, 1.04], color: ink };
const signZ = -d + 0.48;
for (const side of sides) {
  shell.push(
    { p: [side * (w + 0.12), h / 2, 0], s: [0.24, h, 2 * d], color: graphite },
    { p: [side * (w - sideWidth / 2), h / 2, d + 0.12], s: [sideWidth, h, 0.24], color: graphite },
  );
  // Longitudinal light coves and floor inlays frame the central aisle.
  for (const offset of [1.05, 11.8, 21.9]) {
    panels.push({ p: [side * offset, h - 0.2, 0], s: [0.62, 0.4, 2 * d], color: graphite });
    lighting.push({
      p: [side * offset, h - 0.407, 0],
      s: [0.105, 0.025, 2 * d],
      color: offset === 1.05 ? gold : pearl,
    });
  }
  for (const offset of [1.25, 12.32]) {
    panels.push({ p: [side * offset, 0.005, 0], s: [0.038, 0.007, 2 * d], color: bronze });
  }
  // Angled fins and illuminated panels repeat at the pitch of the display bays.
  for (const z of [
    MOTOR_STANDS.bmw.z,
    MOTOR_STANDS.city.z,
    MOTOR_STANDS.civic.z,
    MOTOR_STANDS.family.z,
  ]) {
    panels.push(
      { p: [side * (w - 0.09), h / 2, z], s: [0.17, h, 7.55], color: ink },
      { p: [side * (w - 0.22), 3.73, z], s: [0.16, 5.8, 6.55], color: alloy },
      { p: [side * (w - 0.39), 3.3, z], s: [0.19, 5.55, 6.58], color: "#353e46" },
      { p: [side * (w - 0.45), 3.86, z - 3.59], s: [0.54, 8.65, 0.38], color: bronze, rx: 0.116 },
    );
    lighting.push(
      { p: [side * (w - 0.5), 6.26, z], s: [0.1, 0.088, 6.45], color: pearl },
      { p: [side * (w - 0.74), 3.86, z - 3.59], s: [0.042, 8.65, 0.064], color: gold, rx: 0.116 },
      { p: [side * 17.75, h - 0.11, z], s: [6.05, 0.14, 0.5], color: pearl },
    );
    for (let i = 0; i < 3; i++) {
      panels.push({
        p: [side * (w - 0.5), 4.24, z + (i - 1) * 0.57],
        s: [0.055, 2.32, 0.37],
        color: [bronze, "#d1a372", "#f3d2a0"][i]!,
        rx: -side * 0.44,
      });
    }
  }
  for (const edge of [-1, 1]) {
    panels.push(
      { p: [side * 12.95, 3.95, edge * (d - 0.15)], s: [18.8, 7.9, 0.28], color: ink },
      { p: [side * 13.33, 1.7, edge * (d - 0.28)], s: [18.1, 3.4, 0.18], color: graphite },
    );
    for (let i = 0; i < 51; i++) {
      panels.push({
        p: [side * (4.37 + i * 0.36), 5.63, edge * (d - 0.3)],
        s: [0.115, 4.38, 0.24],
        color: i % 5 === 0 ? bronze : alloy,
      });
    }
    lighting.push(
      { p: [side * 13.29, 3.44, edge * (d - 0.42)], s: [18.15, 0.049, 0.04], color: gold },
      { p: [side * 13.29, 0.175, edge * (d - 0.42)], s: [18.15, 0.048, 0.04], color: gold },
      { p: [side * 12, h - 1.4, edge * (d - 0.25)], s: [23.3, 0.088, 0.18], color: pearl },
    );
  }
  panels.push({
    p: [side * (doorWidth / 2 + 0.19), doorHeight / 2, d - 0.16],
    s: [0.38, doorHeight, 0.32],
    color: bronze,
  });
  lighting.push({
    p: [side * (doorWidth / 2 + 0.09), doorHeight / 2, d - 0.335],
    s: [0.066, doorHeight, 0.036],
    color: gold,
  });
}
panels.push(
  { p: [0, 4.86, signZ - 0.21], s: [13.65, 3.32, 0.4], color: ink },
  { p: [0, 4.34, d - 0.23], s: [7.22, 1.28, 0.44], color: ink },
);
for (const side of sides) {
  lighting.push({ p: [0, 4.86 + side * 1.59, signZ], s: [13.64, 0.04, 0.04], color: gold });
}
for (let i = -4; i <= 4; i++) {
  panels.push({ p: [0, h - 0.075, i * 3.9], s: [w * 2, 0.15, 0.18], color: "#394049" });
}

furniture.push(
  counter,
  { p: [deskX, 0.965, deskZ], s: [5.35, 0.105, 1.16], color: "#b4a999" },
  { p: [deskX - 0.8, 1.26, deskZ - 0.08], s: [0.83, 0.44, 0.08], color: ink },
  { p: [deskX - 0.8, 1.13, deskZ], s: [0.09, 0.33, 0.1], color: alloy },
);
for (let i = 0; i < 25; i++) {
  panels.push({
    p: [deskX - 2.4 + i * 0.2, 0.53, deskZ - 0.54],
    s: [0.073, 0.68, 0.045],
    color: bronze,
  });
}
lighting.push({ p: [deskX, 0.13, deskZ - 0.54], s: [5.1, 0.038, 0.04], color: gold });

for (const { x, z, width, depth } of bays) {
  for (const side of sides)
    for (const end of sides) {
      lighting.push(
        {
          p: [x + side * (width / 2 - 0.59), STAND_HEIGHT + 0.004, z + end * (depth / 2 - 0.21)],
          s: [0.76, 0.012, 0.055],
          color: pearl,
        },
        {
          p: [x + side * (width / 2 - 0.21), STAND_HEIGHT + 0.004, z + end * (depth / 2 - 0.59)],
          s: [0.055, 0.012, 0.81],
          color: pearl,
        },
      );
    }
  furniture.push(
    { p: [x, 0.1, z], s: [width - 0.12, 0.2, depth - 0.12], color: ink },
    {
      p: [x, (STAND_HEIGHT + 0.18) / 2, z],
      s: [width, STAND_HEIGHT - 0.18, depth],
      color: "#657079",
    },
  );
  lighting.push({ p: [x, 0.144, z], s: [width - 0.09, 0.046, depth - 0.09], color: gold });
}
for (const { x, z, radius } of rounds) {
  for (const dx of sides)
    for (const dz of sides) {
      panels.push({
        p: [x + dx * radius * 0.595, (railY + h) / 2, z + dz * radius * 0.595],
        s: [0.033, h - railY, 0.033],
        color: alloy,
      });
    }
}

// Project the three overhead lights onto brushed stone without rendering
// every car a second time into a reflection buffer on mobile.
const stoneVertex = /* glsl */ `
  varying vec2 vFloor;
  void main(){
    vFloor=vec2(position.x,-position.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const stoneFragment = /* glsl */ `
  varying vec2 vFloor;
  uniform vec3 origin;
  uniform vec3 lights[3];
  uniform float height;
  void main(){
    vec3 eye=cameraPosition-origin;
    vec2 p=vFloor;
    vec2 mirror=p+(p-eye.xz)*height/max(.45,eye.y);
    float lit=0., glare=0.;
    for(int i=0;i<3;i++){
      vec3 lamp=lights[i];
      float r=length(p-lamp.xy);
      lit+=1.-smoothstep(2.,8.,r);
      float ring=abs(length(mirror-lamp.xy)-lamp.z);
      glare+=.46*(1.-smoothstep(.0,.32,ring))+.32*(1.-smoothstep(.0,1.75,ring));
      glare+=.8*(1.-smoothstep(.0,.58,abs(r-lamp.z/.84)));
    }
    vec2 grid=p/2.0;
    vec2 dist=abs(fract(grid-.5)-.5)/max(fwidth(grid),vec2(.0001));
    float grout=1.-smoothstep(.0,.8,min(dist.x,dist.y));
    float tile=fract(dot(floor(grid),vec2(.38,.72)));
    vec3 color=vec3(.077,.095,.116)*(.78+tile*.085+lit*.56+.23*cos(p.x*.53));
    color+=vec3(.19,.146,.092)*glare;
    color*=1.-.245*grout;
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;
const stoneUniforms = {
  origin: { value: SHOWROOM_ROOM.origin },
  lights: { value: rounds.flatMap(({ x, z, radius }) => [x, z, radius * 0.84]) },
  height: { value: railY },
};

function RoundStage({ x, z, radius }: (typeof rounds)[number]) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.095}>
        <cylinderGeometry args={[radius - 0.095, radius - 0.05, 0.19, 80]} />
        <meshStandardMaterial color={ink} />
      </mesh>
      <mesh position-y={(STAND_HEIGHT + 0.18) / 2}>
        <cylinderGeometry args={[radius - 0.025, radius, STAND_HEIGHT - 0.18, 80]} />
        <meshStandardMaterial color="#717b83" roughness={0.45} metalness={0.18} />
      </mesh>
      <mesh position-y={0.135} rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius - 0.068, 0.034, 6, 96]} />
        <meshBasicMaterial color={gold} toneMapped={false} />
      </mesh>
      <mesh position-y={STAND_HEIGHT + 0.004} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[radius - 0.24, radius - 0.211, 96]} />
        <meshBasicMaterial color={gold} />
      </mesh>
      <mesh position-y={railY + 0.13} rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius * 0.84, 0.181, 8, 96]} />
        <meshStandardMaterial color={bronze} roughness={0.28} metalness={0.32} />
      </mesh>
      <mesh position-y={railY} rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius * 0.84, 0.115, 8, 96]} />
        <meshBasicMaterial color={pearl} toneMapped={false} />
      </mesh>
      <mesh position-y={railY + 0.2} rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius * 0.93, 0.024, 6, 96]} />
        <meshBasicMaterial color={gold} toneMapped={false} />
      </mesh>
      <pointLight position={[0, railY - 0.45, 0.82]} intensity={76} color="#fff6ea" distance={13} />
    </group>
  );
}

export function MotorGallery() {
  return (
    <group name="MotorGallery">
      <OutdoorBatch items={shell} shadows={false} />
      <OutdoorBatch items={panels} shadows={false} material={satin} />
      <OutdoorBatch items={furniture} shape="bevel" shadows={false} material={satin} />
      <OutdoorBatch items={lighting} shadows={false} material={leds} />
      <mesh position-y={0.002} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[w * 2, d * 2]} />
        <shaderMaterial
          uniforms={stoneUniforms}
          vertexShader={stoneVertex}
          fragmentShader={stoneFragment}
        />
      </mesh>
      {rounds.map((stage) => (
        <RoundStage key={stage.x} {...stage} />
      ))}

      <group position={[0, 4.86, signZ + 0.01]}>
        <MotorWordmark width={13.5} />
      </group>
      <Suspense fallback={null}>
        <Text
          position={[0, 4.34, d - 0.47]}
          rotation-y={Math.PI}
          fontSize={0.48}
          letterSpacing={0.19}
          color={pearl}
        >
          KELUAR
        </Text>
        <Text
          position={[deskX, 4.27, d - 0.51]}
          rotation-y={Math.PI}
          fontSize={0.37}
          letterSpacing={0.12}
          color={pearl}
        >
          SALES
        </Text>
      </Suspense>
      <ShowroomSalesNpc />
      <ShowroomGearDisplay />
      <RigidBody type="fixed" colliders={false} name="MotorGalleryStructure">
        {[...shell, counter].map(({ p, s }, i) => (
          <CuboidCollider key={i} position={p} args={[s[0] / 2, s[1] / 2, s[2] / 2]} />
        ))}
        {bays.map(({ x, z, width, depth }) => (
          <CuboidCollider
            key={x + ":" + z}
            position={[x, STAND_HEIGHT / 2, z]}
            args={[width / 2, STAND_HEIGHT / 2, depth / 2]}
          />
        ))}
        {rounds.map(({ x, z, radius }) => (
          <CylinderCollider
            key={x}
            position={[x, STAND_HEIGHT / 2, z]}
            args={[STAND_HEIGHT / 2, radius]}
          />
        ))}
      </RigidBody>
    </group>
  );
}

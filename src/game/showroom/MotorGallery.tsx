/** @jsxImportSource @/game/jsx */
import { Suspense } from "react";
import { Text } from "@react-three/drei";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { MeshBasicMaterial, MeshStandardMaterial } from "three";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { OptionalModel } from "@/game/world/Model";
import { GAME_ASSETS } from "@/assets/game-assets";
import { MOTOR_GALLERIES } from "./models";
import { MOTOR_BAYS, BIKE_STANDS, SALES_DESK, STAND_HEIGHT } from "./gallery";
import { MOTOR_DECK, MOTOR_FLOORS, SHOWROOM_ROOM, type MotorFloor } from "./layout";
import { MotorWordmark } from "./MotorWordmark";
import { ShowroomGearDisplay } from "./ShowroomGearDisplay";
import { ShowroomSalesNpc } from "./ShowroomSalesNpc";

const { halfWidth: w, halfDepth: d, height: h, doorWidth, doorHeight } = SHOWROOM_ROOM;
const upper = MOTOR_FLOORS[2].y;
const planters = {
  1: [
    [-12.2, 14.95],
    [-12.5, -14.75],
    [-4.64, -15.3],
    [4.64, -15.3],
    [12.5, -14.75],
  ],
  2: [
    [-4.25, -14.35],
    [4.25, -14.35],
  ],
} as const;
const groundSlab = [{ x: 0, z: 0, width: w * 2, depth: d * 2 }];
const wings = Object.values(MOTOR_BAYS);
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
const lighting: OutdoorPart[] = [];
const pendantY = 9.2;
const railY = (floor: MotorFloor, x: number) => (floor === 1 ? (x === 0 ? 4.37 : pendantY) : 4.67);
const { x: deskX, z: deskZ } = SALES_DESK;
const counter: OutdoorPart = { p: [deskX, 0.47, deskZ], s: [5.2, 0.94, 1.04], color: ink };
const signZ = -d + 0.48;
for (const side of sides) {
  shell.push(
    { p: [side * (w + 0.12), h / 2, 0], s: [0.24, h, 2 * d], color: graphite },
    { p: [side * (w - sideWidth / 2), h / 2, d + 0.12], s: [sideWidth, h, 0.24], color: graphite },
  );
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
  for (const tier of [0, upper]) {
    const ceiling = tier === 0 ? upper - 0.66 : h;
    // Pale stone inserts and fluted bronze uprights behind each pair of display bays.
    for (const { z } of wings.filter((bay) => bay.x > 0)) {
      panels.push(
        {
          p: [side * (w - 0.09), (tier + ceiling) / 2, z],
          s: [0.17, ceiling - tier, 7.55],
          color: ink,
        },
        {
          p: [side * (w - 0.22), (tier + ceiling) / 2, z],
          s: [0.16, ceiling - tier - 0.35, 7.28],
          color: "#706256",
        },
        { p: [side * (w - 0.39), tier + 2.21, z], s: [0.19, 4.2, 6.61], color: "#443e3b" },
      );
      for (let i = 0; i < 4; i++)
        panels.push({
          p: [side * (w - 0.41), (tier + ceiling) / 2, z - 3.75 + i * 0.115],
          s: [0.28, ceiling - tier, 0.067],
          color: bronze,
        });
      lighting.push(
        { p: [side * (w - 0.5), tier + 4.28, z], s: [0.08, 0.055, 6.57], color: pearl },
        { p: [side * (w - 0.53), tier + 2.21, z + 3.22], s: [0.055, 4.2, 0.035], color: gold },
        { p: [side * 18.32, ceiling - 0.06, z], s: [6.85, 0.095, 0.23], color: pearl },
      );
    }
    for (const edge of [-1, 1]) {
      const z = edge * (d - 0.18);
      panels.push(
        { p: [side * 12.95, (tier + ceiling) / 2, z], s: [18.8, ceiling - tier, 0.28], color: ink },
        {
          p: [side * 13.33, tier + 1.5, edge * (d - 0.31)],
          s: [18.1, 3, 0.18],
          color: tier === 0 ? "#63574f" : graphite,
        },
      );
      for (let i = 0; i < 51; i++) {
        panels.push({
          p: [side * (4.37 + i * 0.36), (tier + 3 + ceiling) / 2, edge * (d - 0.33)],
          s: [0.13, ceiling - tier - 3, 0.24],
          color: i % 5 === 0 ? "#dcb482" : "#937352",
        });
      }
      lighting.push(
        { p: [side * 13.29, tier + 3.04, edge * (d - 0.45)], s: [18.15, 0.064, 0.04], color: gold },
        {
          p: [side * 13.29, tier + 0.175, edge * (d - 0.45)],
          s: [18.15, 0.048, 0.04],
          color: gold,
        },
        {
          p: [side * 12, ceiling - 0.235, edge * (d - 0.48)],
          s: [23.3, 0.088, 0.15],
          color: pearl,
        },
      );
    }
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
const logoY = 4.4;
panels.push(
  { p: [0, upper + logoY, signZ - 0.22], s: [13.65, 3.32, 0.4], color: ink },
  { p: [0, 4.15, d - 0.23], s: [7.22, 0.81, 0.44], color: ink },
);
for (const side of sides)
  lighting.push({
    p: [0, upper + logoY + side * 1.59, signZ],
    s: [13.64, 0.04, 0.04],
    color: gold,
  });
for (let i = -4; i <= 4; i++)
  panels.push({ p: [0, h - 0.075, i * 3.9], s: [w * 2, 0.15, 0.18], color: "#51473d" });
for (let i = -26; i <= 26; i++)
  panels.push({ p: [i * 0.38, h - 0.16, 0], s: [0.18, 0.11, 2 * d], color: "#644c39" });

// The two front halos hang above the atrium sightline. Rear lights attach under the balcony.
for (const floor of [1, 2] as const)
  for (const { x, z, radius } of MOTOR_GALLERIES[floor].rounds) {
    const bottom = MOTOR_FLOORS[floor].y + railY(floor, x);
    const ceiling = floor === 1 && !x ? upper - 0.66 : h;
    for (const dx of sides)
      for (const dz of sides) {
        panels.push({
          p: [x + dx * radius * 0.595, (bottom + ceiling) / 2, z + dz * radius * 0.595],
          s: [0.029, ceiling - bottom, 0.029],
          color: alloy,
        });
      }
  }

function galleryParts(floor: MotorFloor) {
  const fittings: OutdoorPart[] = [];
  const lights: OutdoorPart[] = floor === 1 ? [...lighting] : [];
  const { vacantBays, rounds } = MOTOR_GALLERIES[floor];
  const bays = floor === 1 ? [...wings, ...Object.values(BIKE_STANDS)] : wings;
  if (floor === 1) {
    fittings.push(
      counter,
      { p: [deskX, 0.965, deskZ], s: [5.35, 0.105, 1.16], color: "#b4a999" },
      { p: [deskX - 0.8, 1.26, deskZ - 0.08], s: [0.83, 0.44, 0.08], color: ink },
      { p: [deskX - 0.8, 1.13, deskZ], s: [0.09, 0.33, 0.1], color: alloy },
    );
    for (let i = 0; i < 25; i++) {
      fittings.push({
        p: [deskX - 2.4 + i * 0.2, 0.53, deskZ - 0.54],
        s: [0.073, 0.68, 0.045],
        color: bronze,
      });
    }
    lights.push({ p: [deskX, 0.13, deskZ - 0.54], s: [5.1, 0.038, 0.04], color: gold });
  } else {
    for (const side of sides) {
      // The chequered band frames the central turntables.
      for (let col = 0; col < 20; col++) {
        for (let row = 0; row < 4; row++) {
          if ((row + col) % 2) continue;
          fittings.push({
            p: [side * (5.41 + col * 0.83), 0.53 + row * 0.81, -d + 0.439],
            s: [0.83, 0.81, 0.052],
            color: col < 6 ? "#454d56" : col < 14 ? "#626d77" : "#8e99a4",
          });
        }
      }
      for (let i = 0; i < 3; i++) {
        lights.push({
          p: [side * (10.4 + i * 1.56), 1.62, -d + 0.51],
          s: [0.86, 3.15, 0.06],
          color: ["#9e201c", "#ea4328", "#ff7543"][i]!,
          rz: -0.42,
        });
        fittings.push({
          p: [side * (9.2 + i * 1.1), 1.74, d - 0.45],
          s: [0.7, 3.74, 0.09],
          color: ["#b62f23", "#ff6743", pearl][i]!,
          rz: -0.38,
        });
      }
    }
  }

  for (const { x, z, width, depth } of bays) {
    for (const side of sides)
      for (const end of sides) {
        lights.push(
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
    fittings.push(
      { p: [x, 0.1, z], s: [width - 0.12, 0.2, depth - 0.12], color: ink },
      {
        p: [x, (STAND_HEIGHT + 0.18) / 2, z],
        s: [width, STAND_HEIGHT - 0.18, depth],
        color: vacantBays.some((slot) => slot.x === x && slot.z === z) ? "#323e48" : "#657079",
      },
    );
    lights.push({ p: [x, 0.144, z], s: [width - 0.09, 0.046, depth - 0.09], color: gold });
  }
  const accent = floor === 1 ? gold : "#ff704c";
  return {
    rounds,
    tiles: floor === 1 ? groundSlab : MOTOR_DECK,
    stoneUniforms: {
      lights: { value: rounds.flatMap(({ x, z, radius }) => [x, z, radius * 0.84]) },
      origin: { value: [SHOWROOM_ROOM.origin[0], MOTOR_FLOORS[floor].y, SHOWROOM_ROOM.origin[2]] },
      heights: { value: rounds.map(({ x }) => railY(floor, x)) },
    },
    fittings,
    bays,
    accent,
    lights: lights.map((part) => (part.color === gold ? { ...part, color: accent } : part)),
  };
}
const gallery = { 1: galleryParts(1), 2: galleryParts(2) };

// Project the three overhead lights onto brushed stone without rendering
// every car a second time into a reflection buffer on mobile.
const stoneVertex = /* glsl */ `
  varying vec2 vFloor;
  uniform vec3 origin;
  void main(){
    vFloor=(modelMatrix*vec4(position,1.)).xz-origin.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const stoneFragment = /* glsl */ `
  varying vec2 vFloor;
  uniform vec3 origin;
  uniform vec3 lights[3];
  uniform float heights[3];
  void main(){
    vec3 eye=cameraPosition-origin;
    vec2 p=vFloor;
    vec2 slope=(p-eye.xz)/max(.45,eye.y);
    float lit=0., glare=0.;
    for(int i=0;i<3;i++){
      vec3 lamp=lights[i];
      vec2 mirror=p+slope*heights[i];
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
    vec3 color=vec3(.142,.14,.136)*(.88+tile*.085+lit*.47+.21*cos(p.x*.53));
    // Warm indirect lines from the illuminated balcony rim on the stone.
    vec2 reflected=p+slope*4.82;
    float rim=min(abs(abs(reflected.x)-12.96),abs(reflected.y+4.25));
    if(origin.y<.5 && abs(reflected.x)<13.3 && reflected.y>-4.6 && reflected.y<17.)
      glare+=.32*(1.-smoothstep(0.,1.25,rim));
    color+=vec3(.19,.146,.092)*glare;
    color*=1.-.245*grout;
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;
function RoundStage({
  x,
  z,
  radius,
  rotating,
  accent,
  floor,
}: (typeof MOTOR_GALLERIES)[1]["rounds"][number] & { accent: string; floor: MotorFloor }) {
  const height = railY(floor, x);
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.095}>
        <cylinderGeometry args={[radius - 0.095, radius - 0.05, 0.19, 80]} />
        <meshStandardMaterial color={ink} />
      </mesh>
      <mesh position-y={(STAND_HEIGHT + 0.18) / 2}>
        <cylinderGeometry args={[radius - 0.025, radius, STAND_HEIGHT - 0.18, 80]} />
        <meshStandardMaterial
          color={rotating ? "#33383d" : "#717b83"}
          roughness={0.45}
          metalness={0.18}
        />
      </mesh>
      <mesh position-y={0.135} rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius - 0.068, 0.034, 6, 96]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
      <mesh position-y={STAND_HEIGHT + 0.004} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[radius - 0.24, radius - (rotating ? 0.14 : 0.211), 96]} />
        <meshBasicMaterial color={rotating ? pearl : accent} toneMapped={false} />
      </mesh>
      <mesh position-y={height + 0.13} rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius * 0.84, 0.181, 8, 96]} />
        <meshStandardMaterial color={bronze} roughness={0.28} metalness={0.32} />
      </mesh>
      <mesh position-y={height} rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius * 0.84, 0.115, 8, 96]} />
        <meshBasicMaterial color={pearl} toneMapped={false} />
      </mesh>
      <mesh position-y={height + 0.2} rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius * 0.93, 0.024, 6, 96]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
      {floor === 1 && (
        <pointLight
          position={[0, rotating ? 5.1 : height - 0.45, 0.82]}
          intensity={rotating ? 83 : 48}
          color="#fff6ea"
          distance={10}
        />
      )}
    </group>
  );
}

export function MotorGallery({ floor }: { floor: MotorFloor }) {
  const { fittings, bays, accent, lights, rounds, stoneUniforms, tiles } = gallery[floor];
  const ground = floor === 1;
  return (
    <group name="MotorGallery">
      {ground && (
        <>
          <OutdoorBatch items={shell} shadows={false} />
          <OutdoorBatch items={panels} shadows={false} material={satin} />
        </>
      )}
      <OutdoorBatch items={fittings} shape="bevel" shadows={false} material={satin} />
      <OutdoorBatch items={lights} shadows={false} material={leds} />
      {tiles.map(({ x, z, width, depth }) => (
        <mesh key={x} position={[x, 0.002, z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[width, depth]} />
          <shaderMaterial
            uniforms={stoneUniforms}
            vertexShader={stoneVertex}
            fragmentShader={stoneFragment}
          />
        </mesh>
      ))}
      {rounds.map((stage) => (
        <RoundStage key={stage.x} {...stage} accent={accent} floor={floor} />
      ))}
      {!ground && (
        <group position={[0, logoY, signZ + 0.02]}>
          <MotorWordmark width={13.5} />
        </group>
      )}
      <Suspense fallback={null}>
        {ground && (
          <Text
            position={[0, 4.15, d - 0.5]}
            rotation-y={Math.PI}
            fontSize={0.48}
            letterSpacing={0.19}
            color={pearl}
          >
            KELUAR
          </Text>
        )}
        {MOTOR_GALLERIES[floor].occupiedBays.map(({ code, x, z }) => (
          <Text
            key={code}
            position={[Math.sign(x) * (w - 0.51), 2.32, z]}
            rotation-y={(-Math.sign(x) * Math.PI) / 2}
            fontSize={0.62}
            letterSpacing={0.1}
            color={pearl}
          >
            {code}
          </Text>
        ))}
        {ground && (
          <Text
            position={[deskX, 4.27, d - 0.51]}
            rotation-y={Math.PI}
            fontSize={0.37}
            letterSpacing={0.12}
            color={pearl}
          >
            SALES
          </Text>
        )}
      </Suspense>
      {planters[floor].map(([x, z]) => (
        <OptionalModel
          key={x}
          url={GAME_ASSETS.plant}
          position={[x, 0, z]}
          height={ground ? 2.06 : 2.55}
          rotationY={x}
        />
      ))}
      {ground && <ShowroomSalesNpc />}
      {ground && <ShowroomGearDisplay />}
      <RigidBody type="fixed" colliders={false} name="MotorGalleryStructure">
        {ground &&
          [...shell, counter].map(({ p, s }, i) => (
            <CuboidCollider key={i} position={p} args={[s[0] / 2, s[1] / 2, s[2] / 2]} />
          ))}
        {planters[floor].map(([x, z]) => (
          <CylinderCollider key={`plant-${x}`} position={[x, 0.38, z]} args={[0.38, 0.25]} />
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

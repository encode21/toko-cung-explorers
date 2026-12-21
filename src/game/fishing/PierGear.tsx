/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  TorusGeometry,
} from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { artificialLightLevels } from "../time/model";
import { useSceneTime } from "../time/scene-time";
import { contactShadowMaterial } from "../world/contact-shadows";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";

const boxes: OutdoorPart[] = [],
  fittings: OutdoorPart[] = [],
  tyres: OutdoorPart[] = [],
  lamps: OutdoorPart[] = [];
const iron = "#263e42";
const rubber = new TorusGeometry(0.3, 0.105, 8, 20);
const glass = new MeshStandardMaterial({ emissive: "#ffb246", roughness: 0.3 });

const shadows: OutdoorPart[] = [],
  pools: OutdoorPart[] = [];
const floor = new PlaneGeometry();
const corner = new PlaneGeometry().translate(0.5, 0.5, 0);
// One warm pool per lantern, clipped to the wooden deck. No extra scene lights.
const spill = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  uniforms: { night: { value: 0 } },
  vertexShader: `varying vec2 d;
    void main() { d=uv; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 d; uniform float night;
    void main() { gl_FragColor=vec4(1.,.58,.2, .38*night*(1.-smoothstep(0.,1.,length(d)))); }`,
});

// Mooring bollards, tyre fenders and lanterns on the four outer corners.
for (const x of [-566.4, -561.6, -554.4, -549.6]) {
  const side = x === -566.4 || x === -554.4 ? -1 : 1;
  for (const z of [-56.8, -62.4, -65.2]) {
    const edge = x + side * 0.24;
    tyres.push({ p: [edge, -0.57, z], s: [1, 1, 1], color: "#262c30", ry: Math.PI / 2 });
    fittings.push({ p: [edge, 0.09, z], s: [0.055, 0.72, 0.055], color: "#c89962" });
    boxes.push({ p: [x, 0.34, z], s: [0.41, 0.1, 0.16], color: iron });
  }
  for (const z of [-54, -68]) {
    fittings.push(
      { p: [x, 1.52, z], s: [0.14, 0.66, 0.14], color: iron },
      { p: [x, 1.86, z], s: [0.33, 0.1, 0.33], color: iron },
      { p: [x, 2.25, z], s: [0.43, 0.08, 0.43], color: iron },
      { p: [x, 2.32, z], s: [0.25, 0.09, 0.25], color: "#ba7537" },
    );
    const rz = z === -54 ? (side < 0 ? 0 : Math.PI / 2) : side < 0 ? -Math.PI / 2 : Math.PI;
    pools.push({ p: [x, 0.208, z], s: [3.45, 3.45, 1], color: "#fff", rx: -Math.PI / 2, rz });
    lamps.push({ p: [x, 2.06, z], s: [0.26, 0.32, 0.26], color: "#ffebc5" });
    for (const dx of [-0.14, 0.14])
      boxes.push({ p: [x + dx, 2.06, z], s: [0.035, 0.32, 0.04], color: iron });
  }
}

const stacks = [
  [-565.8, -58, 2],
  [-565.8, -57.15, 1],
  [-562.18, -64.4, 1],
  [-553.8, -64, 2],
  [-550.2, -56, 1],
  [-556.3, -53.3, 2],
  [-555.3, -53.3, 1],
] as const;
for (const [x, z, count] of stacks) {
  shadows.push({ p: [x, 0.215, z], s: [1.28, 1.05, 1], color: "#000", rx: -Math.PI / 2 });
  for (let i = 0; i < count; i++) {
    const y = 0.2 + i * 0.45;
    const color = i === 1 ? "#ea812b" : "#22898e";
    boxes.push(
      { p: [x, y + 0.2, z], s: [0.82, 0.4, 0.63], color },
      { p: [x, y + 0.41, z], s: [0.89, 0.08, 0.69], color: "#e8e5d5" },
      { p: [x, y + 0.065, z], s: [0.86, 0.06, 0.66], color },
    );
    for (const side of [-1, 1]) {
      boxes.push({ p: [x, y + 0.296, z + side * 0.317], s: [0.27, 0.075, 0.022], color: iron });
      for (const offset of [-0.31, 0.31])
        boxes.push({ p: [x + offset, y + 0.22, z + side * 0.318], s: [0.045, 0.3, 0.04], color });
    }
  }
}

// Striped canvas over the booking sign, with the centre of the plaza left open.
for (let i = 0; i < 11; i++) {
  const x = -561.1 + i * 0.42;
  const color = i % 2 ? "#f4e4c2" : "#147977";
  boxes.push(
    { p: [x, 3.31, -53.57], s: [0.421, 0.075, 1.84], rx: 0.17, color },
    { p: [x, 3.06, -52.67], s: [0.421, 0.2, 0.05], color },
  );
}
for (const x of [-560.7, -557.3])
  boxes.push({ p: [x, 3.08, -54], s: [0.105, 0.66, 0.105], color: "#614533" });

export function PierGear() {
  useFrame(() => {
    const { street } = artificialLightLevels(useSceneTime.getState().minutes);
    glass.emissiveIntensity = street * 2;
    spill.uniforms["night"]!.value = street;
    spill.visible = street > 0;
  });
  return (
    <>
      <OutdoorBatch
        items={shadows}
        geometry={floor}
        material={contactShadowMaterial}
        shadows={false}
      />
      <OutdoorBatch items={pools} geometry={corner} material={spill} shadows={false} />
      <OutdoorBatch items={boxes} />
      <OutdoorBatch items={fittings} shape="round" />
      <OutdoorBatch items={tyres} geometry={rubber} />
      <OutdoorBatch items={lamps} shape="round" material={glass} shadows={false} />
      <RigidBody type="fixed" colliders={false}>
        {stacks.map(([x, z, count]) => (
          <CuboidCollider
            key={x + ":" + z}
            args={[0.445, 0.225 * count, 0.345]}
            position={[x, 0.2 + 0.225 * count, z]}
          />
        ))}
      </RigidBody>
    </>
  );
}

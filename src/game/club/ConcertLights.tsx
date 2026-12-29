/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  PlaneGeometry,
  Vector3,
} from "three";
import { StyledGeometry } from "@/game/assets/StyledBatch";
import { useOwnedInstancedMesh } from "@/game/engine/use-owned-instanced-mesh";
import { stageLamps } from "@/game/home/lamp-stage";
import { sceneLighting } from "@/game/time/lighting";
import { reducedMotion } from "@/game/vehicles/visual";
import { clubNow, useClub } from "./store";

const palettes = {
  neon: ["#ff54aa", "#37dbff", "#ffb454", "#a879ff"],
  ocean: ["#30c9ff", "#51ffd0", "#7695ff", "#5beeff"],
  sunset: ["#ff785c", "#ffc558", "#ff66ab", "#ff994e"],
};

// Rehang the same PAR rails and floor cans sold in Dekorasi. Positions are local to the plaza.
const banks = [true, false].flatMap((overhead) =>
  [-1, 1].map((side) => ({
    overhead,
    side,
    lamp: overhead ? stageLamps.paratas : stageLamps.sorotpentas,
    position: overhead
      ? new Vector3(side * 4.4, 5.88, -7.6)
      : new Vector3(side * 5.75, 0.41, -7.42),
    rotation: overhead ? new Euler(0.55, Math.PI, 0, "YXZ") : new Euler(0, -side * 1.94, 0),
    size: overhead ? 1.4 : 1.08,
  })),
);
const lenses = banks.flatMap(({ overhead, side, lamp, position, rotation, size }) =>
  lamp.glass.map(({ p }) => {
    const source = new Vector3(...p).multiplyScalar(size).applyEuler(rotation).add(position);
    // On either side, the first head points to the singer, the last to the wings.
    const lane = overhead ? 1 - Math.sign(p[0]) * side : 3;
    return { source, side, lane, overhead };
  }),
);
const downLights = lenses.filter((l) => l.overhead).length;

// A feathered strip follows each optical axis. The gradient lives in vertex alpha,
// so beams, lens halos and spots need just two draws with no shadow maps or bloom.
function gradient(plane: PlaneGeometry, beam: boolean) {
  if (plane.hasAttribute("color")) return;
  const p = plane.getAttribute("position");
  const rgba = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    if (beam) {
      const d = (1 - y) * 0.5;
      p.setXY(i, x * (0.14 + 0.86 * d), d);
      rgba.push(1, 1, 1, (1 - x * x) * Math.pow(1 - d, 0.84));
    } else {
      rgba.push(1, 1, 1, Math.max(0, 1 - x * x - y * y) ** 2.6);
    }
  }
  plane.setAttribute("color", new Float32BufferAttribute(rgba, 4));
}
const beamStrip = (g: PlaneGeometry) => gradient(g, true);
const lightDisc = (g: PlaneGeometry) => gradient(g, false);
const additive = {
  vertexColors: true,
  toneMapped: false,
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  side: DoubleSide,
  forceSinglePass: true,
};
const noPick = () => null;

export function ConcertLights({ active }: { active: boolean }) {
  const [shafts, attachShafts] = useOwnedInstancedMesh();
  const [glow, attachGlow] = useOwnedInstancedMesh();
  const lighting = useClub((s) => s.data?.lighting ?? "neon");
  const colors = useMemo(() => palettes[lighting].map((hex) => new Color(hex)), [lighting]);
  const { axis, across, eye, normal, mat } = useMemo(
    () => ({
      axis: new Vector3(),
      across: new Vector3(),
      eye: new Vector3(),
      normal: new Vector3(),
      mat: new Matrix4(),
    }),
    [],
  );
  useLayoutEffect(() => {
    const beams = shafts.current!,
      discs = glow.current!;
    lenses.forEach(({ lane, overhead }, i) => {
      const color = colors[lane]!;
      beams.setColorAt(i, color);
      discs.setColorAt(i, color);
      if (overhead) discs.setColorAt(lenses.length + i, color);
    });
    beams.instanceColor!.needsUpdate = discs.instanceColor!.needsUpdate = true;
  }, [shafts, glow, colors]);
  useFrame(({ camera }) => {
    const beams = shafts.current,
      discs = glow.current;
    if (!active || !beams || !discs) return;
    const t = reducedMotion() ? 0 : clubNow() * 0.001;
    // The two meshes have the same local origin as the stage, even in editor previews.
    beams.worldToLocal(eye.copy(camera.position));
    lenses.forEach(({ source, side, lane, overhead }, i) => {
      const sweep = Math.sin(t * 0.64 + lane * 1.38);
      if (overhead) {
        axis.set(
          side * (1.28 + lane * 2.28 + sweep * 1.18),
          0.425,
          -9.64 + Math.cos(t * 0.52 + lane) * 0.98,
        );
        mat
          .makeRotationX(-Math.PI / 2)
          .scale(across.set(1.54, 1.18, 1))
          .setPosition(axis);
        discs.setMatrixAt(lenses.length + i, mat);
        axis.sub(source);
      } else {
        axis.set(-side * 4.65, 2.5 + 1.18 * sweep, -1.9 + 0.76 * Math.cos(t * 0.48));
      }
      normal.subVectors(eye, source).normalize();
      across
        .crossVectors(axis, normal)
        .normalize()
        .multiplyScalar(overhead ? 1.13 : 0.88);
      mat.makeBasis(across, axis, normal).setPosition(source);
      beams.setMatrixAt(i, mat);
      // Pull the small flare clear of the barn doors, keeping depth tests for the stage.
      across.copy(source).addScaledVector(normal, 0.38);
      mat
        .makeRotationFromQuaternion(camera.quaternion)
        .scale(axis.set(0.64, 0.64, 1))
        .setPosition(across);
      discs.setMatrixAt(i, mat);
    });
    beams.instanceMatrix.needsUpdate = discs.instanceMatrix.needsUpdate = true;
    if (!Array.isArray(beams.material)) beams.material.opacity = 0.35 + sceneLighting.street * 0.11;
  });
  return (
    <group name="ConcertLights" userData={{ tapThrough: true, ignoreCameraCollision: true }}>
      {banks.map(({ side, overhead, lamp, position, rotation, size }) => (
        <mesh key={side + ":" + overhead} position={position} rotation={rotation} scale={size}>
          <StyledGeometry items={lamp.parts} />
          <meshStandardMaterial vertexColors roughness={0.47} metalness={0.28} />
        </mesh>
      ))}
      <instancedMesh
        ref={attachShafts}
        args={[undefined, undefined, lenses.length]}
        raycast={noPick}
        frustumCulled={false}
      >
        <planeGeometry args={[2, 2, 10, 8]} onUpdate={beamStrip} />
        <meshBasicMaterial {...additive} />
      </instancedMesh>
      <instancedMesh
        ref={attachGlow}
        args={[undefined, undefined, lenses.length + downLights]}
        raycast={noPick}
        frustumCulled={false}
      >
        <planeGeometry args={[2, 2, 12, 12]} onUpdate={lightDisc} />
        <meshBasicMaterial {...additive} opacity={0.72} />
      </instancedMesh>
    </group>
  );
}

/** @jsxImportSource @/game/jsx */
import { StairFlight } from "../player/StairFlight";
import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { AdditiveBlending, Mesh, type MeshStandardMaterial } from "three";
import { StyledBatch } from "@/game/assets/StyledBatch";
import type { AssetPart } from "@/game/assets/parts";
import { reducedMotion } from "@/game/vehicles/visual";
import { Plang } from "@/game/world/Plang";
import { CLUB_STAIRS, CLUB_HULLS, STAGE_Y } from "./interior-layout";
import { clubNow } from "./store";
import { clubDoorLayout, clubExitWallPieces } from "./door-layout";
import type { WorldTarget } from "@/game/editor/store";

const steps: AssetPart[] = Array.from({ length: 4 }, (_, i) => ({
  p: [0, (STAGE_Y * (4 - i)) / 8, -3.22 + 0.4 * i],
  s: [3.08, (STAGE_Y * (4 - i)) / 4, 0.41],
  shape: "bevel",
  finish: "metal",
  color: "#4d476e",
}));

function ClubModel() {
  const { scene } = useGLTF("/assets/world/night-dance-club.glb");
  const model = useMemo(() => {
    const room = scene.clone();
    // These meshes use the GLB cache's geometry and textures across visits.
    // The city's outdoor studio environment otherwise washes out the matte club floor.
    for (const child of room.children) {
      if (child instanceof Mesh && child.name !== "Disco") child.material.envMapIntensity = 0.1;
    }
    // Let taps reach dancers behind the transparent cones and glass.
    for (const name of ["SpotLight", "Glass"]) {
      const mesh = room.getObjectByName(name) as Mesh;
      mesh.userData["tapThrough"] = true;
      const mat = mesh.material as MeshStandardMaterial;
      mat.depthWrite = false;
      mat.forceSinglePass = true;
      if (name === "SpotLight") mat.blending = AdditiveBlending;
    }
    return room;
  }, [scene]);
  const disco = useMemo(() => model.getObjectByName("Disco"), [model]);
  const still = useMemo(reducedMotion, []);
  useFrame(() => {
    if (disco && !still) disco.rotation.y = clubNow() * 0.00042;
  });
  return <primitive object={model} dispose={null} />;
}

export function ClubLounge({ exit, accent }: { exit: WorldTarget | undefined; accent: string }) {
  const door = exit && clubDoorLayout(exit);
  const walls = clubExitWallPieces(door);
  return (
    <group name="CungUnderground">
      <ClubModel />
      {CLUB_STAIRS.map((f, i) => (
        <StairFlight key={i} {...f} />
      ))}
      <RigidBody type="fixed" colliders={false}>
        {CLUB_HULLS.map(({ position, rotation, half }, i) => (
          <CuboidCollider key={i} args={half} position={position} rotation={rotation} />
        ))}
        {/* Only the wall below the glass rail belongs to the pit. The rest
            of the old back wall would cut the new gallery off from both stairs. */}
        {walls.slice(0, door ? 2 : 1).map(({ position, size }, i) => (
          <CuboidCollider
            key={"exit" + i}
            args={[size[0] / 2, 0.84, 0.08]}
            position={[position[0], 0.84, 11]}
          />
        ))}
      </RigidBody>
      <StyledBatch items={steps} />
      {steps.map(({ p, s }, i) => (
        <mesh key={i} position={[0, s[1] - 0.043, p[2] + 0.207]}>
          <boxGeometry args={[3, 0.023, 0.012]} />
          <meshBasicMaterial color={i % 2 ? accent : "#62f2ff"} toneMapped={false} />
        </mesh>
      ))}
      {door && (
        <group position={[door.position[0], 0, door.position[2]]} rotation-y={door.yaw}>
          <Plang
            neon
            text="KELUAR"
            width={2.84}
            size={0.26}
            position={[0, 3.14, 0.01]}
            board="#231939"
            textColor="#ffe48e"
          />
        </group>
      )}
      <Plang
        neon
        text="CUNG BAR"
        width={3.5}
        size={0.29}
        position={[4.9, 5.42, 19.27]}
        rotationY={Math.PI}
        board="#1d152b"
        textColor="#ffbc71"
      />
      {[-1, 1].map((side) => (
        <Plang
          key={side}
          neon
          text="BALKON"
          width={2.3}
          size={0.23}
          position={[side * 14.45, 5.09, -10.98]}
          board="#1b1731"
          textColor="#84edff"
        />
      ))}
    </group>
  );
}

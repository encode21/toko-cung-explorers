/** @jsxImportSource @/game/jsx */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BoxGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Color,
  MathUtils,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
} from "three";
import { useGame } from "@/state/game-store";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { ScreenPicture } from "../home/HomeScreen";
import { reducedMotion } from "../vehicles/visual";
import { LoadingAsset } from "../engine/arrival-assets";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { cinemaStage } from "./cinema-stage";
import { cinemaFinish } from "./cinema-finish";
import { useCinemaIntro } from "./cinema-intro";
import { CinemaStaff } from "./CinemaStaff";
import { HallColliders } from "./HallColliders";
import { CinemaCounters } from "./CinemaCounters";
import {
  CINEMA,
  SCREEN,
  STUDIO_X,
  STUDIOS,
  PARTITION_X,
  STUDIO_DOORS,
  DOOR_WIDTH,
  hallAt,
} from "./layout";
import { cinemaFloor } from "./cinema-interior";

const lit = new MeshBasicMaterial({ toneMapped: false });
const surfaces = new MeshLambertMaterial({ toneMapped: false });
// Keep the interior readable at midnight without adding dynamic lights to Jakarta.
surfaces.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `outgoingLight = diffuseColor.rgb*.54 + outgoingLight*.43;
    #include <opaque_fragment>`,
  );
};
// All spotlights share one transparent batch. Fade the haze before eye level.
const beam = new CylinderGeometry(0.085, 0.57, 1, 12, 4, true);
const alpha = [];
const positions = beam.getAttribute("position");
for (let i = 0; i < positions.count; i++) {
  const t = positions.getY(i) + 0.5;
  alpha.push(1, 1, 1, 0.135 * t * t);
}
beam.setAttribute("color", new Float32BufferAttribute(alpha, 4));
const haze = new MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  blending: AdditiveBlending,
});
const plate = new BoxGeometry();
const doorParts = [
  [0, 1.38, 0, 0.134, 2.72, 1.067, "#201c20"],
  [0, 1.38, 0, 0.162, 2.47, 0.864, "#393337"],
  [0, 1.21, -0.367, 0.235, 0.47, 0.073, "#b08348"],
] as const;
const transform = new Object3D(),
  color = new Color();

function StudioDoors() {
  const [ref, attach] = useOwnedInstancedMesh();
  const gaps = useRef([0, 0, 0, 0]);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh?.parent?.visible) return;
    const [x, , z] = useGame.getState().playerPos;
    let i = 0,
      n = 0;
    const initialized = !!mesh.instanceColor;
    for (const side of STUDIOS)
      for (const v of STUDIO_DOORS) {
        const dx = x - CINEMA.block.x - side * PARTITION_X,
          dz = z - CINEMA.block.z - v;
        const target = Math.abs(dx) < 2.12 && Math.abs(dz) < 1.71 ? DOOR_WIDTH / 2 : 0;
        const current = gaps.current[n]!;
        const open =
          reducedMotion() || Math.abs(current - target) < 0.001
            ? target
            : MathUtils.damp(current, target, 14, dt);
        gaps.current[n++] = open;
        if (open === current && initialized) {
          i += 2 * doorParts.length;
          continue;
        }
        for (const leaf of STUDIOS)
          for (const [px, py, pz, w, h, d, c] of doorParts) {
            transform.position.set(
              side * PARTITION_X + px,
              py,
              v + leaf * (open + DOOR_WIDTH / 4 + pz),
            );
            transform.scale.set(w, h, d);
            transform.updateMatrix();
            mesh.setColorAt(i, color.set(c));
            mesh.setMatrixAt(i++, transform.matrix);
          }
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }
  });
  return (
    <instancedMesh
      ref={attach}
      args={[plate, surfaces, STUDIOS.length * STUDIO_DOORS.length * 2 * doorParts.length]}
      frustumCulled={false}
      raycast={() => {}}
      dispose={null}
    />
  );
}

function Screens() {
  const inside = useGame((s) => hallAt(...s.playerPos) === CINEMA);
  const intro = useCinemaIntro((s) => s.active);
  const title = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 576;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#09070b";
    c.fillRect(0, 0, 1024, 576);
    c.fillStyle = "white";
    c.textAlign = "center";
    c.font = "1000 133px Arial, sans-serif";
    c.fillText("BIOSKOP", 512, 252);
    c.fillText("CUNG", 512, 374);
    c.fillStyle = "#ffda8d";
    c.font = "bold 36px Arial, sans-serif";
    c.fillText("Selamat menikmati film!", 512, 506);
    return canvas;
  }, []);
  if (!inside) return null;
  return STUDIOS.map((side) =>
    intro ? (
      <mesh key={side} position={[side * STUDIO_X, SCREEN.y, SCREEN.z]}>
        <planeGeometry args={[SCREEN.w, SCREEN.h]} />
        <meshBasicMaterial toneMapped={false} fog={false}>
          <canvasTexture attach="map" args={[title]} colorSpace="srgb" />
        </meshBasicMaterial>
      </mesh>
    ) : (
      <Suspense key={side} fallback={<LoadingAsset />}>
        <ScreenPicture display="tv" face={{ ...SCREEN, x: side * STUDIO_X }} />
      </Suspense>
    ),
  );
}

function LobbyDetails() {
  const figures = useMemo(cinemaStage, []);
  const { mesh, texture } = useMemo(cinemaFinish, []);
  useEffect(
    () => () => {
      figures.dispose();
      mesh.dispose();
      texture.dispose();
    },
    [figures, mesh, texture],
  );
  return (
    <>
      <mesh geometry={figures} position={[-6.06, 0.224, 12.05]}>
        <meshLambertMaterial vertexColors toneMapped={false} emissive="#20171b" />
      </mesh>
      <mesh geometry={mesh}>
        <meshBasicMaterial map={texture} alphaTest={0.5} toneMapped={false} />
      </mesh>
    </>
  );
}

export default function Cinema() {
  const floor = useMemo(cinemaFloor, []);
  const b = CINEMA.block;
  return (
    <>
      <HallColliders hall={CINEMA} items={floor.solid} />
      <CinemaStaff />
      <group name={CINEMA.label} position={[b.x, 0, b.z]}>
        <OutdoorBatch items={floor.shell} shadows={false} castShadow />
        <OutdoorBatch items={floor.trim} material={surfaces} shadows={false} />
        <OutdoorBatch items={floor.round} material={surfaces} shape="round" shadows={false} />
        <OutdoorBatch items={floor.cushions} material={surfaces} shape="bevel" shadows={false} />
        <OutdoorBatch items={floor.lights} material={lit} shadows={false} />
        <OutdoorBatch items={floor.beams} geometry={beam} material={haze} shadows={false} />
        <LobbyDetails />
        <CinemaCounters />
        <StudioDoors />
        <Screens />
      </group>
    </>
  );
}

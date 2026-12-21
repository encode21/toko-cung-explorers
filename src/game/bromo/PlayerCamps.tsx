/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Suspense, useEffect, useMemo } from "react";
import { Mesh, type MeshStandardMaterial, type BufferGeometry, Vector3 } from "three";
import { useGame } from "@/state/game-store";
import { useMobility } from "../mobility/store";
import { Campfire } from "./Campfire";
import { SatayGrill } from "./SatayGrill";
import { MountainLantern } from "../mountain/MountainLantern";
import { useSceneTime } from "../time/scene-time";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { campPoint, GRILL, type CampSite } from "./camping";
import { campGroundError } from "./camping-ground";
import { elevation } from "./model";
import { useBromoTrip } from "./trip";

const chair: OutdoorPart[] = [
  { p: [0, 0.44, 0], s: [0.8, 0.08, 0.61], color: "#457668" },
  { p: [0, 0.77, -0.29], s: [0.8, 0.48, 0.065], rx: -0.15, color: "#527e68" },
  ...[-1, 1].flatMap((side): OutdoorPart[] => [
    { p: [side * 0.375, 0.24, 0], s: [0.046, 0.72, 0.046], rx: 0.8, color: "#3b3831" },
    { p: [side * 0.375, 0.24, 0], s: [0.046, 0.72, 0.046], rx: -0.8, color: "#3b3831" },
    { p: [side * 0.375, 0.5, -0.29], s: [0.046, 1, 0.046], rx: -0.15, color: "#3b3831" },
    { p: [side * 0.4, 0.64, 0.02], s: [0.075, 0.052, 0.64], color: "#b98557" },
  ]),
];

function CampModel({ site, preview, id }: { site: CampSite; preview?: string; id?: string }) {
  const satay = useBromoTrip((s) => (s.satay?.camp === id ? s.satay : null));
  const { scene } = useGLTF("/assets/bromo/player-camp.glb");
  const night = useSceneTime((s) => s.minutes < 360 || s.minutes >= 1080);
  // Keep the baked wood, bedding and grill materials shared between players.
  const { model, canvas } = useMemo(() => {
    const model = scene.clone();
    const roof = model.getObjectByName("Canvas") as Mesh<BufferGeometry, MeshStandardMaterial>;
    const canvas = roof.material.clone();
    roof.material = canvas;
    model.traverse((o) => {
      if (o instanceof Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return { model, canvas };
  }, [scene]);
  useEffect(() => () => canvas.dispose(), [canvas]);
  useEffect(() => {
    canvas.color.set(site.color);
  }, [canvas, site.color]);
  useEffect(() => {
    // Hide the baked skewers while the playable ones are on the grill.
    for (const name of ["Grill22", "Grill39"]) model.getObjectByName(name)!.visible = !satay;
  }, [model, satay]);
  const { x, z, yaw } = site;
  const y = elevation(x, z);
  const ground = (side: number, front: number) => campPoint(site, side, front)[1] - y;
  const fire = ground(0, 4.25);
  const placing = preview !== undefined;
  return (
    <group name={placing ? "CampPreview" : "PlayerCamp"} position={[x, y, z]} rotation-y={yaw}>
      <primitive object={model} />
      {satay && <SatayGrill skewers={satay} />}
      <group position={[0, fire, 4.25]} scale={0.62}>
        <Campfire position={[0, 0, 0]} portable />
      </group>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 1.6, ground(side * 1.6, 4.25), 4.25]}
          rotation-y={(-side * Math.PI) / 2}
        >
          <OutdoorBatch items={chair} />
        </group>
      ))}
      <group position={[2.12, ground(2.12, 2.48), 2.48]} scale={0.65}>
        <MountainLantern position={[0, 0, 0]} active={night} />
      </group>
      {placing ? (
        <mesh position-y={0.15} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[5.34, 5.5, 64]} />
          <meshBasicMaterial
            color={preview ? "#fa6955" : "#6effca"}
            transparent
            opacity={0.88}
            depthTest={false}
          />
        </mesh>
      ) : (
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[1.68, 0.94, 0.08]} position={[0, 0.94, -1.93]} />
          {[-1, 1].map((side) => (
            <CuboidCollider
              key={side}
              args={[0.085, 0.56, 1.95]}
              position={[side * 1.37, 0.56, 0]}
            />
          ))}
          <CuboidCollider args={[0.46, 0.34, 0.23]} position={[GRILL.side, 0.34, GRILL.front]} />
          {[-1, 1].map((side) => (
            <CuboidCollider
              key={"chair" + side}
              args={[0.3, 0.34, 0.43]}
              position={[side * 1.6, ground(side * 1.6, 4.25) + 0.34, 4.25]}
            />
          ))}
          <CuboidCollider args={[0.5, 0.32, 0.5]} position={[0, fire + 0.28, 4.25]} />
        </RigidBody>
      )}
    </group>
  );
}

function Preview() {
  const draft = useBromoTrip((s) => s.campDraft);
  const direction = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    const state = useBromoTrip.getState().campDraft;
    const { camping, vehicles, busy } = useMobility.getState();
    if (!state || busy || !camping) return;
    const [px, , pz] = useGame.getState().playerPos;
    camera.getWorldDirection(direction);
    const angle = Math.atan2(direction.x, direction.z);
    // Frame the camp left of the avatar and the landscape color picker.
    const offset = size.width < 760 ? 5.5 : 3.5;
    const x = Math.round(px + 7 * Math.sin(angle) + offset * Math.cos(angle)),
      z = Math.round(pz + 7 * Math.cos(angle) - offset * Math.sin(angle));
    const yaw =
      (((Math.round((angle + Math.PI) / (Math.PI / 12)) + state.turn) % 24) * Math.PI) / 12;
    const error =
      campGroundError(x, z) ||
      (camping.list.some((c) => Math.hypot(c.x - x, c.z - z) < 11)
        ? "Terlalu dekat kemah lain."
        : "") ||
      (vehicles?.some((v) => Math.hypot(v.pose.x - x, v.pose.z - z) < 8)
        ? "Terlalu dekat kendaraan."
        : "");
    const prev = state.site;
    if (
      prev &&
      prev.x === x &&
      prev.z === z &&
      prev.yaw === yaw &&
      prev.color === state.color &&
      error === state.error
    )
      return;
    useBromoTrip.setState({
      campDraft: { ...state, site: { x, z, yaw, color: state.color }, error },
    });
  });
  return draft?.site ? <CampModel site={draft.site} preview={draft.error ?? ""} /> : null;
}

export function PlayerCamps() {
  const camps = useMobility((s) => s.camping?.list);
  const [x, , z] = useGame((s) => s.playerPos);
  const preview = useBromoTrip((s) => !!s.campDraft);
  const grill = useBromoTrip((s) => s.satay?.camp);
  useEffect(() => {
    if (grill && !camps?.some((c) => c.id === grill && !c.closingAt))
      useBromoTrip.setState({ satay: null });
  }, [grill, camps]);
  useEffect(() => () => useBromoTrip.setState({ satay: null }), []);
  const night = useSceneTime((s) => s.minutes < 360 || s.minutes >= 1080);
  // A single stable light avoids recompiling the world shaders when tents appear.
  const nearest = camps?.reduce(
    (a, b) => (Math.hypot(x - a.x, z - a.z) < Math.hypot(x - b.x, z - b.z) ? a : b),
    camps[0]!,
  );
  const [lx, ly, lz] = nearest ? campPoint(nearest, 0.5, 3.5) : [0, 0, 0];
  return (
    <>
      <pointLight
        position={[lx, ly + 1.35, lz]}
        intensity={night && nearest ? 16 : 0}
        distance={9}
        color="#ffad54"
      />
      <Suspense fallback={null}>
        {preview && <Preview />}
        {camps?.map(
          (c) => Math.hypot(x - c.x, z - c.z) < 130 && <CampModel key={c.id} id={c.id} site={c} />,
        )}
      </Suspense>
    </>
  );
}

/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { isCat } from "@/game/pets/catCoats";
import { companionRig } from "@/game/pets/companion";
import type { PetKind } from "@/game/pets/model";
import { animatePet, trickFrame, trickHold, type TrickPlay } from "@/game/pets/tricks";
import type { Group } from "three";
import { reducedMotion } from "@/game/vehicles/visual";

const previewPose: Record<
  PetKind,
  { scale: number; angle?: number; width?: number; offset?: number; y?: number }
> = {
  doberman: { scale: 1.12, angle: -0.91, width: 1.2 },
  poodle: { scale: 1.13, angle: -0.83, width: 1.1 },
  samoyed: { scale: 1.12, angle: -0.85, width: 1.14 },
  kucing: { scale: 1.27, angle: -0.63 },
  oyen: { scale: 1.27, angle: -0.63 },
  persia: { scale: 1.25, angle: -0.63 },
  nila: { scale: 1.25, angle: -0.59, width: 1.23 },
  husky: { scale: 1.11 },
  shiba: { scale: 1.11 },
  gorila: { scale: 1 },
  panda: { scale: 1.446 },
  pegasus: { scale: 0.92, angle: 0.742, width: 1.26, offset: 0.09 },
  feniks: { scale: 0.595, angle: 0.688, width: 1.31, offset: 0.07, y: -0.674 },
  naga_merah: { scale: 0.438, angle: 1.05, width: 1.2, offset: 0.012, y: -0.674 },
  raptor: { scale: 0.83, angle: 1.04, width: 1.42, offset: 0.1 },
  kirana: { scale: 0.97, angle: -0.58, width: 1.04 },
  naga_mecha: { scale: 0.52, angle: -1.014, width: 1.22, offset: -0.14 },
  naga: { scale: 0.91, angle: -0.55, width: 1.31, offset: -0.06 },
  celestial: { scale: 0.51, angle: -0.51, width: 1.11, y: -0.57 },
};
// Leave room for a full turn at the widest point of the adult wingbeat.
const adultPhoenix = { ...previewPose.feniks, scale: 0.515, offset: 0.014, y: -0.61 };
type Show = {
  kind: PetKind;
  stage: number;
  bond: number;
  coat?: number | undefined;
  trick?: TrickPlay | null;
  rotate?: boolean;
  hatched?: boolean;
};
function Model({
  kind,
  stage,
  bond,
  coat = 0,
  trick = null,
  rotate,
  drag,
}: Show & { drag: MutableRefObject<{ angle: number; manual: boolean }> }) {
  const accessory = bond >= 220 ? 3 : bond >= 100 ? 2 : 1;
  const rig = useMemo(
    () => companionRig(kind, stage, accessory, false, coat),
    [kind, stage, accessory, coat],
  );
  // Start the turntable only after the first loaded pose is visible.
  const loading = useRef<Promise<void> | undefined>(undefined);
  useEffect(() => {
    const pending = "ready" in rig ? rig.ready : undefined;
    const ready = pending instanceof Promise ? pending : undefined;
    loading.current = ready;
    void ready?.then(() => {
      if (loading.current === ready) loading.current = undefined;
    });
    return () => rig.dispose();
  }, [rig]);
  const displayTime = useRef(0);
  const holdFront = isCat(kind) || kind === "kirana" || kind === "naga" || kind === "celestial";
  useEffect(() => {
    // Start face-on when switching coats or revealing a hatchling.
    displayTime.current = 0;
    if (holdFront && !drag.current.manual) drag.current.angle = 0;
  }, [kind, coat, stage, drag, holdFront]);
  const moving = !reducedMotion();
  const flight = rotate && kind === "naga_mecha" && stage === 3 && moving;
  const platform = useRef<Group>(null);
  const aspect = useThree(({ size }) => size.width / Math.max(1, size.height));
  // Both dragons use the same upright proportions until Remaja.
  const profile = kind === "celestial" && stage < 2 ? "naga" : kind;
  const {
    width = 1,
    angle = -0.48,
    offset = 0,
    y = -0.64,
    scale,
  } = stage === 4
    ? { scale: 1.22 }
    : flight
      ? { scale: 0.409, angle: -0.9, width: 1.24, y: -0.55 }
      : kind === "feniks" && stage === 3
        ? adultPhoenix
        : previewPose[profile];
  const fit = Math.min(1, aspect / width);
  const hatchling = profile === "naga" ? 3.55 : 2.54;
  const adolescent = kind === "celestial" && stage === 2 ? 0.65 : scale;
  const framing = (stage === 0 ? hatchling : stage === 1 ? scale * 1.18 : adolescent) * fit;
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const frame = trickFrame(trick, performance.now());
    if (rotate && moving && !drag.current.manual && !loading.current) {
      const step = Math.min(dt, 0.08);
      displayTime.current += step;
      const turn = holdFront ? Math.min(1, Math.max(0, (displayTime.current - 1.25) * 2)) : 1;
      drag.current.angle -= step * 0.64 * turn;
    }
    let yaw = angle + drag.current.angle;
    if (frame?.id === "look") {
      // Even after a manual turn, look towards the viewer via the shortest arc.
      const turn = -0.36 - yaw;
      yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * trickHold(frame.progress);
    }
    // Pull the camera back for tall poses, keeping the plinth in view.
    if (platform.current) {
      const tall =
        frame?.id === "jump" ||
        frame?.id === "spin" ||
        frame?.id === "roll" ||
        frame?.id === "stand";
      const hovering = frame?.id === "hover" || frame?.id === "glide";
      const pull = tall
        ? trickHold(frame.progress)
        : hovering
          ? 0.5 * trickHold(frame.progress)
          : 0;
      platform.current.position.z = -0.98 * pull;
      platform.current.position.y = (flight ? y * fit : y) - 0.36 * pull;
    }
    rig.root.position.set(0, 0, 0);
    animatePet(rig, t, dt, yaw, { speed: 0, sit: 0, roll: 0, happy: Infinity }, frame, flight);
  });
  return (
    <group ref={platform} position={[0, flight ? y * fit : y, 0]}>
      <mesh position-y={-0.052}>
        <cylinderGeometry args={[0.64 * fit, 0.65 * fit, 0.1, 40]} />
        <meshStandardMaterial color="#bdb1bb" />
      </mesh>
      <mesh position-y={0.002} rotation-x={-Math.PI / 2} scale={[0.52 * fit, 0.36 * fit, 1]}>
        <circleGeometry args={[1, 40]} />
        <meshBasicMaterial color="#523747" transparent opacity={0.17} depthWrite={false} />
      </mesh>
      <group scale={framing} position-x={offset * fit * rig.root.scale.x}>
        <primitive object={rig.root} />
      </group>
    </group>
  );
}

export function PetPreview(props: Show) {
  const drag = useRef({ angle: 0, manual: false });
  const last = useRef<number | null>(null);
  return (
    <div
      className="pet-stage"
      data-hatched={props.hatched || undefined}
      onPointerDown={(e) => {
        last.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onLostPointerCapture={() => {
        last.current = null;
      }}
      onPointerMove={(e) => {
        if (last.current == null || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        drag.current.manual = true;
        drag.current.angle += (e.clientX - last.current) * 0.016;
        last.current = e.clientX;
      }}
    >
      <Canvas flat camera={{ position: [0, 0.68, 3.65], fov: 35 }} dpr={[1, 1.5]}>
        <hemisphereLight intensity={1.86} groundColor="#e8c4ab" />
        <directionalLight position={[-3, 4, 3]} intensity={1.45} />
        <Model {...props} drag={drag} />
      </Canvas>
    </div>
  );
}

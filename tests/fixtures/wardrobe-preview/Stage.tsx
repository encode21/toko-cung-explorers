/** @jsxImportSource @/game/jsx */
import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as CameraControls } from "three-stdlib";
import { Group, SkinnedMesh } from "three";
import { applyOutfitPose } from "../collections/pose.mjs";
import { DEFAULT_AVATAR } from "@/identity/avatar";
import type { Outfit } from "@/identity/outfit";
import LocalAvatarTrial from "@/game/avatar/LocalAvatarTrial";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { characterNight } from "@/game/avatar/trial-lighting";
import { model } from "./catalog";
import type { Motion } from "./motions";
import { Suspense } from "react";

export type Focus = "Tubuh" | "Bahu" | "Wajah" | "Kaki";
export type Viewer = {
  look: Outfit;
  focus: Focus;
  motion: Motion;
  night: boolean;
  playback: number;
  controls: MutableRefObject<CameraControls | null>;
  advanceStep: MutableRefObject<number>;
  view: { yaw: number };
};

// Own the clock on this canvas only. Dragging and zooming still work during a pause.
function Clock({ playback, advanceStep }: Viewer) {
  const { advance, clock } = useThree();
  useEffect(() => {
    let previous = performance.now(),
      frame = 0;
    const tick = (now: number) => {
      const seconds = Math.min(0.05, (now - previous) / 1000) * playback + advanceStep.current;
      advanceStep.current = 0;
      previous = now;
      advance(clock.elapsedTime + seconds);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [advance, clock, playback, advanceStep]);
  return null;
}

function Camera({ controls, view, focus, motion, look, night }: Viewer) {
  const { camera, size, scene } = useThree();
  const previousView = useRef<Viewer["view"] | null>(null);
  const child = look.explorer.age === "child";
  const wings = look.explorer.back !== "none";
  const seated = motion.startsWith("Ride") || motion === "Sit";
  useLayoutEffect(() => {
    characterNight(scene).value = night ? 1 : 0;
  }, [scene, night]);
  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const yaw = previousView.current === view ? orbit.getAzimuthalAngle() : view.yaw;
    previousView.current = view;
    const ratio = size.width / size.height;
    const [center, vertical, horizontal] = (
      {
        Tubuh: [
          0.91,
          wings ? 2.49 : motion === "Jump" ? 2.65 : 2.13,
          wings ? 2.98 : motion === "T" ? 2.15 : 1.12,
        ],
        Bahu: [1.43, 1.1, motion === "T" ? 2.15 : 1.35],
        Wajah: [1.59, 0.79, 0.72],
        Kaki: [0.36, 0.91, 0.66],
      } as const
    )[focus];
    const height = Math.max(vertical, horizontal / ratio);
    const distance = height / (2 * Math.tan((25 * Math.PI) / 360));
    const y =
      center * (child ? 0.86 : 1) -
      (seated ? 0.36 : 0) +
      (motion === "Jump" && focus === "Tubuh" ? 0.2 : 0);
    orbit.target.set(0, y, seated ? 0.15 : 0);
    camera.position.set(
      Math.sin(yaw) * distance,
      y + 0.055,
      Math.cos(yaw) * distance + orbit.target.z,
    );
    orbit.update();
  }, [camera, controls, size.width, size.height, view, focus, motion, child, wings, seated]);
  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      minDistance={0.92}
      maxDistance={10.3}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI * 0.8}
      enableDamping={false}
    />
  );
}

// Capture the clone before the first mixer tick. During inspection keep
// the wearer's dimensions, but remove idle sway and restore the animation
// immediately after drawing. Never change the GLB or the inverse binds.
function fittingPreview(mesh: SkinnedMesh) {
  const joints = mesh.skeleton.bones.map((bone) => ({
    bone,
    rest: bone.quaternion.clone(),
    animated: bone.quaternion.clone(),
  }));
  const hips = mesh.skeleton.bones.find((b) => /^(mixamorigHips|Hip)_/.test(b.name))!;
  const base = hips.position.clone(),
    position = base.clone();
  return {
    mesh,
    apply() {
      position.copy(hips.position);
      hips.position.copy(base);
      for (const { bone, rest, animated } of joints) {
        animated.copy(bone.quaternion);
        bone.quaternion.copy(rest);
      }
    },
    restore() {
      hips.position.copy(position);
      for (const { bone, animated } of joints) bone.quaternion.copy(animated);
    },
  };
}

function fitting(motion: Motion) {
  return motion === "T" || motion === "Down" || motion === "Elbow";
}

function Character({ look, motion }: Viewer) {
  const root = useRef<Group>(null);
  const preview = useRef<ReturnType<typeof fittingPreview> | null>(null);
  const phase = useRef<AvatarAnimation | undefined>(undefined);
  const velocity = useRef(0),
    timer = useRef(0);
  const avatar = useMemo(
    () => ({ ...DEFAULT_AVATAR, ...look, skin: look.explorer.colors.skin }),
    [look],
  );
  useLayoutEffect(() => {
    timer.current = 0;
  }, [motion]);
  useFrame((_, dt) => {
    timer.current += dt;
    const t = timer.current;
    velocity.current = motion === "Run" ? 7.4 : motion === "Walk" ? 3.6 : 0;
    phase.current = fitting(motion) || velocity.current ? undefined : motion;
    if (!root.current) return;
    const mesh = root.current.getObjectByName(model(look) === "oguri" ? "Object_710" : "Object_7");
    if (mesh instanceof SkinnedMesh && preview.current?.mesh !== mesh)
      preview.current = fittingPreview(mesh);
    root.current.position.y = 0;
    if (motion === "Jump") {
      const p = t % 1.65;
      phase.current = p < 0.34 ? "Jump" : p < 0.72 ? "JumpFall" : p < 1 ? "JumpLand" : "Idle";
      const k = Math.min(1, p / 0.72);
      root.current.position.y = 1.66 * k * (1 - k);
    }
    if (["Wave", "Laugh", "Drink"].includes(motion) && t % 3.2 > 2.65) phase.current = "Idle";
  }, -2);
  useFrame(({ gl, scene, camera }) => {
    const sample = preview.current;
    if (!sample || !root.current || !fitting(motion)) return gl.render(scene, camera);
    sample.apply();
    try {
      applyOutfitPose(root.current, model(look), motion);
      gl.render(scene, camera);
    } finally {
      sample.restore();
    }
  }, 1);
  return (
    <group ref={root}>
      <LocalAvatarTrial
        localTrial={model(look)}
        avatar={avatar}
        speed={velocity}
        animation={phase}
        wardrobePreview
        playerAvatar
        previewTrail
      />
    </group>
  );
}

export function Stage(props: Viewer) {
  return (
    <Canvas
      frameloop="never"
      dpr={[1, 2]}
      camera={{ fov: 25, near: 0.01, far: 50, position: [0, 0.95, 4.5] }}
      gl={{ antialias: true, alpha: true }}
    >
      <hemisphereLight args={["#eef6ff", "#baa58d", 2]} />
      <directionalLight position={[3, 4, 4]} intensity={2} />
      <directionalLight position={[-3, 2, -2]} intensity={0.6} />
      {props.focus === "Tubuh" &&
        !props.motion.startsWith("Ride") &&
        props.motion !== "Sit" &&
        props.motion !== "Swim" && (
          <group rotation-x={-Math.PI / 2} position-y={-0.018}>
            <mesh>
              <circleGeometry args={[0.56, 96]} />
              <meshBasicMaterial transparent depthWrite={false} color="#558db9" opacity={0.22} />
            </mesh>
            <mesh>
              <ringGeometry args={[0.542, 0.551, 96]} />
              <meshBasicMaterial transparent depthWrite={false} color="#edffff" opacity={0.72} />
            </mesh>
            <mesh>
              <ringGeometry args={[0.575, 0.58, 96]} />
              <meshBasicMaterial transparent depthWrite={false} color="#e8ffff" opacity={0.42} />
            </mesh>
          </group>
        )}
      <Camera {...props} />
      <Clock {...props} />
      <Suspense fallback={null}>
        <Character {...props} />
      </Suspense>
    </Canvas>
  );
}

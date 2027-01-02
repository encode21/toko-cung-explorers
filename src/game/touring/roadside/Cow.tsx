/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mobilityNow } from "@/game/mobility/store";
import { cowAt, type RoadEvent } from "./events";

const COATS = ["Bali", "Perah", "Ongole"];
/** Metres per round of the Walk clip: STRIDE in scripts/blender/sapi.py. */
const STRIDE = 0.96;

export function Cow({ n, event }: { n: number; event: RoadEvent }) {
  const root = useRef<T.Group>(null),
    body = useRef<RapierRigidBody>(null);
  const { scene, animations } = useGLTF("/assets/touring/sapi.glb");
  const cow = useMemo(() => {
    const model = clone(scene);
    const coat = COATS[(n + event.site.id) % COATS.length]!;
    for (const name of COATS) if (name !== coat) model.getObjectByName(name)?.removeFromParent();
    const mesh = model.getObjectByName(coat) as T.SkinnedMesh;
    mesh.castShadow = mesh.receiveShadow = true;
    // The pose reaches well outside the bounds of the bind pose while grazing.
    mesh.frustumCulled = false;
    const mixer = new T.AnimationMixer(model);
    const play = (name: string) => mixer.clipAction(T.AnimationClip.findByName(animations, name)!);
    const walk = play("Walk").play(),
      wait = play(n % 3 === 2 ? "Idle" : "Graze").play();
    wait.time = n * 1.3;
    // The walk follows the ground it covers, so the hooves stay where they land.
    walk.timeScale = 0;
    return { model, mixer, walk, wait, skeleton: mesh.skeleton, stepping: 0 };
  }, [scene, animations, n, event.site.id]);
  useEffect(
    () => () => {
      cow.mixer.stopAllAction();
      cow.skeleton.dispose();
    },
    [cow],
  );
  useFrame((_, dt) => {
    const g = root.current,
      rb = body.current;
    if (!g) return;
    const { lateral, along, heading, walked, moving } = cowAt(n, mobilityNow() / 1000);
    const { p, yaw, grade } = event.site;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      side = Math.abs(lateral);
    const x = p[0] + lateral * cos + along * sin,
      z = p[2] - lateral * sin + along * cos,
      y = p[1] + along * grade + 0.018 - 0.208 * T.MathUtils.smoothstep(side, 5.2, 7.9);
    g.position.set(x, y, z);
    g.rotation.y = yaw + heading;
    cow.stepping = T.MathUtils.damp(cow.stepping, moving ? 1 : 0, 5, dt);
    cow.walk.setEffectiveWeight(cow.stepping);
    cow.wait.setEffectiveWeight(1 - cow.stepping);
    cow.walk.time = ((walked / STRIDE + n * 0.37) % 1) * cow.walk.getClip().duration;
    cow.mixer.update(dt);
    if (!rb?.isValid()) return;
    const q = { x: 0, y: Math.sin(g.rotation.y / 2), z: 0, w: Math.cos(g.rotation.y / 2) };
    if (rb.translation().y < -400) {
      // First frame: place it, a sweep from below would hit like a cannonball.
      rb.setTranslation({ x, y, z }, true);
      rb.setRotation(q, true);
      return;
    }
    rb.setNextKinematicTranslation({ x, y, z });
    rb.setNextKinematicRotation(q);
  });
  return (
    <>
      <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[0, -500, 0]}>
        <CuboidCollider args={[0.34, 0.7, 1.05]} position={[0, 0.75, 0.05]} />
      </RigidBody>
      <group ref={root}>
        <primitive object={cow.model} />
      </group>
    </>
  );
}

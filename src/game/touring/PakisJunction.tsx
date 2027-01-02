/** @jsxImportSource @/game/jsx */
import { memo, Suspense, useCallback, useLayoutEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Vector4,
  Texture,
  type ShaderMaterial,
  type Camera,
  type Group,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from "three";
import { CollisionProvider } from "../bromo/DelayedBody";
import { TollRails } from "../bromo/TollRails";
import { TollGate } from "../bromo/TollGate";
import { PakisTerminal } from "../bromo/PakisTerminal";
import { MalangRoadside } from "../bromo/MalangRoadside";
import { NearPakisRoad } from "../bromo/Terrain";
import { elevation } from "../bromo/model";
import { DirectionSigns } from "../world/DirectionSigns";
import type { DirectionSign } from "../world/road-signs";
import { junction, pakisOnly } from "./pakis-world";
import { useGame } from "@/state/game-store";

const signs: DirectionSign[] = [
  {
    x: -8550,
    z: 2177.8,
    yaw: -Math.PI / 2,
    postX: -6.2,
    left: ["Tumpang", "Bromo"],
    right: ["Jakarta · tol"],
  },
  {
    x: -8490,
    z: 2132,
    yaw: Math.PI - 0.04,
    postX: -6.8,
    right: ["Malang · tanpa tol"],
    straight: ["Jakarta · tol"],
  },
  { x: -8500, z: 2225, yaw: -0.06, postX: -7, left: ["Malang · tanpa tol"], straight: ["Bromo"] },
];
const tasks = [
  ["road", NearPakisRoad],
  ["rails", () => <TollRails section="junction" />],
  ["terminal", PakisTerminal],
  ["toll", () => <TollGate booth="pakis" />],
  ["trees", () => <MalangRoadside junction />],
  ["signs", () => <DirectionSigns sites={signs} ground={elevation} />],
] as const;
const pause = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function maps(root: Group) {
  const textures = new Set<Texture>();
  function add(value: unknown) {
    if (value instanceof Texture && value.image?.width && !value.isRenderTargetTexture)
      textures.add(value);
  }
  root.traverse((obj) => {
    if ("textRenderInfo" in obj) add((obj.textRenderInfo as { sdfTexture?: Texture })?.sdfTexture);
    if (!("material" in obj)) return;
    for (const material of [obj.material].flat() as ShaderMaterial[]) {
      Object.values(material).forEach(add);
      if (material.uniforms)
        for (const { value } of Object.values<{ value: unknown }>(material.uniforms)) add(value);
    }
  });
  return textures;
}

// Use the actual lights and framebuffer. The normal draw overwrites this single pixel.
function prepareBuffers(root: Group, gl: WebGLRenderer, scene: Scene, camera: Camera) {
  const saved = gl.getScissor(new Vector4()),
    test = gl.getScissorTest();
  const excluded = new Map<Object3D, number>(),
    unculled: Object3D[] = [],
    hidden: Object3D[] = [];
  const mask = camera.layers.mask,
    layer = 27;
  scene.traverse((obj) => {
    if ("isLight" in obj || "material" in obj) {
      excluded.set(obj, obj.layers.mask);
      if ("isLight" in obj) obj.layers.enable(layer);
      else obj.layers.disable(layer);
    }
  });
  root.traverse((obj) => {
    if ("material" in obj) {
      obj.layers.enable(layer);
      if (obj.frustumCulled) {
        unculled.push(obj);
        obj.frustumCulled = false;
      }
    }
    if (!obj.visible) {
      hidden.push(obj);
      obj.visible = true;
    }
  });
  try {
    camera.layers.set(layer);
    gl.setScissor(0, 0, 1, 1);
    gl.setScissorTest(true);
    gl.render(scene, camera);
  } finally {
    for (const obj of hidden) obj.visible = false;
    for (const obj of unculled) obj.frustumCulled = true;
    for (const [obj, savedMask] of excluded) obj.layers.mask = savedMask;
    camera.layers.mask = mask;
    gl.setScissor(saved);
    gl.setScissorTest(test);
  }
}

type StageProps = { index: number; finish: (index: number) => void; full: boolean };
const Stage = memo(function Stage({ index, finish, full }: StageProps) {
  const [name, Contents] = tasks[index]!;
  const root = useRef<Group>(null);
  const live = useRef(false);
  const { gl, camera, scene } = useThree();
  const [solid, attach] = useState(false);
  useLayoutEffect(() => {
    let stopped = false;
    const obj = root.current!;
    async function prepare() {
      await pause();
      await pause();
      if (stopped) return;
      obj.updateWorldMatrix(true, true);
      const ctx = gl.getContext() as WebGL2RenderingContext;
      const parallel = ctx.getExtension("KHR_parallel_shader_compile");
      const pending = gl.compileAsync(obj, camera, scene);
      ctx.flush();
      await pending;
      if (!parallel && !stopped) {
        const fence = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        ctx.flush();
        if (fence) {
          try {
            while (!stopped && ctx.clientWaitSync(fence, 0, 0) === ctx.TIMEOUT_EXPIRED)
              await pause();
          } finally {
            ctx.deleteSync(fence);
          }
        }
        // Drivers without KHR may defer linking until first use.
        await new Promise((resolve) =>
          setTimeout(resolve, name === "terminal" ? 420 : name === "road" ? 280 : 110),
        );
      }
      if (stopped) return;
      for (const texture of maps(obj)) {
        await pause();
        if (stopped) return;
        gl.initTexture(texture);
      }
      await pause();
      if (stopped) return;
      prepareBuffers(obj, gl, scene, camera);
      await pause();
      if (!stopped) attach(true);
    }
    void prepare().catch((error) => console.error("Pakis preparation failed", error));
    return () => {
      stopped = true;
    };
  }, [name, gl, camera, scene]);
  useLayoutEffect(() => {
    if (!solid) return;
    let stopped = false;
    void pause()
      .then(pause)
      .then(() => {
        if (stopped) return;
        live.current = true;
        finish(index);
      });
    return () => {
      stopped = true;
    };
  }, [solid, finish, index]);
  useFrame(() => {
    if (!root.current || !live.current) return;
    const x = camera.position.x;
    const lead = name === "road" || name === "rails" || name === "trees" ? 270 : 65;
    root.current.visible = !full && (x < 0 || x >= 8450 - 460 - lead);
  }, -0.5);
  return (
    <group name={name} ref={root} visible={false}>
      <CollisionProvider value={solid && !full}>
        <Contents />
      </CollisionProvider>
    </group>
  );
});

export default function PakisJunction({ full }: { full: boolean }) {
  // A flight can start on the terminal apron. Its floor must exist on the first physics step.
  const [arrival] = useState(() => {
    const [x, , z] = useGame.getState().playerPos;
    return pakisOnly(x, z);
  });
  const [count, next] = useState(1);
  useLayoutEffect(() => {
    junction.ready = arrival;
    return () => {
      junction.ready = false;
    };
  }, [arrival]);
  const finish = useCallback((index: number) => {
    if (index + 1 === tasks.length) junction.ready = true;
    else next(index + 2);
  }, []);
  if (arrival)
    return (
      <>
        {tasks.map(([name, Contents]) =>
          name === "road" && full ? null : <Contents key={name} />,
        )}
      </>
    );
  return (
    <>
      {tasks.slice(0, count).map(([name], index) => (
        <Suspense key={name} fallback={null}>
          <Stage index={index} finish={finish} full={full && name === "road"} />
        </Suspense>
      ))}
    </>
  );
}

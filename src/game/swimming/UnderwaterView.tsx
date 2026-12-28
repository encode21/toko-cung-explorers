/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BackSide, Color, Group, InstancedMesh, Fog, Object3D } from "three";
import { useGame } from "@/state/game-store";
import { useControls } from "../player/control-state";
import { reducedMotion } from "../vehicles/visual";
import { sceneLighting } from "../time/lighting";
import { waterAt } from "./model";

const day = new Color("#197983");
const night = new Color("#0a304e");
const bubbles = 16;

// The underside of the sea masks the sky, including on maps with a single-sided ocean.
// Fade into the same tint as the submerged view's distance fog.
export function UnderwaterView() {
  const view = useRef<Group>(null);
  const trail = useRef<InstancedMesh>(null);
  const bead = useMemo(() => new Object3D(), []);
  const uniforms = useMemo(
    () => ({
      haze: { value: new Color() },
      time: { value: 0 },
      level: { value: 0 },
      sun: { value: 1 },
    }),
    [],
  );
  useFrame(({ camera, scene, clock }) => {
    const group = view.current;
    if (!group || !trail.current) return;
    group.visible = false;
    if (!useControls.getState().dive) return;
    const [x, y, z] = useGame.getState().playerPos;
    const water = waterAt(x, z);
    if (!water || camera.position.y >= water.surface) return;
    group.visible = true;
    group.position.copy(camera.position);
    const still = reducedMotion();
    const t = still ? 0 : clock.elapsedTime;
    const depth = water.surface - camera.position.y;
    const light = sceneLighting.street;
    const haze = uniforms.haze.value.copy(day).lerp(night, light);
    uniforms.time.value = t;
    uniforms.sun.value = 1 - 0.77 * light;
    uniforms.level.value = depth;
    if (scene.fog instanceof Fog) {
      scene.fog.color.copy(haze);
      scene.fog.near = 1.5;
      scene.fog.far = 21;
    }
    const air = trail.current;
    air.visible = y < water.surface - 1.15 && !still;
    if (!air.visible) return;
    air.position.set(x, y, z).sub(camera.position);
    for (let i = 0; i < bubbles; i++) {
      const age = (t * (0.46 + 0.05 * (i % 4)) + i * 0.618) % 1;
      const angle = i * 2.4 + age * 2;
      const spread = 0.28 + age * 0.48;
      bead.position.set(
        Math.cos(angle) * spread,
        0.52 + age * (water.surface - y - 0.58),
        Math.sin(angle) * spread,
      );
      bead.scale.setScalar((0.018 + 0.009 * (i % 3)) * Math.sin(Math.PI * age));
      bead.updateMatrix();
      air.setMatrixAt(i, bead.matrix);
    }
    air.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={view} visible={false} name="Bawah air">
      <mesh frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[23, 32, 16]} />
        <shaderMaterial
          side={BackSide}
          uniforms={uniforms}
          toneMapped={false}
          vertexShader={`
            varying vec3 ray;
            void main() {
              ray = position;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }`}
          fragmentShader={`
            uniform vec3 haze;
            uniform float time, level, sun;
            varying vec3 ray;
            void main() {
              vec3 d = normalize(ray);
              vec2 p = cameraPosition.xz + d.xz * level / max(.08, d.y);
              float waves = sin(3.2*p.x + time + 1.6*sin(1.7*p.y - time*.7))
                          + sin(6.4*p.y + 2.4*p.x + time*.5);
              float glow = .3 + .09*waves + .45*smoothstep(1.4, 2., waves);
              vec3 water = haze + sun * vec3(.4,.82,.79) * glow * smoothstep(.015,.46,d.y);
              gl_FragColor = vec4(water,1.);
              #include <colorspace_fragment>
            }`}
        />
      </mesh>
      <instancedMesh
        ref={trail}
        args={[undefined, undefined, bubbles]}
        frustumCulled={false}
        raycast={() => null}
      >
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial transparent opacity={0.6} color="#dcffff" depthWrite={false} />
      </instancedMesh>
    </group>
  );
}

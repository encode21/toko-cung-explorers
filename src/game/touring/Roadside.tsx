/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as T from "three";
import { streetLevel } from "../time/lighting";
import { CulledOutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { paths } from "./model";
import { ridgeFog } from "../time/atmosphere";
import { lots, hamlets, type House } from "./estate";
import { reliefAt } from "./Terrain";
import { MeshGround } from "./MeshGround";

const porchSteps = [1.8, 5.75, 0.29, 6.85, -0.52] as const;

export function Roadside({ x, z }: { x: number; z: number }) {
  const { nodes } = useGLTF("/assets/touring/rumah.glb");
  const { houses, near } = useMemo(() => {
    const houses = new Map<House, OutdoorPart[]>();
    function place(kind: House, p: OutdoorPart["p"], ry: number, k: number) {
      if (!houses.has(kind)) houses.set(kind, []);
      houses.get(kind)!.push({
        p,
        s: [k, k, k],
        ry,
        color: ["#fffaf2", "#efd3b1", "#d2dedd", "#f2eac7"][Math.abs(Math.round(p[0])) % 4]!,
      });
    }
    const local = lots.filter(({ p }) => Math.hypot(x - p[0], z - p[2]) < 360);
    for (const { kind, p, yaw } of local) place(kind, p, yaw, 1);
    for (const [a, b, i, id] of hamlets) {
      if (Math.hypot(x - a!, z - b!) > 360) continue;
      const [u, h, v] = paths.main[i!]!;
      place(
        id! % 2 ? "Vila" : "Pondok",
        [a!, reliefAt(a!, b!, h) - 0.5, b!],
        Math.atan2(u - a!, v - b!),
        1.1,
      );
    }
    const near = Array.from(houses).flatMap(([kind, items]) =>
      items
        .filter(({ p }) => Math.hypot(x - p[0], z - p[2]) < 132)
        .map((item) => ({ kind, ...item })),
    );
    return { houses, near };
  }, [x, z]);
  return (
    <>
      {Array.from(houses, ([kind, items]) => {
        const mesh = nodes["GEO-" + kind] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
        mesh.material.onBeforeCompile = (shader) => {
          ridgeFog(shader);
          shader.uniforms["streetLevel"] = streetLevel;
          shader.fragmentShader =
            "uniform float streetLevel;\n" +
            shader.fragmentShader.replace(
              "#include <emissivemap_fragment>",
              `#include <emissivemap_fragment>
        // The glTF exporter flips Blender's V coordinate. The windows
        // occupy the left half of the third quarter of the atlas.
        if(vMapUv.x<.5 && vMapUv.y>.5 && vMapUv.y<.75)
          totalEmissiveRadiance += streetLevel*vec3(1.,.49,.13)*(.18+diffuseColor.g*6.);
        if(vMapUv.y>.75) totalEmissiveRadiance+=streetLevel*vec3(.32,.23,.15)*diffuseColor.rgb;`,
            );
        };
        return (
          <CulledOutdoorBatch
            key={kind}
            items={items}
            geometry={mesh.geometry}
            material={mesh.material}
          />
        );
      })}
      {near.map(({ kind, p, ry, s: [k] }) => (
        <MeshGround
          key={p.join("/")}
          mesh={nodes["GEO-" + kind] as T.Mesh}
          at={p}
          yaw={ry!}
          scale={k}
          steps={porchSteps}
        />
      ))}
    </>
  );
}

/** @jsxImportSource @/game/jsx */
import { memo, useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { Box3, PerspectiveCamera, Ray, Vector3, type Object3D } from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { HOME_ORIGIN } from "./model";
import { DecorModel } from "./DecorModels";
import { BuiltinColliders, HomeFurniture } from "./HomeFurniture";
import { HomeScreen } from "./HomeScreen";
import { placementWarning, useHomeDesign } from "./design-store";
import { floorArea, footprint, homeItem, type Placement } from "./design";
import { editView, useEditView } from "./edit-view";

function EditorCamera({ level, floor }: { level: number; floor: 0 | 1 }) {
  const frame = useEditView();
  const moving = useHomeDesign((s) => s.moving);
  const set = useThree((s) => s.set);
  const get = useThree((s) => s.get);
  const camera = useMemo(() => Object.assign(new PerspectiveCamera(), { manual: true }), []);
  useLayoutEffect(() => {
    const previous = get().camera;
    set({ camera });
    return () => {
      // R3F only resizes the active camera while this one is in use.
      const { width, height } = get().size;
      if ("isPerspectiveCamera" in previous && !previous.manual && height > 0) {
        previous.aspect = width / height;
        previous.updateProjectionMatrix();
      }
      set({ camera: previous });
    };
  }, [get, set, camera]);
  useLayoutEffect(() => {
    const view = editView(level, floor, frame);
    camera.copy(view.camera);
    camera.position.x += HOME_ORIGIN[0];
    camera.position.z += HOME_ORIGIN[2];
    camera.updateMatrixWorld();
  }, [frame, level, floor, camera]);
  // Temporarily hide only pieces between the lens and the selection. Their physics never change.
  const bounds = useMemo(() => new WeakMap<Object3D, Box3>(), []);
  useLayoutEffect(() => {
    const target = moving
      ? new Vector3(
          HOME_ORIGIN[0] + moving.x,
          floorArea(level, floor).y + (moving.height ?? 0) + footprint(moving)[2] / 2,
          HOME_ORIGIN[2] + moving.z,
        )
      : camera.position.clone();
    const distance = camera.position.distanceTo(target);
    const ray = new Ray(camera.position, target.sub(camera.position).normalize());
    const hit = new Vector3();
    const hidden: Object3D[] = [];
    for (const name of ["HomeFurniture", "HomePlacedItems"]) {
      const group = get().scene.getObjectByName(name);
      if (!group) continue;
      for (const obj of group.children) {
        if (!obj.visible) continue;
        let box = bounds.get(obj);
        if (!box) {
          obj.updateWorldMatrix(true, true);
          box = new Box3().setFromObject(obj);
          bounds.set(obj, box);
        }
        if (
          box.containsPoint(camera.position) ||
          (moving &&
            ray.intersectBox(box, hit) &&
            hit.distanceTo(camera.position) < distance - 0.02)
        ) {
          hidden.push(obj);
          obj.visible = false;
        }
      }
    }
    return () => {
      for (const obj of hidden) obj.visible = true;
    };
  }, [bounds, camera, moving, frame, level, floor, get]);
  return null;
}

const Piece = memo(function Piece({
  p,
  level,
  simple,
  highlight,
  selectable,
}: {
  p: Placement;
  level: number;
  simple: boolean;
  highlight?: string;
  selectable?: boolean;
}) {
  const [w, d, h] = footprint(p);
  const item = homeItem(p.itemId)!;
  return (
    <group
      name={item.builtin ? item.label : "HomeItem-" + p.id}
      position={[p.x, floorArea(level, p.floor).y + (p.height ?? 0), p.z]}
    >
      <group rotation-y={(p.rotation * Math.PI) / 2}>
        {item.builtin ? (
          <HomeFurniture itemId={p.itemId}>
            {(p.itemId === "computer" || p.itemId === "tv") && <HomeScreen display={p.itemId} />}
          </HomeFurniture>
        ) : (
          <DecorModel itemId={p.itemId} lowDetail={simple} />
        )}
      </group>
      {p.wall && (selectable || highlight) && (
        <group rotation-y={(p.rotation * Math.PI) / 2}>
          <mesh position={[0, h / 2, -item.size![1]! / 2 + 0.006]}>
            <planeGeometry args={[item.size![0]! + 0.16, h + 0.16]} />
            <meshBasicMaterial
              color={highlight ?? "#31beeb"}
              transparent
              opacity={highlight ? 0.64 : 0.18}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}
      {!p.wall && selectable && (
        <group rotation-x={-Math.PI / 2} position={[0, 0.064, 0]} scale={[w + 0.45, d + 0.45, 1]}>
          <mesh>
            <ringGeometry args={[0.43, 0.5, 40]} />
            <meshBasicMaterial color="#0986b4" toneMapped={false} />
          </mesh>
          <mesh>
            <ringGeometry args={[0.5, 0.53, 40]} />
            <meshBasicMaterial color="#fffce8" toneMapped={false} />
          </mesh>
        </group>
      )}
      {!p.wall && highlight && (
        <group position={[0, 0.065, 0]}>
          <mesh rotation-x={-Math.PI / 2}>
            <planeGeometry args={[w + 0.23, d + 0.23]} />
            <meshBasicMaterial
              color={highlight}
              toneMapped={false}
              transparent
              opacity={0.45}
              depthWrite={false}
            />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position={[0, 0, side * (d / 2 + 0.1)]}>
                <boxGeometry args={[w + 0.27, 0.04, 0.065]} />
                <meshBasicMaterial toneMapped={false} color={highlight} />
              </mesh>
              <mesh position={[side * (w / 2 + 0.1), 0, 0]}>
                <boxGeometry args={[0.065, 0.04, d + 0.2]} />
                <meshBasicMaterial toneMapped={false} color={highlight} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
});

function placementKey(p: Placement) {
  return [p.id, p.x, p.z, p.height, p.rotation, p.floor].join(":");
}

export function HomePlacements() {
  const state = useHomeDesign();
  const { editing, level, floor, placements, moving } = state;
  const candidate = editing ? moving : null;
  return (
    <>
      {editing && <EditorCamera level={level} floor={floor} />}
      <group name="HomePlacedItems">
        {placements.map(
          (p) =>
            p.id !== candidate?.id &&
            homeItem(p.itemId)?.size && (
              <Piece
                key={placementKey(p)}
                p={p}
                level={level}
                simple={placements.length > 20}
                selectable={editing && p.floor === floor && !candidate && !state.panel}
              />
            ),
        )}
      </group>
      {candidate && (
        <Piece
          p={candidate}
          level={level}
          simple={false}
          highlight={placementWarning(state) ? "#fa533b" : "#0ae3cb"}
        />
      )}
      <CommittedColliders
        key={level + "-" + state.revision}
        placements={placements}
        level={level}
      />
    </>
  );
}

// Only confirmed placements affect walking. A dragged preview never moves the avatar.
const CommittedColliders = memo(function CommittedColliders({
  placements,
  level,
}: {
  placements: Placement[];
  level: number;
}) {
  return (
    <RigidBody type="fixed" colliders={false}>
      {placements.map((p) => {
        const item = homeItem(p.itemId);
        if (!item?.size) return null;
        const y = floorArea(level, p.floor).y + (p.height ?? 0);
        if (item.builtin) {
          return (
            <group
              key={placementKey(p)}
              position={[p.x, y, p.z]}
              rotation-y={(p.rotation * Math.PI) / 2}
            >
              <BuiltinColliders itemId={p.itemId} />
            </group>
          );
        }
        const [w, d, h] = footprint(p);
        return (
          <CuboidCollider
            key={placementKey(p)}
            args={[w / 2, h / 2, d / 2]}
            position={[p.x, y + h / 2, p.z]}
          />
        );
      })}
    </RigidBody>
  );
});

/** @jsxImportSource @/game/jsx */
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type Group, Box3, PerspectiveCamera, Ray, Vector3, type Object3D } from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useGame } from "@/state/game-store";
import { Partition } from "./Partition";
import { HomeDoor } from "./HomeDoor";
import { passageHeight } from "./opening-parts";
import { HOME_ORIGIN } from "./model";
import { AquariumFish } from "./AquariumFish";
import { StandExhibit } from "./StandExhibit";
import { DecorModel } from "./DecorModels";
import { BuiltinColliders, HomeFurniture } from "./HomeFurniture";
import { HomeAppliances, PoweredDetails } from "./HomeAppliances";
import { deviceOn } from "./interaction-layout";
import { useHome } from "./store";
import { HomeScreen } from "./HomeScreen";
import { placementWarning, useHomeDesign } from "./design-store";
import { floorArea, footprint, homeItem, moveTableContents, type Placement } from "./design";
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
        if (
          !obj.visible ||
          obj.userData["pen"] ||
          (moving?.tableId && obj.name === "HomeItem-" + moving.tableId) ||
          (moving && obj.userData["tableId"] === moving.id)
        )
          continue;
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

function AutomaticDoor({ p, level }: { p: Placement; level: number }) {
  const hinges = useRef<Group>(null);
  const approach = useRef(0);
  const y = floorArea(level, p.floor).y;
  const item = homeItem(p.itemId)!;
  const width = item.passageWidth ?? item.doorWidth!;
  const yaw = (p.rotation * Math.PI) / 2;
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  useFrame((_, dt) => {
    if (!hinges.current) return;
    const player = useGame.getState().playerPos;
    const dx = player[0] - HOME_ORIGIN[0] - p.x,
      dz = player[2] - HOME_ORIGIN[2] - p.z;
    const along = cos * dx - sin * dz,
      normal = sin * dx + cos * dz;
    // Latch the side of approach through the crossing so the leaf never flips onto the avatar.
    const near =
      !useHomeDesign.getState().editing &&
      Math.abs(player[1] - y - 0.83) < 1.45 &&
      Math.abs(along) < width / 2 + 0.38 &&
      Math.abs(normal) < (approach.current ? 2.48 : 2.15);
    if (!near) approach.current = 0;
    else if (!approach.current) approach.current = normal < 0 ? -1 : 1;
    for (const hinge of hinges.current.children) {
      const target = (-Math.sign(hinge.position.x) * approach.current * Math.PI) / 2;
      if (hinge.rotation.y !== target)
        hinge.rotation.y =
          Math.abs(hinge.rotation.y - target) < 0.001
            ? target
            : MathUtils.damp(hinge.rotation.y, target, 14, dt);
    }
  });
  if (item.swing) return <Partition itemId={p.itemId} hinges={hinges} />;
  return <HomeDoor itemId={p.itemId} hinges={hinges} />;
}

const Piece = memo(function Piece({
  p,
  level,
  simple,
  highlight,
  selectable,
  occupied = false,
}: {
  p: Placement;
  level: number;
  simple: boolean;
  highlight?: string;
  selectable?: boolean;
  occupied?: boolean;
}) {
  const [w, d, h] = footprint(p);
  const item = homeItem(p.itemId)!;
  const markHeight = p.tableId ? 0.012 : 0.065;
  const powered = useHome((s) => !!item.device && deviceOn(s.powered, p.id, !!item.stand));
  return (
    <group
      name={item.builtin ? item.label : "HomeItem-" + p.id}
      userData={{ tableId: p.tableId, pen: !!item.penInset }}
      position={[p.x, floorArea(level, p.floor).y + (p.height ?? 0), p.z]}
    >
      <group rotation-y={(p.rotation * Math.PI) / 2}>
        {item.builtin ? (
          <HomeFurniture itemId={p.itemId}>
            {(p.itemId === "computer" || p.itemId === "tv") && <HomeScreen display={p.itemId} />}
          </HomeFurniture>
        ) : item.doorWidth || item.swing ? (
          <AutomaticDoor p={p} level={level} />
        ) : (
          <>
            <DecorModel
              itemId={p.itemId}
              lowDetail={simple}
              powered={powered}
              occupied={occupied}
            />
            {!!item.aquarium && !!p.catchIds?.length && (
              <AquariumFish item={item} ids={p.catchIds} />
            )}
            {item.stand && p.vehicleId && <StandExhibit id={p.vehicleId} item={item} />}
            {powered && !item.stand && <PoweredDetails itemId={p.itemId} />}
          </>
        )}
      </group>
      {p.wall && (selectable || highlight) && (
        <group rotation-y={(p.rotation * Math.PI) / 2}>
          <mesh position={[0, h / 2, -item.size![1]! / 2 + 0.006]}>
            <planeGeometry args={[item.size![0]! + 0.16, h + 0.16]} />
            <meshBasicMaterial
              color={highlight ?? "#31beeb"}
              transparent
              opacity={highlight ? 0.16 : 0.1}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          {highlight &&
            [-1, 1].map((sign) => (
              <group key={sign} position={[0, h / 2, -item.size![1]! / 2 + 0.008]}>
                <mesh position-y={sign * (h / 2 + 0.08)}>
                  <planeGeometry args={[item.size![0]! + 0.19, 0.03]} />
                  <meshBasicMaterial color={highlight} toneMapped={false} />
                </mesh>
                <mesh position-x={sign * (item.size![0]! / 2 + 0.08)}>
                  <planeGeometry args={[0.03, h + 0.16]} />
                  <meshBasicMaterial color={highlight} toneMapped={false} />
                </mesh>
              </group>
            ))}
        </group>
      )}
      {!p.wall && selectable && (
        <group
          rotation-x={-Math.PI / 2}
          position={[0, markHeight, 0]}
          scale={[w + 0.45, d + 0.45, 1]}
        >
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
        <group position={[0, markHeight, 0]}>
          <mesh rotation-x={-Math.PI / 2}>
            <planeGeometry args={[w + 0.23, d + 0.23]} />
            <meshBasicMaterial
              color={highlight}
              toneMapped={false}
              transparent
              opacity={item.rug || item.penInset ? 0.09 : 0.45}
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
  const display = useMemo(
    () => (candidate ? moveTableContents(candidate, placements) : placements),
    [candidate, placements],
  );
  const occupied = new Set(
    display.filter((p) => p.id !== candidate?.id && p.tableId).map((p) => p.tableId),
  );
  if (candidate?.tableId) occupied.add(candidate.tableId);
  return (
    <>
      {editing && <EditorCamera level={level} floor={floor} />}
      <HomeAppliances display={display} />
      <group name="HomePlacedItems">
        {display.map(
          (p) =>
            p.id !== candidate?.id &&
            homeItem(p.itemId)?.size && (
              <Piece
                key={placementKey(p)}
                p={p}
                level={level}
                simple={
                  placements.length > 20 &&
                  p.id !== candidate?.tableId &&
                  (!candidate || p.tableId !== candidate.id)
                }
                occupied={occupied.has(p.id)}
                selectable={
                  editing && p.floor === floor && !candidate && state.panel !== "inventory"
                }
              />
            ),
        )}
      </group>
      {candidate && (
        <Piece
          p={candidate}
          occupied={occupied.has(candidate.id)}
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
        if (!item?.size || item.rug) return null;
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
        const passage = item.passageWidth ?? item.doorWidth;
        if (passage) {
          // The moving leaves never obstruct the passage. Only posts and lintel are solid.
          const [w, d, h] = item.size as [number, number, number];
          const post = (w - passage) / 2,
            top = item.passageHeight ?? passageHeight(p.itemId);
          return (
            <group
              key={placementKey(p)}
              position={[p.x, y, p.z]}
              rotation-y={(p.rotation * Math.PI) / 2}
            >
              {[-1, 1].map((side) => (
                <CuboidCollider
                  key={side}
                  args={[post / 2, top / 2, d / 2]}
                  position={[(side * (w - post)) / 2, top / 2, 0]}
                />
              ))}
              {top < h && (
                <CuboidCollider
                  args={[w / 2, (h - top) / 2, d / 2]}
                  position={[0, (h + top) / 2, 0]}
                />
              )}
            </group>
          );
        }
        const [w, d, h] = footprint(p);
        if (item.penInset) {
          // Only the rails are solid. The mat shares the floor with the contents.
          const r = item.penInset / 2;
          return (
            <group key={placementKey(p)} position={[p.x, y + h / 2, p.z]}>
              {[-1, 1].map((sign) => (
                <group key={sign}>
                  <CuboidCollider args={[w / 2, h / 2, r]} position={[0, 0, sign * (d / 2 - r)]} />
                  <CuboidCollider
                    args={[r, h / 2, d / 2 - 2 * r]}
                    position={[sign * (w / 2 - r), 0, 0]}
                  />
                </group>
              ))}
            </group>
          );
        }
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

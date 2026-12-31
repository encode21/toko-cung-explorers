/** @jsxImportSource @/game/jsx */
import { PropertyBeacon, PropertySign } from "@/game/world/PropertySign";
import { useEffect, useMemo, useRef, useState } from "react";
import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { PlaneGeometry } from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { ArchitectureBatch } from "@/game/world/ArchitectureBatch";
import { CoastalBridge } from "@/game/world/CoastalBridge";
import { GANG_BRIDGE_LENGTH } from "@/game/world/bridges";
import { RoadSurface } from "@/game/world/RoadSurface";
import { ROAD_STYLE } from "@/game/world/road-surfaces";
import { TimedLampHeads } from "@/game/time/TimedFixtures";
import { CanopyLight } from "../time/CanopyLight";
import { LampGlow } from "@/game/world/RoadsideProps";
import { GroundShadows } from "@/game/world/GroundShadows";
import { NaturalTrees } from "@/game/world/NaturalTrees";
import type { TreeSpot } from "@/game/world/vegetation";
import type { OutdoorPart } from "@/game/world/OutdoorBatch";
import { arrivalPosition } from "@/state/game-store";
import { useProfile } from "@/identity/profile-store";
import {
  gangText,
  gangName,
  homeDoorLayout,
  housePose,
  GANG_SIDEWALK_EDGE,
  ownPorchWarung,
  usesPrologHomeFacade,
  visibleHouses,
  type GangData,
  type GangHouse,
} from "./model";
import { gangArchitecture, gateParts } from "./architecture";
import { SnowPlay } from "@/game/world/SnowPlay";
import { SNOW_PLAY } from "@/game/world/snowmen";
import { GangResidents } from "./GangResidents";
import { PakKades } from "./PakKades";
import { SeedStall } from "@/game/kebun/SeedStall";
import { STALL } from "@/game/kebun/model";
import { Yard } from "@/game/kebun/Yard";
import { addHomestead } from "@/game/kebun/homestead";
import { MbahSign, PartyDecor } from "./GangFinale";
import { GangPrologNpcs } from "@/game/prolog/pulang/GangPrologNpcs";
import { useGang } from "./store";
import { Halte } from "./Halte";
import { Empang } from "@/game/easyjobs/Empang";
import { gangHasEmpang } from "@/game/easyjobs/model";
import { Flood } from "@/game/weather/Flood";
import { Puddles, type Puddle } from "@/game/weather/Puddles";
import { BuildingEntryRing } from "@/game/home/EntryRing";
import { enterHome } from "@/game/home/store";
import { startBuildingWalk } from "@/game/interactions/building-walk";
import { useProlog } from "@/game/prolog/store";
import { CITY_HALTE_OFFSET, GANG_HALTE_LOCAL } from "./model";
import { naturalGroundMaterial } from "@/game/world/natural-ground";
import { GangBeach, GangGrass, GangSea } from "./GangNature";
import { GANG_WALL, LAND_HALF, LAND_START, LAWN_INSET, PLAY_HALF } from "./beach";
import { GANG_CURB, gangPaving } from "./ground";
import type { Bounds } from "../world/outdoor-layout";
import { Kampung } from "./Kampung";
import { ShopStaff } from "@/game/staff/ShopStaff";
import { RenovationSite } from "@/game/warung/RenovationSite";
import { BurningSite } from "@/game/warung/WarungFire";
import { isBurning } from "@/game/warung/disaster-alert";
import { DeliveryFleet } from "@/game/warung/KulakanDeliveryScene";
import { DeliveryVehicles } from "@/game/delivery/DeliveryVehicles";
import { WarungEntranceDoor } from "@/game/warung/WarungEntranceDoor";
import { useWarung } from "@/game/warung/store";
import {
  WARUNG_AGEN_ANNEX,
  warungBuildingHeight,
  warungDoorFront,
  warungEnvelope,
  WARUNG_SIGN,
} from "@/game/warung/storefront";

function House({
  house,
  data,
  prologHome,
}: {
  house: GangHouse;
  data: GangData;
  prologHome: boolean;
}) {
  const finish = useWarung((s) =>
    house.mine && house.warung && s.data?.warung?.id === house.warung.id
      ? (s.data.warung.style ?? house.warung.style)
      : house.warung?.style,
  );
  const parts = useMemo(() => {
    const architecture = gangArchitecture(house, undefined, prologHome, finish);
    if (house.ownerId || house.mine) addHomestead(architecture, house);
    return architecture;
  }, [house, prologHome, finish]);
  const hasShop = !!house.ownerId && house.warung?.lot === null;
  const level = hasShop ? house.warung!.level : prologHome ? 1 : 0;
  const enclosedTeras = hasShop || prologHome;
  const width = level === 5 ? 14 : 10;
  const height = warungBuildingHeight(level);
  const title = house.warung?.name ?? (house.ownerId || house.mine ? "Rumah" : data.text["empty"]);
  return (
    <>
      <ArchitectureBatch items={parts.masonry} surface="masonry" />
      <ArchitectureBatch items={parts.trim} surface="trim" />
      <ArchitectureBatch items={parts.glazing} surface="glazing" />
      {(house.ownerId || house.mine) && <Yard data={data} house={house} />}
      {house.style.lamp.id !== "none" && (!hasShop || house.warung?.open) && (
        <TimedLampHeads positions={[[0, 2.7, 2.8]]} />
      )}
      {enclosedTeras && (
        <WarungEntranceDoor
          front={warungDoorFront()}
          back={warungEnvelope(width, level).back}
          width={width}
          gangId={data.gang}
          enabled={!house.inactive || house.mine}
        />
      )}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[width / 2, height / 2, level === 5 ? 5.5 : 4.5]}
          position={[0, height / 2, -2]}
        />
        {hasShop && level === 4 && (
          <CuboidCollider
            args={[
              WARUNG_AGEN_ANNEX.width / 2,
              WARUNG_AGEN_ANNEX.height / 2,
              WARUNG_AGEN_ANNEX.depth / 2,
            ]}
            position={[0, WARUNG_AGEN_ANNEX.height / 2, WARUNG_AGEN_ANNEX.z]}
          />
        )}
      </RigidBody>
      {!house.ownerId && !house.mine && !enclosedTeras ? (
        <Text position={[0, 2.73, 7.69]} fontSize={0.29} maxWidth={3.25} color="#fff1cf">
          {`${house.number} · ${title}`}
        </Text>
      ) : (
        <>
          <Text
            position={[0, enclosedTeras ? WARUNG_SIGN.titleY : 3.76, 7.61]}
            fontSize={0.46}
            maxWidth={enclosedTeras ? 7.8 : 9.5}
            color={enclosedTeras ? "#35543e" : "#fff8e6"}
            outlineWidth={enclosedTeras ? 0 : 0.012}
            outlineColor="#17281f"
            textAlign="center"
          >
            {`${house.number} · ${title}`}
          </Text>
          <Text
            position={[0, enclosedTeras ? WARUNG_SIGN.detailY : 3.25, 7.61]}
            fontSize={enclosedTeras ? 0.23 : 0.27}
            maxWidth={enclosedTeras ? 7.8 : 9.5}
            color={enclosedTeras ? "#70543d" : "#ffde89"}
            outlineWidth={enclosedTeras ? 0 : 0.008}
            outlineColor="#17281f"
            textAlign="center"
          >
            {house.warung?.lot != null
              ? `Pindah ke kota · Toko #${house.warung!.lot! + 1} · Dekati tanda kuning`
              : house.inactive
                ? "Toko tidak aktif · Belum bisa dikunjungi"
                : house.warung?.damage?.status === "damaged"
                  ? `RUSAK · Akibat ${house.warung.damage.name} · Renovasi dulu`
                  : house.warung?.renovation
                    ? `${house.warung.damage?.status === "repairing" ? "Perbaikan warung" : `Renovasi jadi ${house.warung.renovation.levelName}`} · Pintu di tanda kuning`
                    : house.warung
                      ? `${house.warung.levelName} · ${house.warung.open ? "Buka" : "Tutup saat ini"} · Pintu di tanda kuning`
                      : house.mine
                        ? "Belum buka warung · Dekati tanda kuning"
                        : house.ownerId
                          ? "Rumah warga · Belum ada warung"
                          : "Rumah kosong · Belum ada penghuni"}
          </Text>
        </>
      )}
      {house.mbahSign && <MbahSign text={house.mbahSign} />}
      {house.party && <PartyDecor />}
      {house.mine && house.warung && house.warung.lot == null && <ShopStaff where="porch" />}
      {isBurning(house.warung?.damage) && house.warung!.lot == null && (
        <BurningSite width={house.warung!.level === 5 ? 14 : 10} front={7.4} height={height} />
      )}
      {house.warung?.renovation && house.warung.lot == null && (
        <RenovationSite
          renovation={house.warung.renovation}
          repair={house.warung.damage?.status === "repairing"}
          width={house.warung.level === 5 ? 14 : 10}
          front={7.4}
          height={height}
        />
      )}
    </>
  );
}
const cityGate = gateParts();
const laneGate = gateParts(6.2);
export function GangGate() {
  const data = useGang((s) => s.data);
  if (!data) return null;
  return (
    <group position={[data.layout.gate.x, 0, data.layout.gate.z]}>
      <mesh position={[0, 0.015, 3.1]} receiveShadow>
        <boxGeometry args={[9.6, 0.08, 8.4]} />
        <meshStandardMaterial color="#414649" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 4.22, 0.061, 3.1]}>
          <boxGeometry args={[0.12, 0.012, 8.4]} />
          <meshBasicMaterial color="#fff3bb" />
        </mesh>
      ))}
      <mesh position={[CITY_HALTE_OFFSET.x + 3.6, 0.07, -13]} receiveShadow>
        <cylinderGeometry args={[5.3, 5.3, 0.14, 48]} />
        <meshStandardMaterial color="#e6dacb" />
      </mesh>
      <ArchitectureBatch items={cityGate} surface="masonry" />
      <Text rotation-y={Math.PI} position={[0, 7, -0.32]} fontSize={0.58} color="#fff1d2">
        {data.text["gate"]}
      </Text>
      <group position={[-6.2, 1.9, -1.8]} rotation-y={Math.PI}>
        <mesh>
          <boxGeometry args={[2.6, 2.4, 0.18]} />
          <meshStandardMaterial color="#3d5b49" />
        </mesh>
        <Text
          position={[0, 0.55, 0.12]}
          fontSize={0.27}
          maxWidth={2.3}
          color="#fff1d2"
          textAlign="center"
        >
          {data.text["directory"]}
        </Text>
        <Text
          position={[0, -0.2, 0.12]}
          fontSize={0.22}
          maxWidth={2.1}
          color="#e0cfb2"
          textAlign="center"
        >
          {data.text["open_now"]}
        </Text>
      </group>
      <Halte
        position={[CITY_HALTE_OFFSET.x, 0, CITY_HALTE_OFFSET.z]}
        yaw={CITY_HALTE_OFFSET.yaw}
        label={data.text["halte"] ?? "HALTE · Gang Kampung"}
      />
      <RigidBody type="fixed" colliders={false}>
        {[-4.9, 4.9].map((x) => (
          <CuboidCollider key={x} args={[0.6, 3.8, 0.6]} position={[x, 3.8, 0]} />
        ))}
      </RigidBody>
    </group>
  );
}
/** Houses without an on-site shop keep their home ring; combined buildings share the shop door. */
function HomeDoorRing({ data, prologHome }: { data: GangData; prologHome: boolean }) {
  if (data.gang !== data.home.gang || ownPorchWarung(data)) return null;
  const door = homeDoorLayout(
    data.home.number,
    data.layout,
    prologHome ? warungDoorFront() : undefined,
  );
  const canEnter = () => {
    const { inside, data: live, board, customize } = useGang.getState();
    return (
      inside === data.gang &&
      live?.home.gang === inside &&
      live.home.number === data.home.number &&
      !board &&
      !customize &&
      !ownPorchWarung(live)
    );
  };
  return (
    <BuildingEntryRing
      position={door.ring}
      label="Masuk rumah"
      canEnter={canEnter}
      onEnter={() => startBuildingWalk(door.target, enterHome, canEnter)}
    />
  );
}
export function GangScene() {
  const data = useGang((s) => s.data);
  const prolog = useProlog((s) => s.data);
  if (!data) return null;
  const prologHome = usesPrologHomeFacade(data, prolog);
  return (
    <>
      <GangStreet data={data} prologHome={prologHome} />
      <DeliveryFleet area="gang" />
      <DeliveryVehicles area="gang" />
      <mesh
        position={[
          data.layout.origin[0],
          0.012,
          data.layout.origin[2] + Math.ceil(data.houses.length / 2) * data.layout.house_spacing - 2,
        ]}
        rotation-x={-Math.PI / 2}
      >
        <planeGeometry args={[14, 22]} />
        <meshStandardMaterial color="#393d3b" />
      </mesh>
      <HomeDoorRing data={data} prologHome={prologHome} />
    </>
  );
}
function GangStreet({ data, prologHome }: { data: GangData; prologHome: boolean }) {
  const profileName = useProfile((s) => s.profile?.displayName.trim());
  const nearbyHouses = () => {
    const [x, , z] = arrivalPosition();
    return visibleHouses(data, x, z).map((h) => h.number);
  };
  const [visible, setVisible] = useState(nearbyHouses);
  const elapsed = useRef(1);
  useFrame((_, dt) => {
    elapsed.current += dt;
    if (elapsed.current < 0.25) return;
    elapsed.current = 0;
    const next = nearbyHouses();
    setVisible((old) => (old.join() === next.join() ? old : next));
  });
  const { end, road: lane, walks } = gangPaving(data);
  const puddles = useMemo((): Puddle[] => {
    const [x, y, z] = data.layout.origin;
    return [
      {
        geometry: new PlaneGeometry(lane.maxX - lane.minX, lane.maxZ - lane.minZ).rotateX(
          -Math.PI / 2,
        ),
        position: [x, y + ROAD_STYLE.asphaltY + 0.003, z + (lane.minZ + lane.maxZ) / 2],
      },
    ];
  }, [data.layout.origin, lane]);
  useEffect(() => () => puddles.forEach((p) => p.geometry.dispose()), [puddles]);
  const lawn = useMemo(() => naturalGroundMaterial(false, true), []);
  useEffect(() => () => lawn.dispose(), [lawn]);
  const surfaces = useMemo(() => {
    const contour = ({ minX, minZ, maxX, maxZ }: Bounds) => [
      { x: minX, z: minZ },
      { x: maxX, z: minZ },
      { x: maxX, z: maxZ },
      { x: minX, z: maxZ },
    ];
    const { minZ: start, maxZ: finish } = lane;
    const road = [contour(lane)],
      walk = walks.map(contour);
    const parts: OutdoorPart[] = [];
    for (let z = start + 1; z < finish; z++)
      for (const x of [-GANG_CURB.center, GANG_CURB.center])
        parts.push({
          p: [x, ROAD_STYLE.curbY, z],
          s: [GANG_CURB.width, ROAD_STYLE.curbHeight, 0.98],
          color: z % 2 ? "#e7e6df" : "#343c36",
        });
    for (let z = start + 2; z < finish; z += 3)
      parts.push({ p: [0, 0.05, z], s: [0.12, 0.012, 1.5], color: "#eceeea" });
    const heads: OutdoorPart[] = [],
      pools: OutdoorPart[] = [];
    const [ox, oy, oz] = data.layout.origin;
    for (const house of data.houses) {
      if (!house.ownerId && !house.mine) continue;
      const shop = house.warung?.lot === null ? house.warung : null;
      if (shop ? !shop.open || shop.damage || shop.renovation : house.style.lamp.id === "none")
        continue;
      const p = housePose(house.number, data.layout);
      pools.push({
        p: [ox + p.x + Math.sin(p.yaw) * 6.5, oy + 0.12, oz + p.z],
        s: [10, 1, 8],
        color: shop ? "#ffc979" : "#ec985d",
      });
    }
    for (let z = 0; z < end; z += 24) {
      const x = z % 48 === 0 ? -5 : 5;
      parts.push(
        { p: [x, 2.05, z], s: [0.1, 4.1, 0.1], color: "#39453e" },
        { p: [x, 0.34, z], s: [0.24, 0.68, 0.24], color: "#364138" },
        { p: [x, 0.69, z], s: [0.26, 0.08, 0.26], color: "#d9af67" },
        { p: [x * 0.89, 4.15, z], s: [1.23, 0.12, 0.12], color: "#39453e" },
        { p: [x * 0.78, 4.15, z], s: [0.69, 0.15, 0.5], color: "#465247" },
      );
      // Woven baskets and short red-and-white pennants on public lamp posts.
      if (z % 72 === 0) {
        parts.push(
          { p: [x * 1.09, 3.93, z], s: [0.96, 0.06, 0.06], color: "#81553c" },
          { p: [x * 1.1, 3.55, z], s: [0.78, 0.7, 0.045], color: "#cb3935" },
          { p: [x * 1.1, 2.86, z], s: [0.78, 0.69, 0.045], color: "#fff8e5" },
        );
      } else {
        parts.push(
          { p: [x, 2.3, z], s: [0.51, 0.26, 0.51], color: "#ac6841" },
          { p: [x, 2.46, z], s: [0.57, 0.08, 0.57], color: "#d6a55b" },
        );
        for (const dx of [-0.21, 0, 0.21]) {
          parts.push(
            { p: [x + dx, dx ? 2.52 : 2.64, z], s: [0.27, 0.26, 0.48], color: "#437649" },
            {
              p: [x + dx, dx ? 2.61 : 2.76, z - 0.18],
              s: [0.14, 0.14, 0.14],
              color: dx ? "#ffd466" : "#e57354",
            },
          );
        }
      }
      heads.push({
        p: [ox + x * 0.78, oy + 4.02, oz + z],
        s: [0.54, 0.12, 0.36],
        color: "#fff0c9",
      });
      pools.push({ p: [ox + x * 0.64, oy + 0.105, oz + z], s: [13, 1, 16], color: "#ebb98b" });
    }
    const worldBounds = (b: Bounds) => ({
      minX: ox + b.minX,
      maxX: ox + b.maxX,
      minZ: oz + b.minZ,
      maxZ: oz + b.maxZ,
    });
    const paving = {
      base: oy,
      layers: [
        { y: oy + ROAD_STYLE.sidewalkY, areas: walks.map(worldBounds) },
        { y: oy + ROAD_STYLE.asphaltY, areas: [worldBounds(lane)] },
      ],
    };
    return { road, walk, parts, heads, pools, paving };
  }, [data.houses, data.layout, end, lane, walks]);
  const trees = useMemo(() => {
    const result: TreeSpot[] = [];
    for (const h of data.houses.filter((h) => visible.includes(h.number))) {
      const p = housePose(h.number, data.layout);
      result.push({
        x: data.layout.origin[0] + Math.sign(p.x) * 7.3,
        z: data.layout.origin[2] + p.z - (h.ownerId || h.mine ? 10.9 : 5.6),
        y: 0,
        scale: h.ownerId || h.mine ? 0.5 : 0.65,
        seed: h.number,
      });
      if (h.style.plants.id !== "none")
        for (const x of [-4.4, 4.4])
          result.push({
            x: data.layout.origin[0] + p.x + Math.sin(p.yaw) * 6.7,
            z: data.layout.origin[2] + p.z - Math.sin(p.yaw) * x,
            y: 0.5,
            scale: 0.17,
            seed: h.number + 1,
          });
    }
    return result;
  }, [data, visible]);
  const garden = useMemo(
    () =>
      trees.map(({ x, y = 0, z }): OutdoorPart => ({
        p: [x, y, z],
        s: [1, 1, 1],
        color: "#ffffff",
      })),
    [trees],
  );
  return (
    <>
      <Puddles puddles={puddles} floods />
      <group position={data.layout.origin}>
        <GangResidents data={data} />
        <PakKades />
        <SnowPlay id="gang" position={SNOW_PLAY.gang} />
        <group position={STALL} rotation-y={-Math.PI / 2}>
          <SeedStall />
        </group>
        {/* Inset so GangBeach's blended rim (not a hard box edge) meets the sand. */}
        <mesh position={[0, -0.1, (end + LAND_START) / 2]} material={lawn} receiveShadow>
          <boxGeometry
            args={[(LAND_HALF - LAWN_INSET) * 2, 0.2, end - LAND_START - LAWN_INSET * 2]}
          />
        </mesh>
        <GangBeach end={end} />
        <Flood origin={data.layout.origin} width={PLAY_HALF * 2} from={LAND_START} to={end} />
        <Kampung gang={data.gang} from={LAND_START} to={end} />
        <group name="Bridge-to-city" position={[0, 0, LAND_START]} rotation-y={Math.PI}>
          <CoastalBridge length={GANG_BRIDGE_LENGTH} />
        </group>
        <group name="Bridge-to-next-gang" position={[0, 0, end]}>
          <CoastalBridge length={GANG_BRIDGE_LENGTH} />
        </group>
        <RoadSurface
          name="ConnectedAsphalt"
          contours={surfaces.road}
          height={ROAD_STYLE.asphaltY}
          color={ROAD_STYLE.asphalt}
          colliders={false}
        />
        <RoadSurface
          name="ConnectedSidewalks"
          contours={surfaces.walk}
          height={ROAD_STYLE.sidewalkY}
          color="#936e5b"
          colliders={false}
        />
        <ArchitectureBatch items={surfaces.parts} surface="trim" />
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider
            args={[LAND_HALF, 0.1, (end - LAND_START) / 2]}
            position={[0, -0.1, (end + LAND_START) / 2]}
          />
          {/* Side walls: the kampung (kali east, house rows west) carries on past the walkable lane. */}
          {[-1, 1].map((side) => (
            <CuboidCollider
              key={side}
              args={[0.3, 6, (end - LAND_START) / 2 + GANG_WALL]}
              position={[side * (PLAY_HALF + 0.3), 3, (end + LAND_START) / 2]}
            />
          ))}
          {[LAND_START - GANG_WALL, end + GANG_WALL].flatMap((z) =>
            [-1, 1].map((side) => (
              <CuboidCollider
                key={`${z}:${side}`}
                args={[(LAND_HALF + GANG_WALL - 5.6) / 2, 6, 0.3]}
                position={[(side * (LAND_HALF + GANG_WALL + 5.6)) / 2, 3, z]}
              />
            )),
          )}
        </RigidBody>
        {data.houses.map((house) => {
          const inView = visible.includes(house.number);
          if (!inView && !house.mine) return null;
          const p = housePose(house.number, data.layout);
          const ownerName = (house.mine && profileName) || house.ownerName?.trim();
          // Both rows put the plaque on the approach side of the paved entrance.
          const signPosition: [number, number, number] = [
            p.x < 0 ? 3.4 : -3.4,
            0,
            Math.abs(p.x) - GANG_SIDEWALK_EDGE - 0.4,
          ];
          return (
            <group key={house.number} position={[p.x, 0, p.z]} rotation-y={p.yaw}>
              {inView && (
                <House
                  house={house}
                  data={data}
                  prologHome={prologHome && house.number === data.home.number}
                />
              )}
              {(house.ownerId || house.mine) && ownerName && (
                <>
                  <PropertySign
                    ownerName={ownerName}
                    kind={house.warung?.lot === null ? "warung" : "rumah"}
                    position={signPosition}
                  />
                  {house.mine && <PropertyBeacon position={signPosition} />}
                </>
              )}
            </group>
          );
        })}
        {gangHasEmpang(data.gang) && <Empang origin={data.layout.origin} />}
        <Halte
          yaw={Math.PI / 2}
          position={GANG_HALTE_LOCAL}
          label={data.text["halte_city"] ?? "HALTE · ke Kota"}
        />
        <group position={[0, 0, -10]}>
          <ArchitectureBatch items={laneGate} surface="masonry" />
          <Text position={[0, 5.6, 0.32]} fontSize={0.42} color="#fff1d2">
            {data.text["leave"]}
          </Text>
        </group>
        <group position={[0, 0, end - 5]} rotation-y={Math.PI}>
          <ArchitectureBatch items={laneGate} surface="masonry" />
          <Text position={[0, 5.6, 0.32]} fontSize={0.36} color="#fff1d2">
            {[
              data.neighbors.previous
                ? gangText(data, "previous_gang", { gang: data.neighbors.previous })
                : "",
              data.neighbors.next ? gangText(data, "next_gang", { gang: data.neighbors.next }) : "",
            ]
              .filter(Boolean)
              .join(" · ") || gangName(data)}
          </Text>
        </group>
      </group>
      <GroundShadows />
      <LampGlow
        heads={surfaces.heads}
        pools={surfaces.pools}
        paving={surfaces.paving}
        recessedHalo
      />
      <GangSea data={data} end={end} />
      <GangGrass data={data} end={end} />
      <CanopyLight trees={garden} />
      <NaturalTrees spots={trees} snow />
      <GangPrologNpcs />
    </>
  );
}

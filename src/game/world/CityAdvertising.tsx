/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useState } from "react";
import { CanvasTexture, SRGBColorSpace, TextureLoader, type Texture } from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { campaignTextureUrl, loadActivePopupBanners, type CityPopupBanner } from "./city-banner";
import {
  CITY_AD_SLOTS,
  CITY_AD_POLE,
  CITY_AD_PANEL_HALF,
  CITY_AD_PANEL_Y,
  CITY_AD_LIFT,
  cityAdImageUrl,
  type CityAdSlot,
} from "./city-advertising";

const FRAME: OutdoorPart[] = [
  {
    p: [-1.02, 1.02 + CITY_AD_LIFT / 2, 0],
    s: [0.12, 2.04 + CITY_AD_LIFT, 0.14],
    color: "#27343b",
  },
  {
    p: [-0.89, 2.26 + CITY_AD_LIFT, 0],
    s: [0.12, 0.6, 0.14],
    rz: -0.45,
    color: "#27343b",
  },
  {
    p: [-0.76, 3.39 + CITY_AD_LIFT, 0],
    s: [0.12, 1.8, 0.14],
    color: "#27343b",
  },
  { p: [0, 4.34 + CITY_AD_LIFT, 0], s: [1.9, 0.1, 0.12], color: "#27343b" },
  { p: [-1.02, 0.13, 0], s: [0.29, 0.26, 0.29], color: "#4e5555" },
  { p: [0, CITY_AD_PANEL_Y, 0], s: [1.78, 2.64, 0.11], color: "#c9cdca" },
];

function housePoster(id: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 960;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f3f0e7";
  ctx.fillRect(0, 0, 640, 960);
  ctx.fillStyle = "#9f3430";
  ctx.fillRect(0, 0, 640, 24);
  ctx.fillStyle = "#263c3b";
  ctx.font = "600 28px sans-serif";
  ctx.fillText("TOKO CUNG EXPLORER", 48, 91);
  ctx.font = "700 83px sans-serif";
  ctx.fillText("RUANG", 44, 265);
  ctx.fillText("IKLAN", 44, 360);
  ctx.font = "29px sans-serif";
  ctx.fillText("Usaha Anda, di pusat kota.", 48, 427);
  ctx.fillStyle = "#9f3430";
  ctx.fillRect(48, 468, 84, 7);
  // A restrained city silhouette belongs to the empty ad space, not a third-party campaign.
  [110, 162, 130, 194, 148].forEach((h, i) => {
    const x = 48 + i * 110;
    ctx.fillStyle = i % 2 ? "#73857a" : "#c0c7b4";
    ctx.fillRect(x, 756 - h, 91, h);
    ctx.fillStyle = "#e9e9dd";
    for (let y = 774 - h; y < 735; y += 30) {
      ctx.fillRect(x + 15, y, 19, 15);
      ctx.fillRect(x + 55, y, 19, 15);
    }
  });
  ctx.fillStyle = "#263c3b";
  ctx.fillRect(0, 800, 640, 160);
  ctx.fillStyle = "#f3f0e7";
  ctx.font = "600 29px sans-serif";
  ctx.fillText("PUSAT KOTA", 48, 866);
  ctx.font = "23px sans-serif";
  ctx.fillText(id.toUpperCase(), 48, 913);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// A campaign can fill several boards at once. Share the load and the GPU texture.
const posters = new Map<string, { users: number; ready: Promise<Texture> }>();
function acquirePoster(src: string) {
  let entry = posters.get(src);
  if (!entry) {
    const ready = new TextureLoader().loadAsync(src).then((texture) => {
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      return texture;
    });
    entry = { users: 0, ready };
    posters.set(src, entry);
  }
  entry.users++;
  return {
    ready: entry.ready,
    release() {
      if (--entry.users) return;
      posters.delete(src);
      void entry.ready.then(
        (texture) => texture.dispose(),
        () => {},
      );
    },
  };
}

export function CityAdBoard({ slot, campaign }: { slot: CityAdSlot; campaign?: CityPopupBanner }) {
  const [loaded, setLoaded] = useState<{
    request: string;
    url: string;
    texture: Texture;
  } | null>(null);
  const url = campaign ? campaignTextureUrl(campaign.imageUrl) : null;
  const fallback = cityAdImageUrl(slot.imageUrl);
  const request = url ?? fallback;
  useEffect(() => {
    setLoaded(null);
    if (!request) return;
    let disposed = false;
    let poster = acquirePoster(request);
    const load = (src: string) => {
      void poster.ready.then(
        (texture) => {
          if (!disposed) setLoaded({ request, url: src, texture });
        },
        () => {
          if (!disposed && fallback && src !== fallback) {
            poster.release();
            poster = acquirePoster(fallback);
            load(fallback);
          }
        },
      );
    };
    load(request);
    return () => {
      disposed = true;
      poster.release();
    };
  }, [request, fallback]);
  const active = loaded?.request === request ? loaded : null;
  const image = useMemo(() => active?.texture ?? housePoster(slot.id), [active, slot.id]);
  useEffect(() => {
    if (active) return;
    return () => image.dispose();
  }, [active, image]);
  // Show every part of the supplied artwork without cropping or changing its proportions.
  const source = image.image as { width: number; height: number };
  const aspect = source.width > 0 && source.height > 0 ? source.width / source.height : 2 / 3;
  const width = Math.min(1.68, 2.52 * aspect);
  const height = width / aspect;
  return (
    <group
      name={`city-ad-${slot.id}`}
      position={slot.position}
      rotation-y={slot.yaw}
      userData={{
        label: slot.label,
        imageLoaded: !!active,
        adSlot: slot.id,
        campaignId: campaign?.id ?? null,
      }}
    >
      <OutdoorBatch items={FRAME} />
      {[0, Math.PI].map((yaw) => (
        <mesh key={yaw} position={[0, CITY_AD_PANEL_Y, yaw ? -0.078 : 0.078]} rotation-y={yaw}>
          <planeGeometry args={[width, height]} />
          {active?.url === url ? (
            <meshBasicMaterial map={image} toneMapped={false} />
          ) : (
            <meshStandardMaterial map={image} roughness={0.87} metalness={0} />
          )}
        </mesh>
      ))}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[CITY_AD_POLE.half, CITY_AD_POLE.height / 2, CITY_AD_POLE.half]}
          position={[CITY_AD_POLE.x, CITY_AD_POLE.height / 2, 0]}
        />
        <CuboidCollider args={[...CITY_AD_PANEL_HALF]} position={[0, CITY_AD_PANEL_Y, 0]} />
      </RigidBody>
    </group>
  );
}

export function CityAdvertising() {
  const [campaigns, setCampaigns] = useState<CityPopupBanner[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    loadActivePopupBanners(controller.signal)
      .then((next) => {
        setCampaigns(next);
      })
      .catch(() => {
        /* Keep the local poster when the public campaign feed is unavailable. */
      });
    return () => controller.abort();
  }, []);
  return (
    <group name="CityAdvertising">
      {CITY_AD_SLOTS.map((slot, index) => (
        <CityAdBoard
          key={slot.id}
          slot={slot}
          {...(campaigns.length ? { campaign: campaigns[index % campaigns.length]! } : {})}
        />
      ))}
    </group>
  );
}

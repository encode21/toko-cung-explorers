/** @jsxImportSource @/game/jsx */
import { characterNight } from "../avatar/trial-lighting";
import { touringLight } from "../touring/atmosphere";
import { UnderwaterView } from "../swimming/UnderwaterView";
import { inMall } from "@/game/mall/layout";
import { BOWLING, hallAt } from "@/game/entertainment/layout";
import { isHomeRoom } from "@/game/home/model";
import { useGame } from "@/state/game-store";
import { useMountainLocation } from "@/game/engine/location";
import { VehicleLightPool } from "@/game/traffic/VehicleLights";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  type PointLight,
  AmbientLight,
  DirectionalLight,
  HemisphereLight,
  Fog,
  Color,
} from "three";
import { LOW_QUALITY, MOBILE_TABLET, shadowMapSize } from "@/game/engine/quality";
import { selectBudgetLow, selectBudgetTier, useRenderBudget } from "@/game/engine/AdaptiveQuality";
import { advanceSceneTime, useSceneTime } from "./scene-time";
import { sceneLighting as light, updateSceneLighting, shadowFocus } from "./lighting";
import { nearestPool } from "./local-light";
import { reducedMotion } from "../vehicles/visual";
import {
  drying,
  lateNight,
  lightning,
  wetness,
  quietHours,
  stormLight,
  windTime,
  sunVeil,
  moonlight,
  morning,
} from "./atmosphere";
import { currentWeather } from "@/game/weather/store";

import { configureTextBuilder } from "troika-three-text";

// Drei suspends the scene while preparing sign text. Its worker needs an absolute URL.
if (typeof window !== "undefined" && window.location?.origin)
  configureTextBuilder({ unicodeFontsURL: window.location.origin + "/assets/fonts/noto" });

const dayFill = new Color("#b1d3f7");
const nightFillColor = new Color("#829fda");
const groundDay = new Color("#ae8e6f");
const groundNight = new Color("#555570");

const storeFill = new Color("#fff0dc");
const coastSunset = new Color("#ff9d62");
const sky = new Color();
const fillTint = new Color();
const bounceColor = new Color();
export function SceneEnvironment({
  outdoor = true,
  area,
  view,
  stableLighting = false,
}: {
  outdoor?: boolean;
  area?: string;
  view?: { fogNear: number; fogFar: number };
  stableLighting?: boolean;
}) {
  const inMountain = useMountainLocation();
  const bounce = useRef<PointLight>(null);
  const nightFill = useRef<DirectionalLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const shadowAge = useRef(0);
  const hemisphere = useRef<HemisphereLight>(null);
  const ambient = useRef<AmbientLight>(null);
  const low = useRenderBudget(selectBudgetLow);
  const tier = useRenderBudget(selectBudgetTier);
  const adaptation = useRef(0);
  const lastExterior = useRef<boolean | undefined>(undefined);
  const mapSize = low ? 512 : shadowMapSize(tier);
  // Keep sun castShadow in sync with the same adaptive gate as Canvas `shadows`.
  useEffect(() => {
    const light = sun.current;
    if (!light) return;
    light.castShadow = !low || stableLighting;
    light.shadow.mapSize.set(mapSize, mapSize);
    light.shadow.radius = 2;
    // On adaptive tablets LOW can reuse the shader without redrawing the shadow map.
    light.shadow.intensity = low ? 0 : 1;
    light.shadow.needsUpdate = !low || !light.shadow.map;
  }, [low, mapSize, stableLighting]);
  // Negative priority updates the single clock and shared lighting before fixture/sky callbacks.
  useFrame(({ scene, gl }, delta) => {
    advanceSceneTime(performance.now());
    const { playerPos: player, inside } = useGame.getState();
    const exterior = outdoor && !inside;
    const rain = exterior ? currentWeather().rain : 0;
    const minutes = useSceneTime.getState().minutes;
    updateSceneLighting(minutes, rain);
    const highlandMist = touringLight(exterior && area === "kota", ...player, rain);
    if ((area === "mandalika" || area === "seribu") && minutes > 900) {
      const dusk = Math.max(0, 1 - Math.abs(light.direction.y - 0.1) * 4) * light.sunVisibility;
      light.horizon.lerp(coastSunset, 0.31 * dusk);
      light.cloud.lerp(coastSunset, 0.21 * dusk);
    }
    const reduced = reducedMotion();
    const dt = Math.min(0.15, delta);
    const sunStrength = exterior ? light.sunVisibility * Math.max(0, light.direction.y) : 0;
    wetness.value = drying(wetness.value, rain, delta, sunStrength);
    quietHours.value = lateNight(minutes);
    stormLight.value = lightning(Date.now(), rain, reduced);
    moonlight.value = light.moonVisibility;
    if (!reduced) windTime.value += dt;
    sunVeil.value = sunStrength;
    if (lastExterior.current !== undefined && lastExterior.current !== exterior)
      adaptation.current = exterior ? 0.09 : -0.12;
    lastExterior.current = exterior;
    adaptation.current = reduced ? 0 : adaptation.current * Math.exp(-dt * 3.4);
    if (!sun.current || !hemisphere.current || !ambient.current) return;
    const target = sun.current.target.position;
    if (inside) target.set(0, 0, 0);
    else target.set(player[0], player[1] - 0.83, player[2]);
    // Keep the sun shader and map allocated, but never redraw shadows for a zero-intensity sun.
    shadowAge.current += delta;
    const reuseShadow =
      MOBILE_TABLET && !useRenderBudget.getState().sharp && shadowAge.current < 1 / 15;
    sun.current.shadow.autoUpdate = !low && light.intensity > 0 && !reuseShadow;
    if (sun.current.shadow.autoUpdate) {
      shadowAge.current = 0;
      shadowFocus(target, light.direction, mapSize);
    }
    sun.current.target.updateMatrixWorld();
    sun.current.position.copy(light.direction).multiplyScalar(65).add(sun.current.target.position);
    sun.current.color.copy(light.sun);
    const night = light.street;
    const breeze = windTime.value;
    const shade = 0.5 + 0.5 * Math.sin(player[0] * 0.017 + player[2] * 0.012 + breeze * 0.17);
    const cloudShade = 1 - 0.105 * sunStrength * shade * shade;
    sun.current.intensity = light.intensity * (low ? 1.02 : 1.15) * cloudShade;
    // Keep skylight cool on shaded faces and bounce warmer light up from the ground.
    hemisphere.current.color.copy(light.horizon).lerp(dayFill, 0.48).lerp(nightFillColor, night);
    hemisphere.current.color.lerp(dayFill, 0.76 * morning.value);
    hemisphere.current.groundColor.copy(groundDay).lerp(groundNight, night);
    hemisphere.current.intensity =
      (light.hemisphere + 0.19 * morning.value) * (low ? 1.22 : 1) +
      night * 0.23 +
      rain * 0.23 +
      stormLight.value * 0.36;
    ambient.current.color.copy(hemisphere.current.color);
    ambient.current.intensity = light.ambient + night * 0.15;
    if (!exterior) {
      hemisphere.current.intensity = Math.max(hemisphere.current.intensity, 1.05);
      ambient.current.color.lerp(storeFill, 0.6);
      ambient.current.intensity = Math.max(ambient.current.intensity, 0.48);
    }
    // The store's ceiling lights stay warm through rain and after sunset.
    const mall = inMall(...player);
    const bowling = hallAt(...player) === BOWLING;
    characterNight(scene).value = exterior && !mall && !bowling ? night : 0;
    if (inside || mall || bowling) {
      hemisphere.current.color.lerp(storeFill, 0.75);
      hemisphere.current.intensity = Math.max(hemisphere.current.intensity, 1.55);
      ambient.current.color.copy(storeFill);
      ambient.current.intensity = Math.max(light.ambient, mall ? 1.6 : bowling ? 1.05 : 0.68);
    }
    if (exterior && area === "gang") hemisphere.current.groundColor.lerp(storeFill, night * 0.045);
    if (area === "warung" || area === "rumah") {
      ambient.current.color.lerp(storeFill, 0.48);
      ambient.current.intensity = Math.max(0.58, ambient.current.intensity);
    }
    // One unshadowed local bounce on capable devices. Phones reuse the existing fill.
    const pool = exterior && night > 0.01 ? nearestPool(...player) : undefined;
    let amount = 0;
    if (pool) {
      const dx = player[0] - pool.p[0],
        dz = player[2] - pool.p[2];
      amount =
        night *
        Math.max(
          0,
          1 - (dx * dx + dz * dz) / Math.min(64, Math.max(9, pool.s[0] * pool.s[2] * 0.4)),
        );
      bounceColor.set(pool.color).lerp(storeFill, 0.34);
    }
    if (nightFill.current) {
      nightFill.current.intensity = night * 0.75;
      fillTint.set("#9ebff6");
      if (!bounce.current && pool) fillTint.lerp(bounceColor, amount * 0.16);
      nightFill.current.color.lerp(fillTint, 1 - Math.exp(-8 * dt));
    }
    if (bounce.current) {
      if (pool) {
        bounce.current.position.set(pool.p[0], pool.p[1] + 3.45, pool.p[2]);
        bounce.current.color.copy(bounceColor);
      }
      bounce.current.intensity = amount * 6;
    }
    sky.copy(light.horizon);
    const mist =
      exterior && (area === "gunung" || area === "gang")
        ? (area === "gunung" ? 0.24 : 0.12) * Math.max(night, 1 - sunStrength) * (1 - rain)
        : highlandMist;
    sky.addScalar(stormLight.value * 0.065);
    // The Rumah paints its own dark surround; don't repaint it with the sky.
    const home = isHomeRoom(player[0], player[2]);
    if (!home) {
      if (scene.fog instanceof Fog) {
        scene.fog.color.copy(sky);
        if (view) {
          // Pull distant silhouettes into the haze without changing the camera or culling.
          scene.fog.near = view.fogNear * (exterior ? 0.5 - 0.32 * rain - mist : 1);
          scene.fog.far = view.fogFar * (1 - 0.44 * rain - mist);
          scene.fog.near += view.fogNear * 0.28 * morning.value;
          scene.fog.far += view.fogFar * 0.075 * morning.value;
        }
      }
      if (scene.background instanceof Color) scene.background.copy(sky);
      // A necessary buffer resize clears to transparent before the next frame. Keep the
      // canvas backing in sync with the sky so it cannot expose the white page underneath.
      gl.domElement.style.backgroundColor = sky.getStyle();
    }
    scene.environmentIntensity = stableLighting && low ? 0 : exterior ? 0.42 - night * 0.3 : 0.54;
    gl.toneMappingExposure = 1 + adaptation.current - 0.045 * morning.value;
  }, -2);
  return (
    <group name="SceneTimeLighting">
      {outdoor && view && <UnderwaterView />}
      {outdoor && !inMountain && <VehicleLightPool />}
      <directionalLight
        ref={nightFill}
        name="NightVisibilityFill"
        position={[18, 35, 22]}
        color="#9ebff6"
        intensity={0}
        castShadow={false}
      />
      {outdoor && !low && !LOW_QUALITY && (
        <pointLight ref={bounce} distance={8} intensity={0} castShadow={false} />
      )}
      <hemisphereLight ref={hemisphere} groundColor="#ae8e6f" />
      <ambientLight ref={ambient} />
      <directionalLight
        ref={sun}
        name="WorldSun"
        castShadow={!low || stableLighting}
        shadow-mapSize-width={mapSize}
        shadow-mapSize-height={mapSize}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-near={1}
        shadow-camera-far={130}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
        shadow-radius={2}
      />
    </group>
  );
}

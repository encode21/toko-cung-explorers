import { fibers } from "./salon/silk.ts";
import { starterDetail } from "./starter-detail.ts";
import * as T from "three";
import { HAIR_GRADIENTS } from "../../identity/avatar.ts";
import type { RenderTier } from "../engine/quality.ts";
import type { GraphicsQuality } from "../../state/game-settings.ts";

// Phones run at 30 fps even when the GPU has headroom. Only upgrade nearby hair,
// leaving the global mobile budget (resolution, lights, environment) untouched.
export function hairTier(
  graphics: GraphicsQuality,
  budget: { tier: RenderTier; fps: number; sharp: boolean },
  capped: boolean,
  capable: boolean,
  distanceSq: number,
  pixels?: number,
  last?: RenderTier,
): RenderTier {
  if (distanceSq > 14 ** 2 || graphics === "LOW") return "LOW";
  let level = graphics === "AUTO" ? budget.tier : graphics;
  if (graphics === "AUTO" && capped) {
    if (!budget.sharp || budget.fps < 27) return "LOW";
    level = capable && budget.fps >= 29 ? "HIGH" : "MEDIUM";
  }
  // Use the actual projection in the world. Crossing a boundary has a
  // twelve percent dead band so a breathing/zooming camera can settle.
  if (pixels !== undefined && level !== "LOW") {
    if (pixels < (last === "LOW" ? 78 : 70)) return "LOW";
    if (pixels < (last && last !== "HIGH" ? 201 : 180)) return "MEDIUM";
  }
  return level === "HIGH" && distanceSq > 8 ** 2 ? "MEDIUM" : level;
}

// All tints reuse the salon's mipmapped fiber image. An ombré swatch has a
// stable texture view for the palette cache, sharing the same Source and GPU data.
const ombreMaps = new Map<string, T.DataTexture>();
function fiberView(shade: string) {
  const atlas = fibers();
  if (!HAIR_GRADIENTS[shade]) return atlas;
  let view = ombreMaps.get(shade);
  if (!view) {
    view = atlas.clone();
    ombreMaps.set(shade, view);
  }
  return view;
}

const starterPalette = new WeakMap<T.MeshStandardMaterial, ReturnType<typeof fitFiber>>();
function fitFiber(material: T.MeshStandardMaterial) {
  const skin = { value: new T.Color() };
  const tip = { value: new T.Color() };
  const mode = { value: new T.Vector2() };
  material.customProgramCacheKey = () => "starter-fiber";
  material.onBeforeCompile = (shader) => {
    shader.uniforms["skinTone"] = skin;
    shader.uniforms["strandTip"] = tip;
    shader.uniforms["strandMode"] = mode;
    // Density is local to the combed surface, including under-brim pieces.
    // Use the same linear skin tint and soft fill as the head at its edge.
    shader.fragmentShader =
      "uniform vec3 skinTone; uniform vec3 strandTip; uniform vec2 strandMode;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        vec4 grain = texture2D(map, vec2(vMapUv.x, .012 + strandMode.x + .476*vMapUv.y));
        float coverage = 1.;
        float fold = .8;
        float sheen = 1.;
        #ifdef USE_COLOR
          coverage = vColor.r;
          fold = vColor.g;
          sheen = vColor.b;
        #endif
        float boundary = 4.*coverage*(1.-coverage);
        coverage = clamp(coverage + boundary*(.48*(grain.a-.5)+.16*(grain.r-.5)), 0., 1.);
        vec3 ink = mix(diffuse, strandTip, smoothstep(.405, .964, vMapUv.y));
        float fibers = (1.+.49*(grain.r-.5))*(.68+.4*fold);
        float tone = (.91 + .09*smoothstep(.01,.49,vMapUv.y))*fibers;
        diffuseColor.rgb = mix(skinTone, ink*mix(1.,tone,strandMode.y), coverage);
        `,
        )
        .replace("#include <color_fragment>", "")
        .replace(
          "#include <emissivemap_fragment>",
          "totalEmissiveRadiance = mix(.28,.105,coverage)*diffuseColor.rgb*strandMode.y;",
        )
        .replace(
          "vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;",
          `
        vec3 sun = normalize(vec3(.26,.72,.64));
        #if NUM_DIR_LIGHTS > 0
          sun = directionalLights[0].direction;
        #endif
        float exposed = .29 + .71*max(0.,dot(sun, normal));
        float lobe = max(0.,dot(normal, normalize(sun+normalize(vViewPosition))));
        lobe *= lobe;
        float luster = coverage*sheen*strandMode.y*exposed*(.84*grain.g+.47*lobe*lobe);
        vec3 glint = vec3(1.,.91,.84)*(.024+.212*sqrt(diffuseColor.rgb))*luster;
        vec3 outgoingLight = totalDiffuse + mix(1.,.16,coverage)*totalSpecular
          + totalEmissiveRadiance + glint;
        `,
        );
  };
  material.needsUpdate = true;
  material.roughness = 0.77;
  return { skin, tip, mode };
}

export function applyHairColor(
  material: T.MeshStandardMaterial,
  shade: string,
  silhouette: boolean,
  complexion: string,
  style?: string,
) {
  let palette = starterPalette.get(material);
  if (!palette) {
    palette = fitFiber(material);
    starterPalette.set(material, palette);
  }
  const root = silhouette ? "#131b24" : shade;
  // The inside of a loose bob or long panel is visible past the neck.
  // Draw the reverse side in the existing opaque pass, without a second shell.
  const open = style === "bob" || style === "hime" || style === "waves";
  const side = open || material.name === "HairWisps" ? T.DoubleSide : T.FrontSide;
  if (material.side !== side) {
    material.side = side;
    material.needsUpdate = true;
  }
  material.map = fiberView(root);
  material.color.set(root);
  palette.skin.value.set(silhouette ? root : complexion);
  palette.tip.value.set(silhouette ? root : (HAIR_GRADIENTS[shade]?.tip ?? root));
  palette.mode.value.set(style === "curls" ? 0.5 : 0, silhouette ? 0 : 1);
}

// Motion is evaluated in Head space. Positive yaw pulls rear locks toward
// +X, while a fringe in front of the face trails toward -X. The authored
// per-vertex weights set the displacement, including tied and tucked roots.
type Response = { turn: number; drag: number; start: number; end: number; rate: number };
const fitted = new Map<string, Response>();
function response(cuts: string, turn: number, drag: number, end = 0, start = end * 0.48) {
  const rate = T.MathUtils.clamp(27.8 - 20 * end, 11, 24);
  for (const id of cuts.split(" ")) fitted.set(id, { turn, drag, start, end, rate });
}

// Fixed silhouettes, lightweight crowns, and swept fringes.
response(
  "buzz hijab salon-ivy salon-smart salon-bowl salon-baby salon-peak salon-silver salon-flat salon-recede",
  0,
  0,
);
response("short cap sidepart spiky", -0.28, 0.16);
response("pixie curtains curls", -0.46, 0.23);
response("salon-neat salon-part salon-crop", -0.39, 0.23);
response("salon-hedgehog salon-visor salon-scarlet salon-sun salon-crest salon-bat", -0.26, 0.17);
response("salon-hawk salon-quiff salon-cobalt", 0.44, 0.31);
response("salon-midnight-shag", 0.58, 0.38);
response("salon-chestnut-curtains", 0.46, 0.31);
response("salon-silver-crop", 0.19, 0.12);
response("salon-copper-wolf-cut", 0.78, 0.55);
response("salon-teal-top-knot", 0.38, 0.24);
response("salon-champagne-quiff", 0.27, 0.21);
response("salon-bara-pendek", 0.32, 0.24);
response("salon-surya", 0.53, 0.41);
response("salon-aether-short", 0.53, 0.31, 0.24, 0.06);
response("salon-lensa", 0.85, 0.62, 0.43, 0.12);
response("salon-awan", 0.92, 0.68, 0.48, 0.11);
response("salon-senja", 0.8, 0.56, 0.41, 0.12);
response("salon-illuga", 0.61, 0.38, 0.27, 0.08);
response("salon-center", -0.78, 0.13);
response("salon-afro", 0.49, 0.28);
response("salon-puff salon-snow salon-swirl salon-cherry salon-perm", 0.58, 0.36);
response("salon-comet salon-elite salon-breeze salon-layer salon-asym", -0.64, 0.41);
response("salon-wet salon-coral salon-chic salon-dandy salon-chestnut", -0.71, 0.32);
response("salon-curtain-bowl salon-ivory salon-gold salon-gloomy", -0.56, 0.38);

// A bun is anchored, even where a strand or a fringe is still free.
response("buns topknot salon-peach salon-cocoa salon-bow salon-plum", 0.28, 0.22);
response("salon-citrus salon-ocean salon-dumpling", -0.47, 0.31);
response("salon-antenna salon-brush salon-cornrows salon-samurai", 0.43, 0.38);
response("bob salon-ink salon-curtain salon-veil salon-maple salon-fairy salon-bubble", 0.72, 0.54);
response("salon-clip", 0.81, 0.66);

// Last two values are distances below the Head pivot. A longer loose end
// follows the rest of the lock more slowly. A brim may remove it entirely.
response("ponytail twintails", 0.92, 0.92, 0.5);
response("sidetail", -0.79, 0.81, 0.39);
response("braids", -0.71, 0.63, 0.54);
response("waves hime", 0.88, 0.68, 0.55);
response("salon-sprout salon-spiral", 0.82, 0.7, 0.34);
response("salon-onyx", 0.74, 0.59, 0.34);
response("salon-honey salon-mint", 0.73, 0.65, 0.49, 0.235);
response("salon-plait", 0.76, 0.71, 0.55, 0.278);
response("salon-blush", 0.89, 0.85, 0.39);
response("salon-aqua", 0.93, 0.84, 0.44, 0.132);
response("salon-punk", 0.96, 0.88, 0.56, 0.171);
response("salon-lilac", 0.84, 0.67, 0.37);
response("salon-violet", 0.7, 0.53, 0.4);
response("salon-rose", 0.86, 0.72, 0.432);
response("salon-ruby", 0.89, 0.76, 0.54);
response("salon-vanilla", 0.91, 0.72, 0.63);
response("salon-berry", 1.03, 1, 0.51, 0.31);
response("salon-sport salon-waterfall salon-vixen", 1.03, 0.95, 0.57);
response("salon-kitsch salon-iris", 1, 0.93, 0.65);
response("salon-forest", 0.95, 0.77, 0.73, 0.275);
response("salon-oasis", 0.91, 0.82, 0.8, 0.31);

export const hasFittedMotion = (style: string) => fitted.has(style);

const paired = new Set(
  "twintails braids salon-honey salon-plait salon-mint salon-spiral salon-oasis salon-aqua salon-kitsch salon-blush".split(
    " ",
  ),
);
export function movesWithHead(style: string) {
  return fitted.get(style)?.turn === 0;
}

// Split the existing relative sway into two complementary weights once.
// Both masks are zero at the roots. Do not add a target to a short brim.
export function splitHairTip(geometry: T.BufferGeometry, style: string, scaleY = 1, offsetY = 0) {
  const profile = fitted.get(style);
  const targets = geometry.morphAttributes.position;
  if (!profile?.end || targets?.length !== 2) return;
  const sway = targets[0]!;
  const position = geometry.getAttribute("position");
  // The beaded braid and each ornament share a strand coordinate. Sample
  // their centerline so a turning head cannot shear a gold bead. The eight
  // links drop 0.062 each on average from the anchor at Y = 0.13.
  const fiber = style === "salon-onyx" ? geometry.getAttribute("uv") : undefined;
  let tip: T.BufferAttribute | undefined;
  for (let i = 0; i < position.count; i++) {
    const drop = fiber ? 0.496 * fiber.getY(i) - 0.13 : -(position.getY(i) * scaleY + offsetY);
    const x = sway.getX(i);
    if (drop <= profile.start || !x) continue;
    if (!tip) {
      tip = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
      tip.name = "tip";
    }
    const delay = T.MathUtils.smoothstep(drop, profile.start, profile.end);
    sway.setX(i, x * (1 - delay));
    tip.setX(i, sway.normalized ? x - sway.getX(i) : x * delay);
  }
  if (tip) {
    targets.push(tip);
    if (paired.has(style)) {
      // Add a differential on the right free ends only. The two opposing
      // chains share the trunk, preserving the original sway at equal lag.
      const right = tip.clone();
      right.name = "rightLag";
      for (let i = 0; i < position.count; i++) if (position.getX(i) <= 0) right.setX(i, 0);
      targets.push(right);
    }
  }
}

// GLB locks use quantized coordinates. Keep their shared source immutable,
// creating a fitted geometry only once per original lock or wisp.
const starterTips = new WeakMap<T.BufferGeometry, T.BufferGeometry>();
function fitStarter(mesh: T.Mesh | undefined, style: string) {
  if (!mesh || mesh.morphTargetInfluences?.length !== 2) return;
  const source = mesh.geometry;
  let fittedGeometry = starterTips.get(source);
  if (!fittedGeometry) {
    fittedGeometry = source.clone();
    splitHairTip(fittedGeometry, style, mesh.scale.y, mesh.position.y);
    const targets = fittedGeometry.morphAttributes.position!;
    if (targets.length === 2) fittedGeometry = source;
    else {
      // GLTFLoader stores target names on the mesh rather than the attributes.
      targets[0]!.name = "sway";
      targets[1]!.name = "trail";
    }
    starterTips.set(source, fittedGeometry);
  }
  if (fittedGeometry === source) return;
  mesh.geometry = fittedGeometry;
  mesh.updateMorphTargets();
}

export function createHairMotion(head: T.Object3D, shaderWeights?: number[]) {
  const previous = new T.Quaternion(),
    position = new T.Vector3(),
    lastPosition = new T.Vector3();
  let locks: T.Mesh | undefined, wisps: T.Mesh | undefined;
  let starter: T.BufferGeometry | undefined;
  let cloth: T.Mesh | undefined;
  let profile: Response | undefined;
  let lastRun = 0,
    tip = 0,
    rightLag = 0,
    lift = 0,
    swing = 0,
    velocity = 0,
    trail = 0,
    active = false;
  function reset() {
    (shaderWeights ?? locks?.morphTargetInfluences)?.fill(0);
    if (wisps) {
      wisps.morphTargetInfluences?.fill(0);
      wisps.visible = false;
    }
    active = false;
  }
  return {
    clear() {
      if (starter && cloth) cloth.geometry = starter;
      else if (starter && locks) locks.geometry = starter;
      locks = wisps = cloth = starter = undefined;
      active = false;
    },
    select(style: string, hat: boolean) {
      if (starter && cloth) cloth.geometry = starter;
      else if (starter && locks) locks.geometry = starter;
      profile = fitted.get(style);
      const name = (hat ? "HairHat_" : "HairLocks_") + style;
      locks = head.getObjectByName(name) as T.Mesh | undefined;
      wisps = head.getObjectByName(name + "_Wisps") as T.Mesh | undefined;
      if (profile?.end && !style.startsWith("salon-")) {
        fitStarter(locks, style);
        fitStarter(wisps, style);
      }
      cloth = style === "hijab" ? (head.getObjectByName("HairCrown_hijab") as T.Mesh) : undefined;
      starter = style.startsWith("salon-") ? undefined : (cloth ?? locks)?.geometry;
      reset();
    },
    update(dt: number, speed: number, tier: RenderTier) {
      if (starter && cloth) cloth.geometry = starterDetail(starter, tier);
      else if (starter && locks) locks.geometry = starterDetail(starter, tier, locks.name);
      const weights = shaderWeights ?? locks?.morphTargetInfluences;
      if (!weights?.length || !profile?.turn || dt <= 0 || dt > 0.12 || tier === "LOW") {
        if (active) reset();
        if (wisps) wisps.visible = tier === "HIGH";
        return;
      }
      dt = Math.min(dt, 0.083);
      const run = T.MathUtils.clamp(speed / 7.4, 0, 1);
      // Head is a direct child of Body. Ignore camera and turntable rotation.
      head.getWorldPosition(position);
      if (!active || lastPosition.distanceToSquared(position) > 1.5 ** 2) {
        weights.fill(0);
        wisps?.morphTargetInfluences?.fill(0);
        lastPosition.copy(position);
        previous.copy(head.quaternion);
        lastRun = run;
        swing = velocity = trail = tip = rightLag = lift = 0;
        active = true;
      }
      const vertical = (position.y - lastPosition.y) / Math.max(0.001, dt);
      lastPosition.copy(position);
      const jump = Math.abs(vertical) > 12 ? 0 : T.MathUtils.clamp(-vertical * 0.113, -0.34, 0.64);
      lift = T.MathUtils.damp(lift, Math.abs(vertical) < 0.25 ? 0 : jump, 11, dt);
      const turn = previous.invert().multiply(head.quaternion);
      const yaw = T.MathUtils.clamp((2 * turn.y * Math.sign(turn.w)) / Math.max(dt, 0.001), -6, 6);
      previous.copy(head.quaternion);
      const acceleration = T.MathUtils.clamp((run - lastRun) / dt, -6, 6);
      lastRun = run;
      // Analytic damped spring. No ambient oscillation at rest.
      const target = Math.abs(yaw) < 0.09 ? 0 : yaw * 0.143 * profile.turn;
      if (
        !target &&
        !run &&
        !acceleration &&
        !swing &&
        !velocity &&
        !trail &&
        !tip &&
        !rightLag &&
        !lift
      ) {
        if (wisps) wisps.visible = tier === "HIGH";
        return;
      }
      const offset = swing - target;
      const decay = Math.exp(-8 * dt);
      const sin = Math.sin(12 * dt),
        cos = Math.cos(12 * dt);
      swing = target + decay * (offset * cos + ((velocity + 8 * offset) * sin) / 12);
      velocity = decay * (velocity * cos - ((8 * velocity + 208 * offset) * sin) / 12);
      trail = T.MathUtils.damp(
        trail,
        profile.drag * (run * 0.52 + acceleration * 0.048 + lift),
        10,
        dt,
      );
      if (!target && Math.abs(swing) + Math.abs(velocity) < 0.0001) swing = velocity = 0;
      if (!run && Math.abs(trail) + Math.abs(lift) < 0.0001) trail = lift = 0;
      if (weights.length > 2) {
        tip = tier === "HIGH" ? T.MathUtils.damp(tip, swing, profile.rate, dt) : swing;
        if (!swing && Math.abs(tip) < 0.0001) tip = 0;
        weights[2] = T.MathUtils.clamp(tip, -1, 1);
        if (weights.length > 3) {
          rightLag =
            tier === "HIGH" ? T.MathUtils.damp(rightLag, swing, profile.rate * 0.79, dt) : tip;
          if (!swing && Math.abs(rightLag) < 0.0001) rightLag = 0;
          weights[3] = T.MathUtils.clamp(rightLag, -1, 1) - weights[2];
        }
      }
      weights[0] = T.MathUtils.clamp(swing, -1, 1);
      weights[1] = T.MathUtils.clamp(trail, -0.38, 1);
      if (wisps) {
        wisps.visible = tier === "HIGH";
        if (wisps.visible) {
          const fine = wisps.morphTargetInfluences!;
          fine[0] = weights[0];
          fine[1] = weights[1];
          if (fine.length > 2) fine[2] = weights[2] ?? weights[0];
          if (fine.length > 3) fine[3] = weights[3] ?? 0;
        }
      }
    },
  };
}

import { fitSalonAccessories } from "./salon/accessories.ts";
import { salonHair } from "./salon/index.ts";
import * as T from "three";
import { createHairMotion } from "./hair-motion.ts";
import { isMaleCut } from "../../identity/garment-variants.ts";
import type { AvatarConfig } from "../../identity/avatar.ts";
import type { ExplorerAppearance } from "../../identity/explorer.ts";
import { CROWN_HATS } from "../../identity/wardrobe.ts";

/** Appearance belongs to the visual rig; the player's physics/network root stays unchanged. */
export function createExplorerLook(scene: T.Object3D) {
  const body = scene.getObjectByName("Body")!;
  const head = scene.getObjectByName("Head")!;
  const adultHead = head.scale.x;
  let salon: ReturnType<typeof salonHair> | undefined;
  const motion = createHairMotion(head);
  const petals = head.getObjectByName("ForestDriftingPetals");
  const petalRest = petals?.position.clone();
  let flowering = false,
    bloomTime = 0;
  const clips = head.getObjectByName("Socket_hairDecoration");
  const hip = scene.getObjectByName("LeftLeg")!;
  const skirt = scene.getObjectByName("Wardrobe_bottom_oasis-skirt_Body");
  const hem = skirt?.children.flatMap((mesh) => {
    if (!(mesh instanceof T.Mesh)) return [];
    const index = mesh.morphTargetDictionary?.["strideLift"];
    const weights = mesh.morphTargetInfluences;
    return index !== undefined && weights ? [{ weights, index }] : [];
  });
  const streamers = scene.getObjectByName("ForestStreamers") as T.Mesh | undefined;
  const seatFold = streamers?.morphTargetDictionary?.["seatFold"];
  const leftKnee = scene.getObjectByName("LeftKnee")!;
  const rightKnee = scene.getObjectByName("RightKnee")!;
  const rightHip = scene.getObjectByName("RightLeg")!;
  const frame = new T.Group();
  frame.name = "VisualAge";
  body.parent!.add(frame);
  frame.add(body);
  const point = new T.Vector3();
  return {
    apply(
      config: ExplorerAppearance,
      identity?: Pick<AvatarConfig, "hair" | "expression">,
      silhouette = false,
    ) {
      const requested = identity?.hair ?? "short";
      const hair =
        requested === "cap" || (isMaleCut(requested) && config.gender !== "male")
          ? "short"
          : requested;
      const expression = identity?.expression ?? "smile";
      const portrait =
        expression === "face-gloomy" || expression === "face-oasis" || expression === "face-forest";
      const mouth =
        expression === "face-forest"
          ? "smile"
          : portrait
            ? "calm"
            : expression === "wink"
              ? "smile"
              : expression;
      // Covering hats swap the full locks for the set that fits under a brim.
      const hat =
        CROWN_HATS.includes(config.headwear) &&
        config.headwear !== "mini-crown" &&
        !(config.headwear === "oasis-veil" && hair === "salon-oasis");
      if (hair.startsWith("salon-")) salon ??= salonHair(head);
      salon?.apply(hair, hat, config.colors.hair, silhouette, config.colors.skin);
      frame.scale.setScalar(config.age === "child" ? 0.75 : 0.88);
      frame.position.set(0, 0, 0);
      head.scale.setScalar(config.age === "child" ? 1.16 : adultHead);
      scene.traverse((object) => {
        const data = object.userData;
        if (data["hairStyle"]) object.visible = data["hairStyle"] === hair;
        if (data["hairCrown"]) object.visible = !hat;
        if (data["hairUnderHat"]) object.visible = hat;
        if (data["mouthExpression"]) object.visible = data["mouthExpression"] === mouth;
        if (data["collectionFace"]) object.visible = data["collectionFace"] === expression;
        if (object.name === "Brow_1" || object.name === "Brow_-1") object.visible = !portrait;
        if (object.name === "Head_V3_Cheeks") object.visible = config.eyewear !== "gloomy-blush";
        const closed = expression === "calm" || (expression === "wink" && data["eyeSide"] === -1);
        if (data["eyeSide"]) object.visible = !closed && !portrait;
        if (data["closedEyeSide"])
          object.visible =
            expression === "calm" || (expression === "wink" && data["closedEyeSide"] === -1);
        if (
          object instanceof T.Mesh &&
          object.morphTargetDictionary &&
          // The mixer owns eyelids. Applying a hat or dye must not reopen them.
          object.morphTargetDictionary["halfBlink"] === undefined &&
          object.morphTargetInfluences
        ) {
          for (const [name, index] of Object.entries(object.morphTargetDictionary))
            object.morphTargetInfluences[index] =
              name === config.build || (name === "female" && config.gender === "female") ? 1 : 0;
        }
      });
      motion.select(hair, hat);
      flowering = !silhouette && config.headwear === "forest-crown";
      if (petals && petalRest) {
        petals.position.copy(petalRest);
        petals.visible = flowering;
      }
      // Angle the barrette along the temple and seat it on the outer fringe.
      if (clips) {
        const fringe = !hat && hair !== "buzz" && hair !== "hijab";
        clips.rotation.y = fringe ? -0.54 : 0;
        if (fringe) clips.position.set(0.1, 0.01, hair === "spiky" ? 0.205 : 0.22);
        else clips.position.set(0, 0, 0);
      }
      fitSalonAccessories(head, hair, config);
    },
    dispose() {
      motion.clear();
      salon?.dispose();
      salon = undefined;
    },
    updateHair(dt: number, speed: number, tier: Parameters<typeof motion.update>[2]) {
      salon?.setTier(tier);
      motion.update(dt, speed, tier);
      // Drift the loose petals only. The band follows Head without lag.
      if (flowering && petals && petalRest) {
        petals.visible = tier !== "LOW";
        petals.position.copy(petalRest);
        if (petals.visible && dt > 0 && dt <= 0.12) {
          bloomTime += dt;
          petals.position.y += 0.017 * Math.sin(bloomTime * 2.9);
          petals.position.x += 0.039 * Math.sin(bloomTime * 1.72);
        }
      }
    },
    pose(animation: string) {
      if (streamers?.parent?.visible && streamers.morphTargetInfluences && seatFold !== undefined) {
        // Read the blended pelvis offset, including transitions into and out of a seat.
        streamers.morphTargetInfluences[seatFold] = T.MathUtils.smoothstep(
          -body.position.y,
          0.16,
          0.595,
        );
      }
      if (skirt?.visible && hem) {
        // Lift with the trailing heel. Forward hip flexion cancels knee
        // flexion when seated and keeps the panels on the lap.
        const kick = Math.max(
          hip.rotation.x * 0.5 + leftKnee.rotation.x,
          rightHip.rotation.x * 0.5 + rightKnee.rotation.x,
        );
        const raised = T.MathUtils.clamp((kick - 0.35) / 1.25, 0, 1);
        for (const panel of hem) panel.weights[panel.index] = raised;
      }
      frame.position.set(0, 0, 0);
      if (/^(Sit|Ride|Piggyback|Swim)/.test(animation) && frame.scale.y !== 1) {
        scene.updateMatrixWorld(true);
        frame.worldToLocal(hip.getWorldPosition(point));
        frame.position.y = (1 - frame.scale.y) * point.y;
        // A smaller driver sits forward on the cushion so the unchanged grips stay reachable.
        if (/^Ride(Drive|Bike)$/.test(animation)) frame.position.z = (1 - frame.scale.y) * 0.55;
      }
    },
  };
}

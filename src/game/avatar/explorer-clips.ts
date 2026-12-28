import { createRideClips } from "./ride-clips.ts";
import { createFlightClips } from "./flight-clips.ts";
import { createPiggybackClip } from "./piggyback-clip.ts";
import { createSwimClips } from "./swim-clips.ts";
import { createRunClip } from "./run-clips.ts";
import { createSocialClips } from "./social-clips.ts";
import { createDanceClips } from "../club/dance-clips.ts";
import * as T from "three";
import { EXPLORER_SCALE } from "./explorer-rig.ts";
import { createEmoteClips } from "./emote-clips.ts";
import { isChatEmoteAnimation } from "../social/chat-emotes.ts";
import { createJumpClips, isJumpAnimation } from "./jump-clips.ts";

/** Explicit rigid-pivot adaptation of existing gameplay poses; original Idle/Walk stay untouched. */
export function explorerClips(original: T.AnimationClip[], poses: T.AnimationClip[]) {
  // Keep the fitted V3 clips and insert the new bite alongside its baked sip.
  if (original.some((clip) => clip.name === "CarryRun")) {
    // Full-body assets include an older baked swim. Use the same strokes as the legacy rig.
    const strokes = createSwimClips("chibi");
    const fitted = original.map(
      (clip) => strokes.find((stroke) => stroke.name === clip.name) ?? clip,
    );
    if (fitted.some((clip) => clip.name === "Eat")) return fitted;
    const eat = createSocialClips(true).find((clip) => clip.name === "Eat")!;
    return fitted.flatMap((clip) => {
      if (clip.name !== "Drink") return [clip];
      const stance = clip.tracks.filter((track) => track.name === "Body.position");
      return [clip, new T.AnimationClip("Eat", eat.duration, [...eat.tracks, ...stance])];
    });
  }
  const mapping: Record<string, string> = {
    Chest: "Body",
    Head: "Head",
    LeftUpperArm: "LeftArm",
    RightUpperArm: "RightArm",
    LeftLowerArm: "LeftElbow",
    RightLowerArm: "RightElbow",
    LeftUpperLeg: "LeftLeg",
    RightUpperLeg: "RightLeg",
    LeftLowerLeg: "LeftKnee",
    RightLowerLeg: "RightKnee",
  };
  const adapted = poses
    .filter(
      (c) =>
        !["Idle", "Walk", "Run", "Wave", "Drink"].includes(c.name) &&
        !isJumpAnimation(c.name) &&
        !isChatEmoteAnimation(c.name) &&
        !c.name.startsWith("Dance_"),
    )
    .map((clip) => {
      const tracks: T.KeyframeTrack[] = [];
      for (const track of clip.tracks) {
        const [node, property] = track.name.split(".");
        if (property === "quaternion" && mapping[node!]) {
          const copy = track.clone();
          copy.name = `${mapping[node!]}.quaternion`;
          tracks.push(copy);
        } else if (track.name === "Hips.position") {
          const copy = track.clone();
          copy.name = "Body.position";
          for (let i = 0; i < copy.values.length; i += 3) {
            copy.values[i] = 0;
            copy.values[i + 1] = (copy.values[i + 1]! - 0.72) / EXPLORER_SCALE;
            copy.values[i + 2] = 0;
          }
          tracks.push(copy);
        }
      }
      return new T.AnimationClip(clip.name, clip.duration, tracks);
    });
  const seated = adapted.find((clip) => clip.name === "Sit");
  if (seated) adapted.push(createPiggybackClip(seated, true), ...createRideClips(seated, true));
  const locomotion = [...original, createRunClip(true)];
  const carry = adapted.find((c) => c.name === "CarryBox");
  if (carry)
    for (const name of ["Idle", "Walk", "Run"]) {
      const clip = locomotion.find((c) => c.name === name)!;
      const arms = carry.tracks.filter((t) => /Arm|Elbow/.test(t.name));
      adapted.push(
        new T.AnimationClip(`Carry${name}`, clip.duration, [
          ...clip.tracks.filter((t) => !/Arm|Elbow/.test(t.name)),
          ...arms,
        ]),
      );
    }
  return [
    ...locomotion,
    ...adapted,
    ...createSocialClips(true),
    ...createEmoteClips(true),
    ...createJumpClips(true),
    ...createSwimClips("explorer"),
    ...createFlightClips(true),
    ...createDanceClips(true),
  ];
}

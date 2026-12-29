import { Matrix4, Quaternion, Vector3 } from "three";
import type { Template } from "./skinned-assets";

// In the adult and teen GLBs both sides land within 0.059 of a cycle.
// Move the leading leg one key earlier and the trailing leg one key later.
// The midpoint of each pair still coincides with the original weight shift.
const staggered = new WeakMap<Template, { asset: Template; phase: number }>();

export function dragonGallop(asset: Template) {
  const cached = staggered.get(asset);
  if (cached) return cached;

  const run = asset.animations.find((clip) => clip.name === "Run")!;
  const clip = run.clone();
  // The last sample repeats the first. All tracks share the same baked times.
  const count = run.tracks[0]!.times.length - 1;
  const tracks = new Map(run.tracks.map((track) => [track.name, track.values]));
  const output = new Map(clip.tracks.map((track) => [track.name, track.values]));
  const position = new Vector3(),
    rotation = new Quaternion(),
    scale = new Vector3();
  function frame(name: string, i: number) {
    const bone = asset.scene.getObjectByName(name)!;
    const p = tracks.get(name + ".position");
    if (p) position.fromArray(p, i * 3);
    else position.copy(bone.position);
    rotation.fromArray(tracks.get(name + ".quaternion")!, i * 4);
    return new Matrix4().compose(position, rotation, bone.scale);
  }

  for (const end of ["Fore", "Hind"]) {
    const parent = end === "Fore" ? "Spine" : "Hip";
    const frames = Array.from({ length: count }, (_, i) =>
      frame("Lift", i).multiply(frame(parent, i)),
    );
    for (const side of ["L", "R"]) {
      const arm = end + "Arm" + side;
      const lower = clip.tracks.filter(
        ({ name }) =>
          name.startsWith(end + "Shin" + side + ".") || name.startsWith(end + "Paw" + side + "."),
      );
      for (let i = 0; i <= count; i++) {
        const j = (i + (side === "L" ? 1 : -1) + count) % count;
        // Express the retimed limb in the current chest/hip frame. Simply
        // shifting local keys would drag the planted foot with the torso.
        const local = frames[i % count]!.clone()
          .invert()
          .multiply(frames[j]!)
          .multiply(frame(arm, j));
        local.decompose(position, rotation, scale);
        position.toArray(output.get(arm + ".position")!, i * 3);
        rotation.toArray(output.get(arm + ".quaternion")!, i * 4);
        for (const track of lower) {
          const size = track.getValueSize();
          track.values.set(tracks.get(track.name)!.subarray(j * size, (j + 1) * size), i * size);
        }
      }
    }
  }
  const result = {
    asset: { ...asset, animations: asset.animations.map((a) => (a === run ? clip : a)) },
    phase: 1 / count,
  };
  staggered.set(asset, result);
  return result;
}

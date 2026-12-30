import * as T from "three";

// Bake lids in the same X/Y projection as the face. The pupil does not follow
// the lid. Only the portion crossing its edge folds out of view. A half key
// keeps the open part round and the moving rim seated on the curved cheek.
export function eyelidShapes(head, onFace) {
  head.getObjectByName("Eyelids").traverse((mesh) => {
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    const p = g.attributes.position;
    const rims = g.userData.rims;
    delete g.userData.rims;
    const iris = mesh.name.startsWith("Iris_") || mesh.name.startsWith("Head_V3_Eye_whites_");
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [0.5, 1].map((close) => {
      const delta = new T.Float32BufferAttribute(new Float32Array(3 * p.count), 3);
      delta.name = close === 1 ? "blink" : "halfBlink";
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const u = (Math.abs(x) - 0.137) / 0.081;
        const arc = Math.sqrt(Math.max(0, 1 - u * u));
        const seam = 0.023 - 0.018 * arc + 0.004 * u;
        const top = seam + 0.039 * arc;
        const bottom = seam - 0.023 * arc;
        // Keep the upper lash a legible arc even at full closure. The other
        // layers meet behind it, avoiding bright slivers at extreme angles.
        const lash = rims?.has(i);
        let newY = T.MathUtils.clamp(y, bottom, top);
        if (!iris) newY = T.MathUtils.lerp(y, seam, close);
        if (close === 1) newY = seam;
        if (lash) newY += rims.get(i) * close;
        const lift = z - onFace(x, y, 0)[2];
        const newZ = onFace(x, newY, close === 1 && !lash ? 0 : lift)[2];
        delta.setXYZ(i, 0, newY - y, newZ - z);
      }
      return delta;
    });
    mesh.updateMorphTargets();
  });
}

export function blinkTracks(root, duration) {
  const times = [0, 1.68, 1.715, 1.75, 1.79, 1.835, 1.88, duration];
  // Gently retract along the viewing axis at closure. Neither the width
  // nor the height of the eye group changes.
  const z = [1, 1, 0.999, 0.991, 0.991, 0.999, 1, 1];
  const tracks = [
    new T.VectorKeyframeTrack(
      "Eyelids.scale",
      times,
      z.flatMap((d) => [1, 1, d]),
    ),
  ];
  root.getObjectByName("Eyelids").traverse((mesh) => {
    if (mesh.morphTargetDictionary?.blink === undefined) return;
    tracks.push(
      new T.NumberKeyframeTrack(
        mesh.name + ".morphTargetInfluences",
        times,
        [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0],
      ),
    );
  });
  return tracks;
}

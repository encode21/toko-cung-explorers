import {
  MathUtils,
  MeshStandardMaterial,
  Quaternion,
  SkinnedMesh,
  Vector3,
  type Object3D,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { Mob } from "./store";
import { noise } from "./dungeon-shaders";
import { guardianRise, palmDelay, palmWidth } from "./dungeon-motion";

const { damp, smoothstep, clamp } = MathUtils;
const { sin, cos, atan2, acos, hypot, PI } = Math;

// Evaluate the fissures in bind space. They bend with the skin even during the overhead strike.
function hide(
  material: MeshStandardMaterial,
  mesh: SkinnedMesh,
  kind: number,
  heat: { value: number },
  dissolve: { value: number },
) {
  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox!;
  material.onBeforeCompile = (shader) => {
    shader.uniforms["heat"] = heat;
    shader.uniforms["dissolve"] = dissolve;
    shader.uniforms["species"] = { value: kind };
    shader.uniforms["rest"] = { value: [min.y, 1 / (max.y - min.y)] };
    shader.vertexShader =
      "varying vec3 hidePos; uniform vec2 rest;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nhidePos = (position - vec3(0.,rest.x,0.))*rest.y;",
      );
    shader.fragmentShader =
      noise +
      "varying vec3 hidePos; uniform float heat, species, dissolve;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        /* glsl */ `
      #include <map_fragment>
      vec3 q = hidePos;
      if (dissolve > 0.) {
        float edge = noise((q.xy+q.z*.52)*15.) - dissolve;
        if (edge<0.) discard;
        totalEmissiveRadiance += (1.-smoothstep(.0,.15,edge))*vec3(2.,1.6,.94);
      }
      float mask = smoothstep(.138,.203,abs(q.x)) * smoothstep(.29,.43,q.y) * (1.-smoothstep(.78,.89,q.y));
      if (species == 1. || species == 3.) {
        // Project weathered skin in the rest pose so the grain follows the changing silhouette.
        vec2 uv = (q.xy + vec2(.52,-.34)*q.z)*39.;
        float mottling = noise(uv);
        float grain = noise(uv*4.6);
        float folds = abs(noise(uv*vec2(.65,1.95)+mottling*.86+grain*.12)-.5);
        float crease = 1.-smoothstep(.005,.09,folds);
        diffuseColor.rgb *= .44 + .72*mottling + .56*grain - .32*crease;
        diffuseColor.rgb += vec3(.075,.071,.036)*smoothstep(.63,.87,grain)*mottling;
        mask = 0.;
      } else if (species == 2. || species == 4.) {
        // Leave the eye sockets dark. Magma wells up through the mantle and fists.
        mask = 1. - .71 * smoothstep(.69,.78,q.y) * (1.-smoothstep(.085,.17,abs(q.x))) * smoothstep(.09,.19,q.z);
      } else {
        diffuseColor.rgb = vec3(.012,.009,.017) + diffuseColor.rgb*2.6;
      }
      if (mask>.001) {
          vec2 p;
          float lava = 0.;
          if (species == 2. || species == 4.) {
            p = (q.xy + vec2(.56,-.41)*q.z)*8.73;
            vec2 uv = (q.xy - vec2(.61,.44)*q.z)*16.;
            float rock = noise(uv);
            float grit = noise(uv*4.4);
            float ash = noise(uv*14.7);
            float warp = .45*(rock-.5) + .104*(grit-.5) + .036*(ash-.5);
            p += vec2(warp,.37*(noise(uv+42.)-.5)-warp*.59);
            p += .31*(noise(q.zy*19.)-.5)*vec2(.82,1.);
            lava = smoothstep(.12,.82,noise(uv*.32)+.28*(grit-.5));
            diffuseColor.rgb *= (.42 + rock*.96 + grit*.74 + .79*(ash-.5));
          } else {
            p = vec2(q.x+q.z*.72,q.y+q.z*.37)*21.;
            p += sin(p.yx*3.2)*.062 + sin(p.yx*7.1)*.028;
          }
          vec2 cell = floor(p), f = fract(p);
          vec2 best = vec2(8.);
          for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) {
            vec2 o = vec2(float(i),float(j));
            vec3 k = fract((cell+o).xyx * vec3(.1031,.11369,.13787));
            k += dot(k,k.yzx+19.19);
            vec2 delta = o+.14+.72*fract((k.xx+k.yz)*k.zy)-f;
            float a = dot(delta,delta);
            best = vec2(min(best.x,a),min(best.y,max(best.x,a)));
          }
          float edge = sqrt(best.y)-sqrt(best.x);
          if (species == 2. || species == 4.) {
            float width = mix(.007,.058,lava) * (.72+.21*heat);
            float aa = clamp(fwidth(edge)*.36,.009,.057);
            float vein = 1.-smoothstep(width-aa,width+aa,edge);
            float rim = 1.-smoothstep(width,width+.196,edge);
            vec3 fire = mix(vec3(1.,.039,.001),vec3(1.95,.486,.018),lava);
            totalEmissiveRadiance += mask*heat*(.21+.74*lava)*(rim*rim*vec3(.81,.051,.001) + vein*fire);
          } else {
            float vein = 1.-smoothstep(.012,.095,edge);
            float glow = 1.-smoothstep(.0,.31,edge);
            totalEmissiveRadiance += mask*heat*(glow*vec3(.84,.05,.001) + vein*vec3(1.6,.47,.02));
          }
      }
      if (species == 3.) {
        diffuseColor.rgb = diffuseColor.g * vec3(.25,.81,1.75);
        totalEmissiveRadiance += vec3(.005,.032,.086)*heat;
      }
      if (species == 4.) totalEmissiveRadiance = totalEmissiveRadiance.r * vec3(.65,.13,1.4);
      `,
      );
  };
}

// Solve the knee from the desired ankle position, then counter-rotate the planted foot.
function legChain(thigh: Object3D, shin: Object3D, foot: Object3D) {
  const a = shin.position,
    b = foot.position;
  const upper = hypot(a.y, a.z),
    lower = hypot(b.y, b.z);
  const hipRest = atan2(a.z, -a.y),
    kneeRest = atan2(b.z, -b.y);
  return (reach: number, lift: number, drop: number, side: number) => {
    const z = a.z + b.z + reach,
      y = -a.y - b.y - lift - drop;
    const r = clamp(hypot(y, z), Math.abs(upper - lower) + 0.001, upper + lower - 0.001);
    const hip = atan2(z, y) + acos((upper * upper + r * r - lower * lower) / (2 * upper * r));
    const knee = acos((r * r - upper * upper - lower * lower) / (2 * upper * lower));
    thigh.rotation.set(hipRest - hip, 0, side);
    shin.rotation.x = knee + kneeRest - hipRest;
    foot.rotation.x = -thigh.rotation.x - shin.rotation.x + lift * 0.78;
  };
}

export function guardianRig(source: Object3D, species: number, still = false) {
  const type = species >= 3 ? species - 2 : species;
  const model = clone(source);
  const joint = (name: string) => model.getObjectByName(name)!;
  const hips = joint("Hips"),
    chest = joint("Chest"),
    head = joint("Head"),
    jaw = joint("Jaw");
  const restY = hips.position.y;
  const halo = model.getObjectByName("Halo");
  const sides = ["L", "R"].map((s, i) => ({
    sign: i ? -1 : 1,
    leg: legChain(joint("Thigh" + s), joint("Shin" + s), joint("Foot" + s)),
    shoulder: joint("Shoulder" + s),
    arm: joint("Arm" + s),
    elbow: joint("Forearm" + s),
    hand: joint("Hand" + s),
  }));
  const skins: SkinnedMesh[] = [];
  // Two-bone reach in the guardian's local coordinates. Keep each palm planted while
  // the shoulder rises and the elbow swings out, without stretching the arm.
  const base = new Vector3(),
    reach = new Vector3(),
    bend = new Vector3(),
    bone = new Vector3();
  const parent = new Quaternion(),
    upper = new Quaternion(),
    lower = new Quaternion(),
    palm = new Quaternion(),
    inverse = new Quaternion();
  function brace({ sign, shoulder, arm, elbow, hand }: (typeof sides)[number], t: number) {
    const u = t - palmDelay(sign);
    const lift = smoothstep(u, 0.06, 0.21);
    const plant = smoothstep(u, 0.21, 0.35);
    const weight = 1 - smoothstep(t, 0.7, 0.94);
    base
      .copy(arm.position)
      .applyQuaternion(shoulder.quaternion)
      .add(shoulder.position)
      .applyQuaternion(chest.quaternion)
      .add(chest.position)
      .applyQuaternion(hips.quaternion)
      .add(hips.position)
      .add(model.position);
    const width = palmWidth(species);
    reach.set(sign * width, -0.68 + lift * 1.04 - plant * 0.19, 0.64 + 0.35 * plant).sub(base);
    const a = elbow.position.length(),
      b = hand.position.length();
    const d = clamp(reach.length(), Math.abs(a - b) + 0.001, a + b - 0.001);
    const along = (d * d + a * a - b * b) / (2 * d);
    reach.normalize();
    bend.set(sign, 0.05, -0.64);
    bend
      .addScaledVector(reach, -bend.dot(reach))
      .setLength(Math.sqrt(Math.max(0, a * a - along * along)))
      .addScaledVector(reach, along);
    upper.setFromUnitVectors(bone.copy(elbow.position).normalize(), bend.normalize());
    lower.setFromUnitVectors(
      bone.copy(hand.position).normalize(),
      reach.multiplyScalar(d).addScaledVector(bend, -a).normalize(),
    );
    palm.setFromAxisAngle(bone.set(1, 0, 0), -2.84 + 1.74 * plant);
    parent.copy(hips.quaternion).multiply(chest.quaternion).multiply(shoulder.quaternion);
    hand.quaternion.slerp(palm.premultiply(inverse.copy(lower).invert()), weight);
    elbow.quaternion.slerp(lower.premultiply(inverse.copy(upper).invert()), weight);
    arm.quaternion.slerp(upper.premultiply(parent.invert()), weight);
  }
  const materials: MeshStandardMaterial[] = [];
  const heat = { value: 1 };
  const dissolve = { value: 0 };
  const ascended = species >= 3;
  model.traverse((mesh) => {
    if (!(mesh instanceof SkinnedMesh)) return;
    mesh.frustumCulled = false;
    skins.push(mesh);
    const mat: MeshStandardMaterial = mesh.material;
    if (mat.name === "Stone" && !ascended) return;
    mesh.material = mat.clone();
    materials.push(mesh.material);
    mesh.material.emissive.setRGB(1, 0.49, 0.22);
    if (ascended) {
      mesh.material.emissive.set(species === 3 ? "#82efff" : "#c873ff");
      if (mat.name === "Regalia" || (species === 3 && mat.name === "Stone")) {
        mesh.material.roughness = 0.35;
        mesh.material.metalness = 0.36;
      }
      if (mat.name === "Embers" && species === 4) {
        mesh.material.vertexColors = false;
        mesh.material.color.copy(mesh.material.emissive);
      }
    }
    mesh.material.emissiveIntensity = 0;
    if (mat.name === "Hide" || mat.name === "Basalt" || mat.name === "Jade")
      hide(mesh.material, mesh, species, heat, dissolve);
    else if (mat.name === "Embers" || mat.name === "Gems")
      mesh.material.onBeforeCompile = (shader: { fragmentShader: string }) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          "#include <color_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 2.8;",
        );
      };
  });
  let phase = 0,
    pace = 0,
    speed = 0,
    breathe = 0,
    crouch = 0,
    wind = 0,
    hit = 0,
    recoil = 0,
    spin = 0;
  let last: Mob | undefined,
    elapsed = 0,
    lateral = 0,
    forward = 0;
  let kickAge = 1,
    kickYaw = 0,
    kickStrength = 0;
  return {
    model,
    pose(p: Mob, dt: number, scale: number, glow = 1) {
      dt = Math.min(0.065, dt);
      // Advance the action clocks between 15 Hz snapshots, including the end of the windup.
      if (last !== p) {
        if (!last) breathe = p.z * 0.47 + p.x;
        if (!still && last && p.hp < last.hp && p.recoilYaw !== undefined && p.hp > 0) {
          kickAge = 0;
          kickYaw = p.recoilYaw;
          kickStrength = ((p.boss ? 0.21 : 0.34) * (last.hp - p.hp >= 30 ? 1.42 : 1)) / scale;
        }
        last = p;
        elapsed = 0;
      }
      // Displace the visual root away from the attacker, then settle onto the planted feet.
      kickAge = Math.min(1, kickAge + dt / 0.3);
      const kick =
        Math.sin((Math.min(1, kickAge / 0.28) * PI) / 2) * (1 - smoothstep(kickAge, 0.28, 1));
      const yaw = kickYaw - (PI - p.yaw);
      const flight = Math.min(1, kickAge / 0.65);
      model.position
        .set(sin(yaw) * kick, flight * (1 - flight) * 1.28, cos(yaw) * kick)
        .multiplyScalar(kickStrength);
      const swingTime = Math.max(0, p.swing - elapsed);
      const windTime = Math.max(0, p.wind - elapsed);
      const rise = guardianRise(p, elapsed);
      const emerging = rise < 1 && !still;
      elapsed = Math.min(elapsed + dt, 1 / 15);
      speed = damp(speed, Math.min(6, p.speed / scale), 14, dt);
      pace = damp(pace, Math.min(1, speed / 3), 12, dt);
      const norm = Math.max(0.1, p.speed);
      forward = damp(forward, (sin(p.yaw) * p.vx - cos(p.yaw) * p.vz) / norm, 13, dt);
      lateral = damp(lateral, (cos(p.yaw) * p.vx + sin(p.yaw) * p.vz) / norm, 13, dt);
      phase += (speed * dt * PI) / (type === 1 ? 0.86 : type === 2 ? 1.27 : 1.05);
      breathe += dt * (type === 1 ? 2.2 : 2.7);
      const air = sin(breathe);
      const sweep = p.pose === "spin";
      const casting = p.pose === "throw" || p.pose === "shoot";
      const claw = p.pose === "claw";
      const fissure = p.pose === "fissure";
      const pounding = type === 2 && (fissure || p.pose === "slam");
      const lead = p.turn % 2 ? 1 : -1;
      const charge = p.wind > 0 ? 1 - windTime / p.windMax : 0;
      const release = casting
        ? smoothstep(charge, 0.42, 0.62) * (1 - smoothstep(charge, 0.7, 1))
        : p.wind > 0
          ? smoothstep(charge, 0.74, pounding ? 0.935 : 1)
          : smoothstep(swingTime, 0, 0.42);
      wind = damp(
        wind,
        smoothstep(charge, 0, casting ? 0.36 : 0.62) *
          (1 - release) *
          (casting ? 1 - smoothstep(charge, 0.5, 0.66) : 1),
        18,
        dt,
      );
      hit = damp(hit, release, 28, dt);
      crouch = emerging
        ? 1 - smoothstep(rise, 0.66, 0.97)
        : damp(crouch, Number(p.down > 0 || p.hp <= 0), 9, dt);
      halo?.scale.setScalar(0.001 + 0.999 * smoothstep(rise, 0.58, 0.91));
      if (emerging) {
        const depth = type === 2 ? 2.86 : species === 1 ? 2.27 : species === 3 ? 2.09 : 2.24;
        model.position.y =
          -depth -
          1.15 * (1 - smoothstep(rise, 0, 0.2)) +
          depth * (0.69 * smoothstep(rise, 0.45, 0.75) + 0.31 * smoothstep(rise, 0.73, 0.97));
      } else if (still && p.rise) model.position.y = -4.4 * (1 - smoothstep(rise, 0.15, 0.9));
      dissolve.value = p.hp > 0 || still ? 0 : Math.min(1, dissolve.value + dt * 3.3);
      const flash = Math.max(0, (p.flash - elapsed) / 0.16);
      recoil = damp(recoil, flash, 28, dt);
      for (const mat of materials) mat.emissiveIntensity = flash * flash * 1.6 * glow;
      heat.value = (type === 2 ? 1.25 : 0.84) + wind * 1.6 + hit * 0.95 + air * 0.12;
      const turn = sweep && p.swing > 0 ? 2 * PI * smoothstep(1 - swingTime / 0.42, 0, 0.91) : 0;
      spin += atan2(sin(turn - spin), cos(turn - spin)) * (1 - Math.exp(-36 * dt));
      model.rotation.y = spin;
      const stride = sin(phase) * pace;
      const sway = sin(breathe * 0.57);
      const drop =
        0.045 +
        0.038 * pace * (1 + cos(phase * 2)) +
        0.39 * crouch +
        (fissure ? 0.41 : pounding ? 0.31 : 0.09) * hit +
        (claw ? 0.15 * wind : 0) +
        0.012 * air;
      hips.position.y = restY - drop;
      hips.rotation.y = 0.125 * stride * forward - 0.19 * wind + 0.055 * sway;
      chest.rotation.set(
        (type === 0 ? 0.21 : type === 1 ? 0.16 : 0.105) +
          0.115 * pace +
          0.022 * air -
          (claw ? -0.22 : 0.41) * wind +
          (claw ? 0.1 : sweep ? 0.04 : 0.46) * hit +
          0.69 * crouch -
          0.19 * recoil +
          0.17 * kick * cos(yaw),
        -0.29 * stride * forward -
          (claw ? 0.72 * lead : sweep ? 0.82 : casting ? 0.47 : 0.15) * wind +
          (claw ? 0.84 * lead : pounding ? 0 : 0.21) * hit -
          0.11 * sway,
        0.044 * stride +
          0.12 * recoil +
          0.03 * sway +
          0.09 * lateral * pace -
          0.18 * kick * sin(yaw),
      );
      head.rotation.set(
        -0.093 -
          0.08 * pace -
          0.17 * hit +
          0.21 * crouch +
          (claw ? -0.24 : 0.18) * wind -
          0.22 * recoil,
        -chest.rotation.y * 0.55 + 0.042 * sin(breathe * 0.73),
        -0.055 * stride,
      );
      jaw.rotation.x = (0.035 + 0.03 * air + 0.36 * wind + 0.22 * hit) * (type === 1 ? 0.62 : 1);
      if (emerging) {
        head.rotation.x -= 0.46 * sin(PI * smoothstep(rise, 0.48, 0.97));
        jaw.rotation.x += 0.43 * sin(PI * smoothstep(rise, 0.57, 1));
      }
      for (const side of sides) {
        const { sign, leg, shoulder, arm, elbow, hand } = side;
        const swing = sign * stride;
        const lift = Math.max(0, cos(phase) * sign) * pace;
        leg(
          0.43 * swing * forward + 0.065 * sign * (1 - pace),
          0.21 * lift,
          drop,
          -lateral * swing * 0.29,
        );
        const striking = claw && sign === lead;
        const raise =
          (claw
            ? striking
              ? 1.08
              : 0.26
            : (casting || fissure) && sign < 0
              ? 0.38
              : sweep
                ? 0.58
                : 1.78 + sign * 0.1) * wind;
        shoulder.rotation.set(
          -raise * 0.135,
          sign * ((pounding ? -0.04 : 0.16) * hit - 0.12 * wind),
          sign * (0.065 + 0.09 * wind),
        );
        const spread = striking ? 1.25 * wind - 0.42 * hit : sweep ? 1.08 * (hit + wind) : 0.04;
        arm.rotation.set(
          (type === 2 ? 0.32 : 0.53) * swing * forward -
            0.21 -
            raise -
            (striking || (casting && sign > 0) ? 1.44 : pounding ? 0.84 : 0.68) * hit +
            0.13 * crouch +
            0.084 * sin(breathe + sign * 0.78),
          sign * (0.09 + 0.14 * wind),
          sign * (0.04 + 0.09 * pace + 0.1 * wind + spread - (pounding ? 0.33 * hit : 0)),
        );
        elbow.rotation.set(
          0.12 + 0.21 * swing - 0.48 * wind + 0.29 * hit - 0.26 * crouch + 0.07 * air,
          0,
          0,
        );
        hand.rotation.set(
          -0.12 + 0.16 * sin(breathe + 0.43 * sign) - 0.33 * hit,
          0.18 * sign,
          0.1 * sign * swing,
        );
        if (emerging) brace(side, rise);
      }
    },
    dispose() {
      for (const mesh of skins) mesh.skeleton.dispose();
      for (const mat of materials) mat.dispose();
    },
  };
}

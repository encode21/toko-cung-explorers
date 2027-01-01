/** @jsxImportSource @/game/jsx */
import { malangX, malangZ } from "./model.ts";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as T from "three";
import { streetLevel } from "../time/lighting";
import { REGIONAL_MODEL_URL } from "./regions";
import { CulledOutdoorBatch, OutdoorBatch } from "../world/OutdoorBatch";
import { Plang } from "../world/Plang";
import { LampGlow } from "../world/RoadsideProps";
import { contactShadowMaterial } from "../world/contact-shadows";
import {
  malangShops,
  awnings,
  wood,
  gold,
  sides,
  buildings,
  tiledRoof,
  market,
} from "./malang-architecture";

// Tinted daylight glass gives way to lit interiors on the same clock as street lamps.
const windows = new T.MeshStandardMaterial({ color: "#375668", roughness: 0.32 });
const plane = new T.PlaneGeometry();
windows.onBeforeCompile = (shader) => {
  shader.uniforms["night"] = streetLevel;
  const pane = "varying vec2 paneUv;\n";
  shader.vertexShader =
    pane + shader.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\npaneUv=uv;");
  shader.fragmentShader =
    pane +
    "uniform float night;\n" +
    shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      vec2 reveal = smoothstep(vec2(0.), vec2(.17), .5 - abs(paneUv-.5));
      // Split the shop panes into two lights and a transom with antialiased muntins.
      vec2 edge = abs(paneUv-vec2(.5,.77));
      vec2 bar = 1.-smoothstep(vec2(.006),vec2(.011)+fwidth(paneUv),edge);
      float light = (.47+.47*reveal.x*reveal.y)*(1.-.78*max(bar.x,bar.y));
      // The lintel shades the top of the pane. A narrow sky streak fades with daylight.
      float streak = 1.-smoothstep(.024,.13,abs(paneUv.x-.55*paneUv.y-.26));
      vec3 sky = vec3(.066,.105,.137) * (.4+paneUv.y+.59*streak);
      diffuseColor.rgb = sky * light;
      totalEmissiveRadiance += night*vColor.rgb*light*(1.-.39*smoothstep(.74,.9,paneUv.y));`,
    );
};

function Frontages() {
  useGLTF(REGIONAL_MODEL_URL);
  const group = useRef<T.Group>(null);
  const signs = useRef<T.Group>(null);
  const { awning, glass, towers, glow, pools } = useMemo(market, []);
  // Leave the distant skyline to RegionalScenery. All bays remain inside its 405 m streaming range.
  useFrame(({ camera: { position: p } }) => {
    if (!group.current) return;
    group.current.visible = Math.hypot(p.x - malangX, p.z - malangZ) < 190;
    // Keep the instanced backboards, skip individual text and frames beyond reading distance.
    if (!group.current.visible || !signs.current) return;
    for (const sign of signs.current.children)
      sign.visible = p.z < sign.position.z && sign.position.distanceToSquared(p) < 90 * 90;
  });
  return (
    <group ref={group}>
      <CulledOutdoorBatch items={awning.items} shadows={false} />
      <CulledOutdoorBatch items={glass.items} shadows={false} material={windows} />
      <OutdoorBatch items={towers.items} material={windows} shape="round" shadows={false} />
      <LampGlow heads={glow.items} pools={pools.items} />
      <Suspense fallback={null}>
        <group ref={signs}>
          {malangShops.map((text, i) => (
            <Plang
              key={text}
              text={text}
              position={[malangX - 70 + i * 20, 373.93, malangZ + 33.775]}
              rotationY={Math.PI}
              size={0.57}
              width={7.4}
              board={awnings[i]!}
              frameColor={gold}
            />
          ))}
        </group>
      </Suspense>
    </group>
  );
}

export function MalangArchitecture() {
  const { masonry, columns, lamps, pools, canopy, shade, hoses, hose } = useMemo(buildings, []);
  const { geometry, tiles, ridges } = useMemo(tiledRoof, []);
  const rim = useMemo(() => {
    const shape = new T.Shape();
    shape
      .moveTo(-9.8, -8.5)
      .lineTo(9.8, -8.5)
      .quadraticCurveTo(11.5, -8.5, 11.5, -6.8)
      .lineTo(11.5, 6.8)
      .quadraticCurveTo(11.5, 8.5, 9.8, 8.5)
      .lineTo(-9.8, 8.5)
      .quadraticCurveTo(-11.5, 8.5, -11.5, 6.8)
      .lineTo(-11.5, -6.8)
      .quadraticCurveTo(-11.5, -8.5, -9.8, -8.5);
    return new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 4 })
      .rotateX(-Math.PI / 2)
      .translate(0, -0.5, 0);
  }, []);
  useEffect(
    () => () => {
      tiles.dispose();
      geometry.dispose();
      rim.dispose();
      hose.dispose();
    },
    [tiles, geometry, rim, hose],
  );

  return (
    <>
      <CulledOutdoorBatch items={masonry.items} shadows={false} castShadow />
      <CulledOutdoorBatch items={columns.items} shape="round" shadows={false} />
      <OutdoorBatch
        items={shade.items}
        geometry={plane}
        material={contactShadowMaterial}
        shadows={false}
      />
      <OutdoorBatch items={hoses.items} geometry={hose} shadows={false} />
      <OutdoorBatch items={canopy.items} geometry={rim} />
      <OutdoorBatch items={ridges.items} shape="round" shadows={false} />
      <mesh geometry={geometry} position={[malangX, 370, malangZ + 24]} castShadow receiveShadow>
        <meshStandardMaterial
          color="#c25936"
          map={tiles}
          bumpMap={tiles}
          bumpScale={0.04}
          roughnessMap={tiles}
          side={T.DoubleSide}
        />
      </mesh>
      <LampGlow heads={lamps.items} pools={pools.items} />
      <Suspense fallback={null}>
        <Plang
          text="Kedai Malang"
          position={[malangX, 374.04, malangZ + 16.53]}
          board="#1d5145"
          width={7.1}
          size={0.77}
          rotationY={Math.PI}
          frameColor={gold}
        />
        <Plang
          text="Bakso & teh"
          position={[malangX - 3, 372.51, malangZ + 25.93]}
          width={3.03}
          size={0.45}
          rotationY={Math.PI}
          frameColor={gold}
        />
        <Plang
          text="Kopi"
          position={[malangX + 3, 372.51, malangZ + 25.93]}
          board={wood}
          width={3.03}
          size={0.45}
          rotationY={Math.PI}
          frameColor={gold}
        />
        {sides.map((side) => (
          <Plang
            key={side}
            text="SPBU"
            position={[malangX - 58, 375.16, malangZ - 30 + side * 8.54]}
            size={0.53}
            width={4.18}
            board="#b52425"
            frameColor="#fff2d2"
            rotationY={side === 1 ? 0 : Math.PI}
          />
        ))}
      </Suspense>
      <Suspense fallback={null}>
        <Frontages />
      </Suspense>
    </>
  );
}

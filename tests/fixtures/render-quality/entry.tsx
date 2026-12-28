import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { useThree } from "@react-three/fiber";
import { AdaptiveQuality, useRenderBudget } from "@/game/engine/AdaptiveQuality";
import { WorldCanvas } from "@/game/engine/WorldCanvas";
import { LOW_QUALITY } from "@/game/engine/quality";
import { useGameSettings, type GraphicsQuality } from "@/state/game-settings";

type RenderQualityQA = {
  ready: boolean;
  rerender: () => void;
  setEditor: (value: boolean) => void;
  setGraphics: (value: GraphicsQuality) => void;
  cameraPosition: (value: [number, number, number]) => void;
  snapshot: () => {
    dpr: number;
    pixels: [number, number];
    size: [number, number];
    resizeCalls: number;
    sceneRenders: number;
    cameraId: string;
    camera: number[];
    far: number;
    tier: string;
    lowDevice: boolean;
  };
};
declare global {
  interface Window {
    renderQualityQA: RenderQualityQA;
  }
}
let resizeCalls = 0;
let sceneRenders = 0;
function Probe() {
  const get = useThree((state) => state.get);
  useEffect(() => {
    sceneRenders++;
  });
  useEffect(() => {
    const { gl } = get();
    const resize = gl.setSize;
    gl.setSize = (...args) => {
      resizeCalls++;
      return resize.call(gl, ...args);
    };
    window.renderQualityQA.snapshot = () => {
      const state = get();
      return {
        dpr: state.viewport.dpr,
        pixels: [state.gl.domElement.width, state.gl.domElement.height],
        size: [state.size.width, state.size.height],
        resizeCalls,
        sceneRenders,
        cameraId: state.camera.uuid,
        camera: state.camera.position.toArray(),
        far: state.camera.far,
        tier: useRenderBudget.getState().tier,
        lowDevice: LOW_QUALITY,
      };
    };
    window.renderQualityQA.cameraPosition = (value) => {
      const camera = get().camera;
      camera.position.set(...value);
      camera.lookAt(0, 0, 0);
    };
    window.renderQualityQA.ready = true;
    return () => {
      gl.setSize = resize;
    };
  }, [get]);
  return null;
}

function Fixture() {
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState(false);
  useEffect(() => {
    Object.assign(window.renderQualityQA, {
      rerender: () => setRevision((value) => value + 1),
      setEditor,
      setGraphics: (graphics: GraphicsQuality) => useGameSettings.getState().update({ graphics }),
    });
  }, []);
  return (
    <div style={{ width: "100vw", height: "100vh" }} data-revision={revision}>
      <WorldCanvas runtime={!editor} area="kota">
        <color attach="background" args={["#182638"]} />
        <mesh>
          <boxGeometry />
          <meshBasicMaterial color="#67a866" />
        </mesh>
        <Probe />
        {!editor && <AdaptiveQuality />}
      </WorldCanvas>
    </div>
  );
}

window.renderQualityQA = { ready: false } as RenderQualityQA;
createRoot(document.getElementById("root")!).render(<Fixture />);

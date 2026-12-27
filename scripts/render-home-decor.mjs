// Run with node scripts/render-home-decor.mjs [item IDs] after changing a furniture model.
// Draw all thumbnails from the game meshes in one offline browser context.
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const out = root + "src/assets/home-decor/";
const requested = new Set(process.argv.slice(2));
const { outputFiles } = await build({
  stdin: {
    resolveDir: root,
    loader: "jsx",
    contents: `
      import { createRoot } from "react-dom/client";
      import { Canvas, useThree } from "@react-three/fiber";
      import { useLayoutEffect } from "react";
      import { Vector3, Box3 } from "three";
      import { DecorModel } from "@/game/home/DecorModels";
      import { HomeFurniture } from "@/game/home/HomeFurniture";
      import { items } from "@/game/home/decor.json";

      const furniture = items.filter(item => item.size);
      function Catalogue() {
        const { gl, scene, camera } = useThree();
        useLayoutEffect(() => {
          window.thumbnails = furniture.map(({ id, mount, rug, section, size: [w,d,h] }) => {
            const group = scene.getObjectByName(id);
            group.visible = true;
            if (rug) camera.position.set(1.8, 10, 5.4);
            else if (section === "aquariums") camera.position.set(4.2, 2.8, 8);
            else if (section === "vehicles") camera.position.set(7.2, h < 2.7 && id !== "etalasemotor03" ? 6.7 : 4.3, 5);
            else if (section === "petPens") camera.position.set(4, 7.4, 8);
            else if (section === "petBeds" || section === "petTubs") camera.position.set(3.8, 5.2, 8);
            else if (mount === "wall" && d < 0.35) camera.position.set(2.1, 1.6, 8);
            else if (id === "ranjangkemah") camera.position.set(6.4, 3.2, -8);
            else if (id === "ranjangkelapa") camera.position.set(9, 2.95, 3);
            else if (["ranjangkapsul", "ranjangcare", "ranjangsusun", "ranjangloteng", "ranjangetnik", "ranjangrotan"].includes(id))
              camera.position.set(8, 3.3, 4);
            else if (id === "ranjanganjing") camera.position.set(3.7, 7.8, 6);
            else if (["ranjangtropis", "ranjangunicorn"].includes(id)) camera.position.set(2.9, 2.6, 8);
            else if (id === "ranjanglangit") camera.position.set(3.1, 2.2, 8);
            else camera.position.set(3.8, 3.4, 8);
            camera.lookAt(0,0,0);
            camera.updateMatrixWorld();
            const footprint = new Box3(), frame = new Box3(), point = new Vector3();
            group.updateWorldMatrix(true,true);
            let triangles = 0;
            group.traverse(node => {
              if (!node.isMesh) return;
              const positions = node.geometry.getAttribute("position");
              triangles += (node.geometry.index?.count ?? positions.count) / 3;
              for (let i = 0; i < positions.count; i++) {
                point.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld);
                footprint.expandByPoint(point);
                frame.expandByPoint(point.applyMatrix4(camera.matrixWorldInverse));
              }
            });
            const {min,max} = footprint;
            const width = Math.max(-min.x,max.x)*2, depth = Math.max(-min.z,max.z)*2;
            if (mount === "wall" && Math.abs(min.z + d / 2) > 0.001)
              throw new Error(id + " does not touch the wall");
            // The computer set bundles the original desk, tower, monitor and rolling chair.
            const triangleLimit = id === "computer" ? 7100 : 5000;
            if (triangles > triangleLimit || !triangles || Math.abs(min.y) > 0.001 ||
              width > w + 0.001 || depth > d + 0.001 || max.y > h + 0.001) {
              throw new Error(id + " outside budget " + JSON.stringify({triangles,width,depth,min,max}));
            }
            const center = frame.getCenter(new Vector3()), size = frame.getSize(new Vector3());
            const radius = Math.max(size.x,size.y) * 0.548;
            camera.left = center.x - radius;
            camera.right = center.x + radius;
            camera.top = center.y + radius;
            camera.bottom = center.y - radius;
            camera.updateProjectionMatrix();
            gl.render(scene,camera);
            group.visible = false;
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 192;
            const ctx = canvas.getContext("2d");
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(gl.domElement,0,0,192,192);
            return { id, triangles, image: canvas.toDataURL("image/webp",0.95).split(",")[1] };
          });
        },[gl,scene,camera]);
        return <>
          <hemisphereLight args={["#fff8e6","#d5c6c2",1.55]} />
          <directionalLight color="#fff7e7" position={[-3,5,4]} intensity={2.45} />
          <directionalLight color="#dfeaff" position={[2,3,-5]} intensity={1.5} />
          {furniture.map(({id, builtin, stand}) => <group key={id} name={id} visible={false}>
            {builtin ? <HomeFurniture itemId={id}/> : <DecorModel itemId={id} powered={!!stand}/>}
          </group>)}
        </>;
      }
      createRoot(document.body).render(
        <Canvas orthographic flat frameloop="never" dpr={1} style={{ width: 576, height: 576 }}>
          <Catalogue/>
        </Canvas>
      );
    `,
  },
  alias: { "@": root + "src" },
  bundle: true,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"', "import.meta.env.DEV": "false" },
  write: false,
});

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const failures = new Promise((_, reject) => page.on("pageerror", reject));
  await page.addScriptTag({ content: outputFiles[0].text });
  await Promise.race([page.waitForFunction(() => window.thumbnails), failures]);
  const thumbnails = await page.evaluate(() => window.thumbnails);
  await mkdir(out, { recursive: true });
  for (const { id, image, triangles } of thumbnails) {
    if (requested.size && !requested.has(id)) continue;
    await writeFile(out + id + ".webp", Buffer.from(image, "base64"));
    console.log(id, triangles, "triangles");
  }
} finally {
  await browser.close();
}

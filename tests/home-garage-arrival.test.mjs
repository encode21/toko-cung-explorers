import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { act, createRoot } from "@react-three/fiber";
import { GarageArrival, GarageVehicleAsset } from "../src/game/garasi/GarageArrival.tsx";

test("the first garage frame waits for the current models and parts, including a slow bay", async () => {
  const root = createRoot({ width: 844, height: 390 });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await root.configure({
      frameloop: "never",
      gl: {
        setSize() {},
        setPixelRatio() {},
        render(scene, camera) {
          scene.onAfterRender(this, scene, camera);
        },
      },
    });
    const model = Promise.withResolvers();
    let waiting = true;
    function SlowModel() {
      if (waiting) throw model.promise;
      return null;
    }
    let arrivals = 0;
    const onReady = () => arrivals++;
    let scene;
    async function show(cars, partsPending, readDone = true) {
      await act(async () => {
        scene = root
          .render(
            createElement(
              GarageArrival,
              { cars, onReady: readDone ? onReady : undefined },
              cars.map((car) =>
                createElement(
                  GarageVehicleAsset,
                  {
                    key: car.id,
                    car,
                    partsPending: partsPending && car.id === "gtr",
                    fallback: null,
                  },
                  car.slow ? createElement(SlowModel) : null,
                ),
              ),
            ),
          )
          .getState();
      });
    }
    const cached = [{ id: "gtr" }, { id: "cung-velocity" }];
    await show(cached, false, false);
    scene.advance(1);
    const active = [{ id: "gtr" }, { id: "cung-velocity", slow: true }];
    await show(active, false);
    for (let i = 2; i < 12; i++) scene.advance(i);
    assert.equal(arrivals, 0, "the cached row and temporary fallback cannot release the cover");

    await show(active, true);
    await act(async () => {
      waiting = false;
      model.resolve();
    });
    scene.advance(12);
    assert.equal(arrivals, 0, "the GT-R is still waiting for its tuned wheels");
    await show(active, false);
    assert.equal(arrivals, 0, "React commit alone is insufficient");
    scene.advance(13);
    scene.advance(14);
    assert.equal(arrivals, 1);

    await show([], false);
    scene.advance(15);
    assert.equal(arrivals, 2, "empty garages and retry screens need only a drawn frame");
    await show(active, true);
    await show(active, false, false);
    scene.advance(16);
    assert.equal(arrivals, 2, "a cancelled arrival cannot finish later");
  } finally {
    await act(async () => root.unmount());
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});

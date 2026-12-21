import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import * as design from "../src/game/home/design.ts";
import {
  editView,
  focusItem,
  focusRoom,
  orbit,
  useEditView,
  zoomTo,
} from "../src/game/home/edit-view.ts";
import * as model from "../src/game/home/model.ts";
import { createId } from "../src/lib/id.ts";

const { HOME_ITEMS, STARTER_LAYOUT, homeItem, inStorage, placementIssue, suggestPlacement } =
  design;
const spawn = model.homeWorld(model.HOME_SPOTS.spawn);
function piece(x, z, floor = 0, itemId = "vase") {
  return { id: "a", itemId, x, z, floor, rotation: 0 };
}

test("starter items and new suggestions fit each level, including the mezzanine", () => {
  const placed = STARTER_LAYOUT.placements;
  const objects = HOME_ITEMS.filter((item) => item.size);
  for (let level = 1; level <= 5; level++) {
    const { door, window, loft } = model.homeRoom(level);
    for (const p of placed) assert.equal(placementIssue(p, level, placed, spawn), "", p.itemId);
    for (const spot of [door, window, model.HOME_SPOTS.spawn, model.HOME_SPOTS.box]) {
      assert.ok(placementIssue(piece(...spot), level, []));
    }
    if (loft) {
      assert.ok(placementIssue(piece(loft.stairsX, loft.bottomZ), level, []));
      assert.ok(placementIssue(piece(loft.stairsX, loft.frontZ - 1, 1), level, []));
      assert.ok(placementIssue(piece(0, loft.frontZ, 1), level, []));
    }
    for (const floor of loft ? [0, 1] : [0]) {
      for (const { id, builtin } of objects) {
        const others = builtin ? placed.filter((p) => p.itemId !== id) : placed;
        const suggestion = suggestPlacement(id, floor, level, others, spawn);
        assert.equal(suggestion.floor, floor);
        assert.equal(placementIssue(suggestion, level, others, spawn), "", id);
      }
    }
  }
  assert.equal(suggestPlacement("table", 1, 3, [], spawn), null);
  const full = Array(design.MAX_PLACEMENTS).fill(piece(2, 3));
  assert.equal(suggestPlacement("fan", 1, 5, full, spawn), null);
});

test("footprints respect quarter turns, wall clearance and floor-specific collisions", () => {
  const seat = piece(5.4, 0, 0, "bench");
  assert.ok(placementIssue(seat, 1, []));
  assert.equal(placementIssue({ ...seat, rotation: 1 }, 1, []), "");
  const vase = piece(2, -6);
  const other = { ...vase, id: "b" };
  assert.ok(placementIssue(vase, 5, [other]));
  assert.equal(placementIssue(vase, 5, [vase]), "", "allow moving the item itself");
  assert.equal(placementIssue(vase, 5, [{ ...other, x: 2.6 }]), "", "edges may touch");
  const upstairs = { ...other, floor: 1 };
  const player = model.homeWorld([vase.x, vase.z]);
  assert.ok(placementIssue(vase, 5, [], player));
  assert.equal(placementIssue(upstairs, 5, [vase], player), "");
  player[1] += model.homeRoom(5).loft.y;
  assert.ok(placementIssue(upstairs, 5, [], player));
  assert.equal(placementIssue(vase, 5, [upstairs], player), "");
});

const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-7, actual + " ≠ " + expected);
const viewport = { left: 38, top: 19, width: 844, height: 390, canvasWidth: 844 };

test("perspective projection, picking and floor rays agree across storeys and catalogue sizes", () => {
  for (const level of [1, 2, 3, 4, 5]) {
    for (const floor of model.homeRoom(level).loft ? [0, 1] : [0]) {
      const { center, y } = design.floorArea(level, floor);
      const { h, loft } = model.homeRoom(level);
      const target = piece(0.45, center, floor);
      for (const [yaw, pitch, zoom, width] of [
        [0.35, 0.57, 1, 844],
        [-1.2, 0.8, 1.9, 480],
        [2.3, 0.25, 0.7, 660],
      ]) {
        const view = editView(level, floor, {
          ...viewport,
          width,
          x: target.x,
          z: target.z,
          y: 0.9,
          yaw,
          pitch,
          zoom,
        });
        assert.equal(view.camera.isPerspectiveCamera, true);
        const [cx, cy] = view.point(target.x, target.z, 0.9);
        near(cx, viewport.left + width / 2);
        near(cy, viewport.top + viewport.height / 2);
        const eye = view.camera.position;
        assert.ok(eye.y > y && eye.y < h);
        if (!floor && loft && eye.z < loft.frontZ) assert.ok(eye.y < loft.y);
        const hit = view.surface(...view.point(target.x, target.z));
        assert.equal(hit.kind, "floor");
        near(hit.x, target.x);
        near(hit.z, target.z);
        const others = [piece(target.x, target.z, 1 - floor, "fridge"), target];
        assert.equal(view.hit(...view.center(target), others), target);
      }
    }
  }
});

test("a wall ray returns the storey-local centre and coordinate along each visible wall", (t) => {
  const old = useEditView.getState();
  t.after(() => useEditView.setState(old));
  useEditView.setState({ ...viewport, width: 455 });
  for (const level of [1, 4, 5]) {
    for (const floor of model.homeRoom(level).loft ? [0, 1] : [0]) {
      focusRoom(level, floor, spawn);
      const { w, back, front, center } = design.floorArea(level, floor);
      for (const wall of design.HOME_WALLS) {
        if (floor && wall === "front") continue;
        const side = wall === "left" || wall === "right";
        const along = side ? center : wall === "back" ? 4.5 : 0;
        const item = design.onWall("towel", floor, level, wall, along, 1.1);
        focusItem(item);
        orbit(12, 8);
        zoomTo(1.4);
        const view = editView(level, floor);
        const x = side ? (wall === "left" ? -w / 2 : w / 2) : along;
        const z = side ? along : wall === "back" ? back : front;
        const hit = view.surface(...view.point(x, z, 1.6));
        assert.equal(hit.kind, "wall");
        assert.equal(hit.wall, wall);
        near(hit.along, along);
        near(hit.centerY, 1.6);
        assert.equal(view.hit(...view.center(item), [item]), item);
        assert.equal(view.hit(...view.point(x, z, 0.2), [item]), undefined);
      }
    }
  }
});

test("nearest visible piece wins and the open side of the mezzanine is not a surface", () => {
  const camera = { ...viewport, x: 0, z: -6, y: 0.75, pitch: 0.06, yaw: 0, zoom: 1.2 };
  const view = editView(5, 1, camera);
  const behind = piece(0, -6, 1);
  const front = piece(0, -4.9, 1, "bookcase");
  const pieces = [behind, front, piece(0, -3.2, 0, "fridge")];
  assert.equal(view.hit(...view.center(behind), pieces), front);
  assert.equal(pieces[0], behind);
  assert.equal(view.hit(...view.point(2, -5, 0.6), pieces), undefined);
  assert.equal(view.surface(...view.point(0, -2)), null);
});

test("a wardrobe around the camera does not intercept taps on a visible wall rack", (t) => {
  const old = useEditView.getState();
  t.after(() => useEditView.setState(old));
  useEditView.setState({ ...viewport, width: 568, height: 320, canvasWidth: 568 });
  const rack = design.onWall("towel", 0, 5, "back", 2.5, 1.2);
  focusItem(rack);
  const view = editView(5, 0);
  const moved = { ...rack, x: 2.9, height: 2.1 };
  assert.equal(view.hit(...view.center(moved), [...STARTER_LAYOUT.placements, moved]), moved);
});

// Exercise the real store and Zustand state transitions, isolating accounts and network per test.
const code = ts.transpileModule(
  readFileSync(new URL("../src/game/home/design-store.ts", import.meta.url), "utf8"),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
).outputText;
class WorldApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function setup(initial = {}) {
  const data = {
    ...structuredClone(STARTER_LAYOUT),
    level: 4,
    revision: 3,
    kas: { cash: 500000, savings: 0 },
    prices: Object.fromEntries(HOME_ITEMS.map((item) => [item.id, item.price])),
    owned: Object.fromEntries(HOME_ITEMS.map((item) => [item.id, item.starter ?? 0])),
    ...initial,
  };
  const useProfile = create(() => ({ profile: { id: "one" } }));
  const useGame = create((set) => ({ playerPos: spawn, setToast: (toast) => set({ toast }) }));
  let cash = 0;
  const requests = [],
    responses = [];
  async function worldRequest(operation, payload) {
    requests.push(structuredClone({ operation, ...payload }));
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next ?? structuredClone(data);
  }
  const exports = {};
  const modules = {
    zustand: { create },
    "@/identity/profile-store": { useProfile },
    "@/game/warung/publish-kas": {
      publishKas: (kas) => {
        cash = kas.cash ?? kas.savings;
      },
    },
    "@/state/game-store": { useGame },
    "@/lib/id": { createId },
    "@/services/world/client": { worldRequest, WorldApiError },
    "./design": design,
    "./model": model,
  };
  vm.runInNewContext(code, { exports, Error, require: (id) => modules[id] });
  return {
    ...exports,
    read: exports.useHomeDesign.getState,
    wallet: () => cash,
    useGame,
    useProfile,
    data,
    requests,
    responses,
  };
}

test("inventory changes only on valid placement, returning an item or undo", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.useGame.setState({ playerPos: [9000, model.homeRoom(4).loft.y + 0.83, 2995] });
  s.beginDesign();
  assert.equal(s.read().floor, 1);
  s.openCatalog("inventory");
  const item = homeItem("lounge");
  s.previewItem(item);
  assert.equal(inStorage(s.read(), item.id), 1);
  assert.equal(s.commitPiece(), false, "preview is not a placement");
  s.applyHomeItem(item);
  assert.equal(s.read().panel, null);
  s.movePiece(8.8, -3.4, -1);
  assert.equal(s.commitPiece(), false);
  assert.equal(inStorage(s.read(), item.id), 1);
  s.movePiece(3.18, -5.02);
  assert.equal(s.commitPiece(), true);
  const placed = s.read().placements.at(-1);
  assert.deepEqual([placed.floor, placed.x, placed.z, placed.rotation], [1, 3.2, -5, 3]);
  assert.equal(inStorage(s.read(), item.id), 0);
  s.selectPlacement(placed);
  s.storePiece();
  assert.equal(inStorage(s.read(), item.id), 1);
  s.undoDesign();
  assert.equal(inStorage(s.read(), item.id), 0);
  s.undoDesign();
  await s.finishDesign();
  assert.equal(s.read().editing, false);
  assert.deepEqual(s.requests, [{ operation: "home", action: "state" }]);
});

test("previewing finishes is reversible and applying them requires ownership", async () => {
  const s = setup({ level: 1 });
  s.data.owned.sage = 1;
  await s.loadHomeDesign();
  s.beginDesign();
  s.changeFloor(1);
  assert.equal(s.read().floor, 0);
  s.openCatalog("shop");
  s.previewItem(homeItem("chess"));
  assert.equal(s.read().previewFloor, "chess");
  s.applyHomeItem(homeItem("chess"));
  assert.equal(s.read().flooring, "oak");
  s.previewItem(homeItem("sage"));
  assert.equal(s.read().previewFloor, null);
  assert.equal(s.read().previewWall, "sage");
  assert.equal(s.read().wall, "plaster");
  s.applyHomeItem(homeItem("sage"));
  assert.equal(s.read().wall, "sage");
  s.stopDesign();
  assert.equal(s.read().wall, "plaster");
  assert.equal(s.read().previewWall, null);
  assert.equal(s.requests.length, 1);
});

function placeFromShop(s, id) {
  s.openCatalog("shop");
  const item = homeItem(id);
  s.previewItem(item);
  if (item.size) assert.equal(s.commitPiece(), true, id);
  else s.applyShopFinish();
}

test("shop previews drag in place and only placed copies count, independently of inventory", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  s.openCatalog("shop");
  s.previewItem(homeItem("lounge"));
  assert.equal(design.homeCart(s.read()).count, 0);
  assert.notEqual(s.read().moving.id, "preview");
  s.positionPiece({ kind: "floor", x: -2, z: 0 });
  s.movePiece(-2, 0, 1);
  assert.equal(s.read().moving.rotation, 1);
  assert.equal(s.commitPiece(), true);
  const first = s.read().placements.at(-1);
  assert.equal(first.x, -2);
  assert.equal(inStorage(s.read(), "lounge"), 1);
  placeFromShop(s, "lounge");
  assert.notEqual(s.read().placements.at(-1).id, first.id);
  s.selectPlacement(first);
  s.changeFloor(1);
  assert.equal(s.commitPiece(), true);
  assert.deepEqual(design.homeCart(s.read()), {
    count: 2,
    total: 170000,
    lines: [{ itemId: "lounge", quantity: 2, expectedPrice: 85000 }],
  });
  s.selectPlacement(s.read().placements.at(-1));
  s.storePiece();
  assert.equal(design.homeCart(s.read()).count, 1);
  assert.equal(inStorage(s.read(), "lounge"), 1);
  s.undoDesign();
  assert.equal(design.homeCart(s.read()).count, 2);
  await s.finishDesign();
  assert.equal(s.read().editing, true);
  assert.equal(s.requests.length, 1, "regular save never submits unpaid pieces");
  s.removeFromCart("lounge");
  assert.equal(design.homeCart(s.read()).count, 0);
  s.undoDesign();
  s.stopDesign();
  assert.equal(design.homeCart(s.read()).count, 0);
  assert.equal(s.requests.length, 1);
});

test("wall previews stay in the cart on valid drags and only the final unowned finishes cost money", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  s.openCatalog("shop");
  s.previewItem(homeItem("sink"));
  s.positionPiece({ kind: "floor", x: 0, z: 0 });
  assert.equal(s.commitPiece(), false);
  s.positionPiece({ kind: "wall", wall: "back", along: 0, centerY: 1.4 });
  s.nextWall();
  assert.equal(s.commitPiece(), true);
  placeFromShop(s, "sage");
  placeFromShop(s, "blue");
  placeFromShop(s, "chess");
  placeFromShop(s, "walnut");
  assert.deepEqual(
    design.homeCart(s.read()).lines.map((l) => l.itemId),
    ["sink", "blue", "walnut"],
  );
  s.removeFromCart("blue");
  assert.equal(s.read().wall, "plaster");
  placeFromShop(s, "oak");
  assert.equal(design.homeCart(s.read()).total, 110000);
  s.undoDesign();
  assert.equal(design.homeCart(s.read()).total, 220000);
  assert.equal(s.requests.length, 1);
});

test("checkout preserves the draft on failure, retries one receipt per line and saves clean positions", async () => {
  const s = setup({ kas: { cash: null, savings: 200000 } });
  await s.loadHomeDesign();
  s.beginDesign();
  placeFromShop(s, "kantin");
  placeFromShop(s, "kantin");
  const stale = s.quoteHomeCart();
  placeFromShop(s, "chess");
  assert.equal(await s.checkoutHomeCart(stale), false);
  const quote = s.quoteHomeCart();
  assert.equal(new Set(quote.map((l) => l.requestId)).size, 2);
  assert.equal(await s.checkoutHomeCart(quote.map((l) => ({ ...l, expectedPrice: 1 }))), false);
  assert.equal(s.requests.length, 1);
  const paid = Promise.withResolvers();
  s.responses.push(new WorldApiError(503, "Terputus"), paid.promise);
  assert.equal(await s.checkoutHomeCart(quote), false);
  assert.equal(design.homeCart(s.read()).total, 166000);
  assert.equal(s.wallet(), 200000);
  const retry = s.checkoutHomeCart(quote);
  assert.equal(await s.checkoutHomeCart(quote), false);
  const order = s.requests.at(-1);
  assert.deepEqual(order, s.requests[1]);
  assert.equal(order.action, "checkout");
  assert.equal(order.revision, s.data.revision);
  assert.equal(order.wallet, "savings");
  assert.equal(
    order.placements.some((p) => "pending" in p || p.id === "preview"),
    false,
  );
  assert.equal(order.items[0].quantity, 2);
  paid.resolve({
    ...s.data,
    revision: order.revision + 1,
    placements: order.placements,
    flooring: "chess",
    owned: { ...s.data.owned, kantin: 2, chess: 1 },
    kas: { cash: null, savings: 34000 },
  });
  assert.equal(await retry, true);
  assert.equal(s.wallet(), 34000);
  assert.equal(s.read().history.length, 0);
  assert.equal(design.homeCart(s.read()).count, 0);
  assert.equal(inStorage(s.read(), "kantin"), 0);
  assert.equal(s.designChanged(s.read()), false);
  await s.finishDesign();
  assert.equal(s.requests.length, 3);
});

test("a short balance blocks checkout and a late cart response cannot cross accounts", async () => {
  const s = setup({ kas: { cash: 38000, savings: 900000 } });
  await s.loadHomeDesign();
  s.beginDesign();
  placeFromShop(s, "kantin");
  placeFromShop(s, "kantin");
  assert.equal(await s.checkoutHomeCart(s.quoteHomeCart()), false);
  assert.equal(s.requests.length, 1);
  s.undoDesign();
  const paid = Promise.withResolvers();
  s.responses.push(paid.promise);
  const pending = s.checkoutHomeCart(s.quoteHomeCart());
  s.useProfile.setState({ profile: { id: "another" } });
  paid.resolve({ ...s.data, kas: { cash: 0, savings: 900000 } });
  assert.equal(await pending, false);
  assert.equal(s.read().editing, false);
  assert.equal(s.read().ready, false);
  assert.equal(s.wallet(), 38000);
});

test("retrying a purchase reuses the quote and key, refreshes kas and preserves the draft", async () => {
  const s = setup({ kas: { cash: 100000, savings: 0 } });
  await s.loadHomeDesign();
  s.beginDesign();
  s.selectPlacement(s.read().placements[0]);
  s.storePiece();
  const draft = s.read().placements;
  const item = homeItem("fan"),
    key = createId(),
    price = s.data.prices.fan;
  s.openCatalog("shop");
  s.previewItem(item);
  assert.equal(await s.buyHomeItem(item, key, price - 1), false);
  assert.equal(await s.buyHomeItem(homeItem("fridge"), key, s.data.prices.fridge), false);
  assert.equal(s.requests.length, 1);
  const order = Promise.withResolvers();
  s.responses.push(new WorldApiError(503, "Terputus"), order.promise);
  assert.equal(await s.buyHomeItem(item, key, price), false);
  assert.equal(s.read().error, "Terputus");
  assert.equal(s.wallet(), 100000);
  const retry = s.buyHomeItem(item, key, price);
  assert.equal(await s.buyHomeItem(item, key, price), false, "ignore double tap");
  order.resolve({
    ...s.data,
    owned: { ...s.data.owned, fan: 1 },
    kas: { cash: 100000 - price, savings: 0 },
  });
  assert.equal(await retry, true);
  const purchase = {
    operation: "home",
    action: "buy",
    itemId: "fan",
    expectedPrice: price,
    wallet: "cash",
    quantity: 1,
    requestId: key,
  };
  assert.deepEqual(s.requests.slice(1), [purchase, purchase]);
  assert.equal(s.wallet(), 100000 - price);
  assert.equal(s.read().error, "");
  assert.equal(s.read().placements, draft);
  assert.equal(s.read().history.length, 1);
  s.stopDesign();
  assert.equal(inStorage(s.read(), "fan"), 1, "discarding edits keeps purchased inventory");
  assert.deepEqual(s.read().placements, s.data.placements);
});

test("save retains a failed draft and retries the same revision before exiting", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  s.selectPlacement(s.read().placements[0]);
  s.movePiece(50, 50);
  await s.finishDesign();
  assert.equal(s.requests.length, 1, "invalid moves cannot be saved");
  s.movePiece(-0.7, 1.4);
  s.responses.push(new WorldApiError(503, "Terputus"));
  await s.finishDesign();
  assert.equal(s.read().editing, true);
  assert.equal(s.read().busy, false);
  assert.equal(s.read().error, "Terputus");
  const draft = structuredClone(s.read().placements);
  assert.equal(draft.at(-1).x, -0.7);
  const save = {
    operation: "home",
    action: "save",
    revision: s.data.revision,
    wall: "plaster",
    flooring: "oak",
    placements: draft,
  };
  s.responses.push({ ...s.data, placements: draft, revision: s.data.revision + 1 });
  await Promise.all([s.finishDesign(), s.finishDesign()]);
  assert.deepEqual(s.requests.slice(1), [save, save]);
  assert.equal(s.read().revision, save.revision + 1);
  assert.equal(s.read().editing, false);
  assert.deepEqual(s.read().saved.placements, draft);
  assert.equal(s.read().history.length, 0);
});

test("a revision conflict prevents overwriting a newer layout until reloaded", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  s.selectPlacement(s.read().placements[0]);
  s.storePiece();
  s.responses.push(new WorldApiError(409, "Berubah"));
  await s.finishDesign();
  assert.equal(s.read().conflict, true);
  await s.finishDesign();
  assert.equal(await s.buyHomeItem(homeItem("fan"), createId(), s.data.prices.fan), false);
  assert.equal(s.requests.length, 2);
  s.responses.push({ ...s.data, revision: 7, wall: "blue" });
  await s.loadHomeDesign();
  assert.equal(s.read().wall, "blue");
  assert.equal(s.read().revision, 7);
  assert.equal(s.read().conflict, false);
  assert.equal(s.read().history.length, 0);
});

test("bulk furniture checks the entire quote and uses savings only before opening a warung", async () => {
  const s = setup({ kas: { cash: null, savings: 80000 } });
  await s.loadHomeDesign();
  const item = homeItem("kantin"),
    key = createId();
  for (const n of [0, -1, 1.2, 3, 51])
    assert.equal(await s.buyHomeItem(item, key, item.price, n), false);
  assert.equal(await s.buyHomeItem(homeItem("sage"), key, 70000, 2), false);
  assert.equal(s.requests.length, 1);
  s.responses.push({ ...s.data, kas: { cash: null, savings: 4000 }, owned: { kantin: 2 } });
  assert.equal(await s.buyHomeItem(item, key, item.price, 2), true);
  assert.equal(s.requests.at(-1).wallet, "savings");
  assert.equal(s.requests.at(-1).quantity, 2);
  assert.equal(s.wallet(), 4000);
  assert.equal(inStorage(s.read(), item.id), 2);
});
test("switching accounts clears drafts and ignores the former player's late receipt", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  s.selectPlacement(s.read().placements[0]);
  s.storePiece();
  const order = Promise.withResolvers();
  s.responses.push(order.promise);
  const pending = s.buyHomeItem(homeItem("fan"), createId(), s.data.prices.fan);
  s.useProfile.setState({ profile: { id: "two" } });
  assert.equal(s.read().editing, false);
  assert.equal(s.read().ready, false);
  assert.equal(s.read().history.length, 0);
  assert.equal(Object.keys(s.read().owned).length, 0);
  s.responses.push({ ...s.data, level: 2, kas: { cash: 17000, savings: 0 } });
  await s.loadHomeDesign();
  order.resolve({ ...s.data, owned: { fan: 1 }, kas: { cash: 430000, savings: 0 } });
  assert.equal(await pending, false);
  assert.equal(s.read().level, 2);
  assert.equal(s.wallet(), 17000);
  assert.equal(inStorage(s.read(), "fan"), 0);
});

test("a failed load can retry and a late older load cannot overwrite newer data", async () => {
  const s = setup();
  const stale = Promise.withResolvers();
  s.responses.push({}, stale.promise, { ...s.data, revision: 12 });
  await s.loadHomeDesign();
  assert.ok(s.read().error);
  assert.equal(s.read().ready, false);
  const waiting = s.loadHomeDesign();
  await s.loadHomeDesign();
  stale.resolve(s.data);
  await waiting;
  assert.equal(s.read().busy, false);
  assert.equal(s.read().ready, true);
  assert.equal(s.read().revision, 12);
});

test("undoing the last 30 edits still saves older changes outside the undo history", async () => {
  const s = setup();
  s.data.owned.chess = 1;
  await s.loadHomeDesign();
  s.beginDesign();
  s.selectPlacement(s.read().placements[0]);
  s.storePiece();
  const earlier = structuredClone(s.read().placements);
  for (let i = 0; i < 30; i++) s.applyHomeItem(homeItem(i % 2 ? "oak" : "chess"));
  for (let i = 0; i < 30; i++) s.undoDesign();
  assert.equal(s.read().history.length, 0);
  assert.equal(s.designChanged(s.read()), true);
  s.responses.push({ ...s.data, placements: earlier, revision: s.data.revision + 1 });
  await s.finishDesign();
  assert.equal(s.requests.at(-1).action, "save");
  assert.deepEqual(s.read().saved.placements, earlier);
  assert.equal(s.designChanged(s.read()), false);
});

test("a purchase against a changed layout updates the wallet but leaves the draft for recovery", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  s.selectPlacement(s.read().placements[0]);
  s.storePiece();
  const draft = s.read().placements;
  s.responses.push({
    ...s.data,
    owned: { ...s.data.owned, fan: 1 },
    kas: { cash: 430000, savings: 0 },
    revision: 4,
  });
  assert.equal(await s.buyHomeItem(homeItem("fan"), createId(), s.data.prices.fan), false);
  assert.equal(s.read().conflict, true);
  assert.equal(s.wallet(), 430000);
  assert.equal(inStorage(s.read(), "fan"), 1);
  assert.equal(s.read().placements, draft);
  await s.finishDesign();
  assert.equal(s.read().editing, true);
  assert.deepEqual(
    s.requests.map(({ action }) => action),
    ["state", "buy"],
  );
});

test("moving a placed item across storeys keeps its rotation, identity and count", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  const coffee = s.read().placements[0];
  s.selectPlacement(coffee);
  s.changeFloor(1);
  const moved = s.read().moving;
  assert.equal(moved.id, coffee.id);
  assert.equal(moved.rotation, coffee.rotation);
  assert.equal(moved.floor, 1);
  assert.equal(s.commitPiece(), true);
  assert.equal(s.read().placements.filter((p) => p.id === coffee.id).length, 1);
  assert.equal(inStorage(s.read(), coffee.itemId), 0);
  s.undoDesign();
  assert.equal(s.read().placements[0].floor, 0);
  assert.equal(s.designChanged(s.read()), false);
});

test("invalid wall and floor drops keep the preview, block save and consume no stock", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  for (const [itemId, invalid] of [
    ["towel", { kind: "floor", x: 3, z: 1 }],
    ["lounge", { kind: "wall", wall: "back", along: 4, centerY: 1.5 }],
  ]) {
    const item = homeItem(itemId);
    s.openCatalog("inventory");
    s.previewItem(item);
    s.applyHomeItem(item);
    const pose = s.read().moving;
    assert.ok(pose);
    for (const target of [invalid, null]) {
      s.positionPiece(target);
      assert.ok(s.placementWarning(s.read()));
      assert.equal(s.read().moving, pose);
      assert.equal(s.commitPiece(), false);
      await s.finishDesign();
      assert.equal(s.read().editing, true);
      assert.equal(inStorage(s.read(), itemId), 1);
    }
    s.selectPlacement(null);
    assert.equal(s.placementWarning(s.read()), "");
  }
  assert.equal(s.requests.length, 1);
  assert.equal(s.read().history.length, 0);
});

test("wall drag and nudges stay attached, change storeys, undo and save one copy", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  const item = homeItem("towel");
  s.openCatalog("inventory");
  s.previewItem(item);
  s.applyHomeItem(item);
  const initial = s.read().moving;
  const { id } = initial;
  s.movePiece(0, 0, 1);
  assert.equal(s.read().moving, initial, "free rotation is disabled for mounted pieces");
  s.positionPiece({ kind: "wall", wall: "back", along: -3.6, centerY: 1.6 });
  assert.ok(s.placementWarning(s.read()), "the window must stay clear");
  assert.equal(s.commitPiece(), false);
  for (const [wall, along, expected] of [
    ["back", 4, 4.2],
    ["front", 0, -0.2],
    ["right", -5, -4.8],
    ["left", -5, -5.2],
  ]) {
    s.positionPiece({ kind: "wall", wall, along, centerY: 1.62 });
    s.nudgePiece(0.2, -0.1);
    const p = s.read().moving;
    assert.deepEqual(p, design.onWall(item.id, 0, 4, wall, expected, 1.4, id));
    assert.equal(s.placementWarning(s.read()), "");
  }
  assert.equal(s.commitPiece(), true);
  const downstairs = s.read().placements.at(-1);
  s.selectPlacement(downstairs);
  s.changeFloor(1);
  const upstairs = s.read().moving;
  assert.equal(upstairs.wall, downstairs.wall);
  assert.equal(upstairs.rotation, downstairs.rotation);
  assert.equal(upstairs.id, id);
  assert.equal(upstairs.floor, 1);
  assert.equal(s.commitPiece(), true);
  assert.equal(inStorage(s.read(), item.id), 0);
  s.undoDesign();
  assert.equal(s.read().placements.at(-1), downstairs);
  s.selectPlacement(downstairs);
  s.changeFloor(1);
  const next = [...s.data.placements, structuredClone(s.read().moving)];
  s.responses.push({ ...s.data, placements: next, revision: 4 });
  await s.finishDesign();
  assert.deepEqual(s.requests.at(-1).placements, next);
  assert.equal(s.read().editing, false);
  assert.equal(s.read().history.length, 0);
  assert.equal(s.read().saved.placements.at(-1).wall, "left");
});

test("floor taps and nudges clear invalid drops and undo protects the player's current position", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  const coffee = s.read().placements[0];
  s.selectPlacement(coffee);
  s.positionPiece(null);
  assert.equal(s.commitPiece(), false);
  s.positionPiece({ kind: "floor", x: 3.02, z: 2.82 });
  s.nudgePiece(-0.1, 0.3);
  assert.equal(s.commitPiece(), true);
  const moved = s.read().placements.at(-1);
  assert.deepEqual([moved.x, moved.z, moved.rotation], [2.9, 3.1, coffee.rotation]);
  s.useGame.setState({ playerPos: model.homeWorld([coffee.x, coffee.z]) });
  s.undoDesign();
  assert.deepEqual(s.useGame.getState().pendingTeleport, spawn);
  assert.equal(s.designChanged(s.read()), false);
});

test("each built-in keeps its single identity when rotated, moved upstairs, saved and reloaded", async () => {
  assert.equal(design.BUILTINS.length, 5);
  assert.equal(design.MAX_PLACEMENTS - design.BUILTINS.length, 50);
  for (const original of design.BUILTINS) {
    const s = setup();
    await s.loadHomeDesign();
    s.beginDesign();
    const item = homeItem(original.itemId);
    assert.equal(await s.buyHomeItem(item, createId(), 0), false);
    s.selectPlacement(original);
    s.storePiece();
    assert.equal(s.read().moving, original);
    assert.equal(s.read().history.length, 0);
    assert.equal(inStorage(s.read(), item.id), 0);
    s.changeFloor(1);
    const { x, z } = s.read().moving;
    s.movePiece(x, z, 1);
    assert.equal(s.commitPiece(), true);
    const draft = s.read().placements;
    const moved = draft.find((p) => p.id === original.id);
    assert.equal(moved.floor, 1);
    assert.equal(moved.rotation, (original.rotation + 1) % 4);
    assert.equal(draft.filter((p) => p.itemId === item.id).length, 1);
    assert.equal(placementIssue(piece(original.x, original.z), 4, draft), "", item.id);
    assert.ok(placementIssue({ ...original, id: createId() }, 4, draft));
    s.responses.push({ ...s.data, placements: draft, revision: 4 });
    await s.finishDesign();
    assert.equal(s.requests.length, 2);
    assert.equal(s.requests[1].action, "save");
    assert.deepEqual(s.read().saved.placements.at(-1), moved);
    assert.equal(s.wallet(), 500000);
  }
});

test("standing space follows all four orientations, ignores other floors and blocks either edit order", () => {
  for (const original of design.BUILTINS) {
    for (const rotation of [0, 1, 2, 3]) {
      const p = { ...original, x: 0, z: -6, floor: 1, rotation };
      assert.equal(placementIssue(p, 5, []), "");
      const spaces = design.homeAccess(p);
      assert.ok(spaces.length > 0);
      for (const [x, z] of spaces) {
        const other = piece(x, z, 1);
        assert.match(placementIssue(other, 5, [p]), /menggunakan perabot/, p.itemId);
        assert.match(placementIssue(p, 5, [other]), /menggunakan perabot/, p.itemId);
        assert.equal(placementIssue(piece(x, z, 0), 5, [p]), "");
      }
    }
  }
  const wardrobe = { ...piece(5.5, 0, 0, "wardrobe"), rotation: 1 };
  assert.match(placementIssue(wardrobe, 1, []), /menggunakan perabot/);
  assert.equal(placementIssue({ ...wardrobe, rotation: 3 }, 1, []), "");
});

test("every furnishing has a known tier and every placeable model has a rendered thumbnail", () => {
  const ids = new Set();
  for (const item of HOME_ITEMS) {
    assert.ok(!ids.has(item.id), item.id);
    ids.add(item.id);
    assert.ok(["common", "uncommon", "rare", "epic"].includes(item.tier), item.id);
    if (item.category === "furniture") assert.ok(item.section, item.id);
    if (item.size)
      assert.equal(
        readFileSync(new URL(`../src/assets/home-decor/${item.id}.webp`, import.meta.url)).toString(
          "ascii",
          8,
          12,
        ),
        "WEBP",
      );
    if (item.seats && item.access) assert.equal(item.access.length, item.seats.length);
  }
});

test(
  "game and API use the same home catalog, prices and placement rules",
  { skip: !process.env.WORLD_QA_BACKEND },
  () => {
    const frontend = new URL("../src/game/home/decor.json", import.meta.url);
    const backend = process.env.WORLD_QA_BACKEND + "/config/world-home.json";
    assert.deepEqual(
      JSON.parse(readFileSync(backend, "utf8")),
      JSON.parse(readFileSync(frontend, "utf8")),
    );
  },
);

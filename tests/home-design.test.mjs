import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import { rugPatterns } from "../src/game/home/rug-patterns.ts";
import { rugParts } from "../src/game/home/rug-parts.ts";
import { plantModels } from "../src/game/home/plant-models.ts";
import { lampFixtures } from "../src/game/home/lamp-parts.ts";
import * as finishes from "../src/game/home/finishes.ts";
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
      const desk = { ...suggestPlacement("minimal", floor, level, placed, spawn), id: "desk" };
      assert.equal(placementIssue(desk, level, placed, spawn), "");
      for (const { id, builtin, mount } of objects) {
        const others = builtin
          ? placed.filter((p) => p.itemId !== id)
          : mount === "table"
            ? [...placed, desk]
            : placed;
        const suggestion = suggestPlacement(id, floor, level, others, spawn);
        assert.equal(suggestion.floor, floor);
        assert.equal(placementIssue(suggestion, level, others, spawn), "", id);
      }
    }
  }
  assert.equal(suggestPlacement("table", 1, 3, [], spawn), null);
  const many = Array.from({ length: 60 }, (_, i) => ({
    ...piece(-11 + (i % 5), -9 + Math.floor(i / 5)),
    id: String(i),
  }));
  assert.ok(suggestPlacement("fan", 1, 5, many, spawn));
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
        const along =
          wall === "right" && !floor && level >= 4
            ? 6.5
            : side
              ? center
              : wall === "back"
                ? 4.5
                : 0;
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
    "../easyjobs/store": { loadJobs: () => requests.push({ operation: "jobs" }) },
    "./design": design,
    "./finishes": finishes,
    "./edit-view": { useEditView },
    "./model": model,
  };
  vm.runInNewContext(code, {
    exports,
    Error,
    setTimeout,
    clearTimeout,
    require: (id) => modules[id],
  });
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

test("a timed out home request keeps the layout and cannot apply a late reply", async () => {
  const s = setup();
  await s.loadHomeDesign();
  const previous = s.read().placements;
  const late = Promise.withResolvers();
  s.responses.push(late.promise);
  await s.loadHomeDesign(4, 5);
  assert.equal(s.read().busy, false);
  assert.equal(s.read().ready, false);
  assert.ok(s.read().error);
  late.resolve({ ...s.data, revision: 11 });
  await late.promise;
  assert.equal(s.read().revision, 3);
  assert.equal(s.read().placements, previous);
});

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
  assert.equal(s.read().panel, "shop");
  assert.equal(s.read().moving, null);
  assert.equal(s.read().shopSelection, null);
  assert.equal(first.x, -2);
  assert.equal(inStorage(s.read(), "lounge"), 1);
  s.previewItem(homeItem("lounge"));
  assert.equal(design.homeCart(s.read()).count, 1);
  assert.equal(s.commitPiece(), true);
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
  s.positionPiece({ kind: "wall", wall: "right", along: -3.5, centerY: 1.4 });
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

test("aquarium checkout sends just cast IDs, restores guest fish and releases the catch on removal", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  s.openCatalog("shop");
  const tank = homeItem("lautkecil");
  s.previewItem(tank);
  const displayFish = { catch1: { fishId: "koi", sizeCm: 47, tier: "Rare" } };
  s.useHomeDesign.setState({ moving: { ...s.read().moving, catchIds: ["catch1"] }, displayFish });
  assert.ok(s.commitPiece());
  const quote = s.quoteHomeCart();
  assert.equal(quote[0].expectedPrice, tank.price);
  const { pending, ...piece } = s.read().placements.at(-1);
  assert.ok(pending);
  const purchased = {
    ...s.data,
    revision: 4,
    placements: [...s.data.placements, piece],
    owned: { ...s.data.owned, lautkecil: 1 },
    displayFish,
  };
  s.responses.push(purchased);
  assert.ok(await s.checkoutHomeCart(quote));
  const order = s.requests[1];
  assert.deepEqual(order.placements.at(-1).catchIds, ["catch1"]);
  assert.equal("displayFish" in order, false);
  assert.equal(s.requests[2].operation, "jobs");
  assert.deepEqual(s.read().displayFish, displayFish);
  const guest = setup();
  guest.showGuestLayout({
    ...STARTER_LAYOUT,
    level: 4,
    placements: purchased.placements,
    displayFish,
  });
  assert.deepEqual(guest.read().displayFish, displayFish);
  guest.showGuestLayout({ ...STARTER_LAYOUT, level: 4 });
  assert.equal(guest.read().displayFish.catch1, undefined);
  s.selectPlacement(piece);
  s.storePiece();
  s.undoDesign();
  assert.deepEqual(s.read().placements.at(-1).catchIds, ["catch1"]);
  s.selectPlacement(piece);
  s.storePiece();
  s.responses.push({ ...s.data, revision: 5, owned: purchased.owned });
  await s.finishDesign();
  assert.equal(s.read().displayFish.catch1, undefined);
  assert.equal(s.requests.at(-1).operation, "jobs");
  assert.equal(
    s.requests.at(-2).placements.some((p) => p.catchIds),
    false,
  );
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
  assert.equal(s.read().panel, "shop");
  s.openCatalog(null);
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
    roomFinishes: {
      loft: { wall: "plaster", flooring: "oak" },
      west: { wall: "plaster", flooring: "oak" },
    },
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

test("a Pet House receipt accepts a newer layout outside the editor without asking for a retry", async () => {
  const s = setup();
  await s.loadHomeDesign();
  const item = homeItem("petguamint");
  s.responses.push({
    ...s.data,
    owned: { ...s.data.owned, [item.id]: 1 },
    kas: { cash: 310000, savings: 0 },
    revision: 4,
  });
  assert.equal(await s.buyHomeItem(item, createId(), item.price), true);
  assert.equal(s.read().revision, 4);
  assert.equal(s.read().conflict, false);
  assert.equal(inStorage(s.read(), item.id), 1);
  assert.equal(s.wallet(), 310000);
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

test("every carpet has a model and works beneath furnishings in either placement order", () => {
  const rugs = HOME_ITEMS.filter((item) => item.section === "rugs" || item.rug);
  assert.deepEqual(
    rugs.map((i) => i.id).sort(),
    Object.keys({ ...rugPatterns, ...rugParts }).sort(),
  );
  for (const item of rugs) {
    assert.equal(item.category, "decor");
    assert.equal(item.section, "rugs");
    assert.equal(item.mount, "floor");
    assert.equal(item.rug, true);
    const rug = { ...piece(-2, 0, 0, item.id), id: "rug", rotation: 1 };
    for (const id of ["sofa", "bed", "minimal", "kantin"]) {
      const furniture = piece(-2, 0, 0, id);
      assert.equal(placementIssue(rug, 1, [furniture]), "", item.id + " under " + id);
      assert.equal(placementIssue(furniture, 1, [rug]), "", id + " on " + item.id);
    }
    assert.match(placementIssue({ ...rug, id: "second" }, 1, [rug]), /bertumpuk/);
    assert.equal(design.blockedByPlayer(rug, model.homeWorld([-2, 0]), 1), false);
  }
});

test("a rug dragged below the bed can be rotated, reselected at its edge and removed independently", async () => {
  const s = setup({ level: 1 });
  await s.loadHomeDesign();
  s.beginDesign();
  const before = s.read().placements;
  const bed = before.find((i) => i.itemId === "bed");
  s.openCatalog("shop");
  s.previewItem(homeItem("rotanalam"));
  s.positionPiece({ kind: "floor", x: 0.2, z: -3 });
  s.movePiece(0.2, -3, 1);
  assert.equal(s.commitPiece(), true);
  const rug = s.read().placements.at(-1);
  assert.equal(rug.rotation, 1);
  assert.equal(design.homeCart(s.read()).total, 195000);
  const view = editView(1, 0, { ...viewport, x: 0, z: -3, y: 0.2, yaw: 0, pitch: 1.1, zoom: 1 });
  assert.equal(view.hit(...view.center(bed), s.read().placements), bed);
  assert.equal(view.hit(...view.point(0.2, -1.55), s.read().placements), rug);
  s.selectPlacement(rug);
  s.storePiece();
  assert.deepEqual([...s.read().placements], before);
  assert.equal(design.homeCart(s.read()).count, 0);
});

test("rugs sit below furniture, people and seat exits, but respect boundaries and each other", () => {
  const rug = { ...piece(-2, 0, 0, "seruni"), id: "rug" };
  const chair = piece(-2, 0, 0, "kantin");
  const table = piece(-2, 0, 0, "minimal");
  const atRug = model.homeWorld([-2, 0]);
  for (const item of [chair, table]) {
    assert.equal(placementIssue(rug, 1, [item], atRug), "");
    assert.equal(placementIssue(item, 1, [rug]), "");
  }
  assert.equal(design.blockedByPlayer(rug, atRug, 1), false);
  assert.equal(design.freeSeatExit(atRug, 0, 1, [rug]), true);
  assert.match(placementIssue({ ...rug, id: "other" }, 1, [rug]), /bertumpuk/);
  assert.ok(placementIssue({ ...rug, x: 3.6, z: 3.5 }, 1, []));
  assert.ok(placementIssue({ ...rug, x: 8.8, z: 1 }, 4, []));
  assert.ok(placementIssue({ ...rug, height: 1 }, 4, []));
  assert.ok(placementIssue({ ...rug, x: -5.9 }, 1, []));
  const upper = { ...rug, floor: 1, z: -6 };
  assert.equal(placementIssue(upper, 5, [{ ...upper, id: "b", floor: 0 }]), "");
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

test("tabletop devices need real usable space and cannot float, stack, or cross floors", () => {
  const desk = { ...piece(-2, 0, 0, "minimal"), id: "desk" };
  const stand = { ...desk, itemId: "sonora" };
  const small = { ...desk, itemId: "coffee" };
  const monitor = suggestPlacement("layar24", 0, 4, [desk], spawn);
  assert.equal(monitor.tableId, desk.id);
  near(monitor.height, 0.778);
  assert.equal(placementIssue(monitor, 4, [desk]), "");
  for (const invalid of [
    { x: -1.25 },
    { height: 0.3 },
    { tableId: "missing" },
    { rotation: 1, z: 0.3 },
    { floor: 1 },
    { wall: "right" },
    { itemId: "fan" },
    { itemId: "acsejuk" },
  ])
    assert.ok(placementIssue({ ...monitor, ...invalid }, 4, [desk]));
  assert.ok(placementIssue(monitor, 4, [{ ...desk, itemId: "sofa" }]));
  assert.ok(placementIssue(monitor, 4, [desk, { ...monitor, id: "duplicate" }]));
  assert.ok(placementIssue({ ...desk, tableId: desk.id }, 4, []));
  assert.equal(suggestPlacement("tvmewah", 0, 4, [small], spawn), null);
  assert.equal(design.tableFitsItem(homeItem("coffee"), homeItem("tvmewah")), false);
  const tv = suggestPlacement("tvmewah", 0, 4, [stand], spawn);
  assert.equal(tv.height, 0.346);
  assert.equal(placementIssue(tv, 4, [stand]), "");
  assert.equal(placementIssue(stand, 4, [tv]), "");
  assert.ok(placementIssue({ ...tv, x: -1.8 }, 4, [stand]), "stay between the speakers");
  for (const item of HOME_ITEMS.filter((i) => i.mount === "table")) {
    if (item.category === "electronics") assert.ok(item.device, item.id);
    assert.equal(suggestPlacement(item.id, 0, 4, [], spawn), null);
    assert.ok(placementIssue({ ...desk, itemId: item.id }, 4, []), item.id);
    assert.ok(placementIssue(design.onWall(item.id, 0, 4, "right", 0, 1), 4, []), item.id);
  }
});

test("a shifted, rotated desk is picked at tabletop height, including on a mezzanine", () => {
  for (const floor of [0, 1])
    for (const rotation of [0, 1, 2, 3]) {
      const desk = { ...piece(-2, floor ? -6 : 0, floor, "pustaka"), id: "desk", rotation };
      const monitor = suggestPlacement("layar27", floor, 5, [desk], spawn);
      assert.equal(monitor.tableId, desk.id);
      const frame = {
        ...viewport,
        x: monitor.x,
        z: monitor.z,
        y: 1.08,
        yaw: 0.31,
        pitch: 0.6,
        zoom: 1.45,
      };
      const v = editView(5, floor, frame);
      const projected = v.point(monitor.x, monitor.z, monitor.height);
      const hit = v.surface(...projected, [desk]);
      assert.equal(hit.kind, "table");
      assert.equal(hit.tableId, desk.id);
      near(hit.x, monitor.x);
      near(hit.z, monitor.z);
      assert.equal(v.hit(...v.center(monitor), [desk, monitor]), monitor);
      assert.equal(v.hit(...v.center(monitor), [monitor, desk]), monitor);
      assert.equal(v.surface(...projected, [{ ...desk, floor: 1 - floor }]), null);
    }
});

test("turning, moving upstairs, storing and undoing a table keeps devices attached", async () => {
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  s.openCatalog("shop");
  s.previewItem(homeItem("telkantor"));
  const desk = s.read().placements.find((p) => p.itemId === "coffee");
  const device = s.read().moving;
  assert.equal(device.tableId, desk.id);
  s.positionPiece({ kind: "floor", x: 0, z: 0 });
  assert.equal(s.commitPiece(), false);
  s.positionPiece({ kind: "table", tableId: desk.id, x: desk.x, z: desk.z + 0.1 });
  assert.equal(s.commitPiece(), true);
  s.selectPlacement(desk);
  s.movePiece(-2, 0, 1);
  assert.equal(s.commitPiece(), true);
  const byId = (id) => s.read().placements.find((p) => p.id === id);
  const moved = byId(device.id);
  near(moved.x, -1.9);
  near(moved.z, 0);
  assert.equal(moved.rotation, (device.rotation + 1) % 4);
  assert.equal(moved.pending, true);
  s.selectPlacement(byId(desk.id));
  s.changeFloor(1);
  assert.equal(s.commitPiece(), true);
  assert.equal(byId(device.id).floor, 1);
  near(byId(device.id).x, byId(desk.id).x + 0.1);
  s.selectPlacement(byId(desk.id));
  s.storePiece();
  assert.equal(byId(device.id), undefined);
  assert.equal(design.homeCart(s.read()).count, 0);
  assert.equal(inStorage(s.read(), desk.itemId), 1);
  s.undoDesign();
  assert.equal(byId(device.id).tableId, desk.id);
  assert.equal(design.homeCart(s.read()).count, 1);
});

test("shop and inventory share table targets, cart removal does not charge or lose devices", async () => {
  const s = setup();
  s.data.owned.layar24 = 1;
  await s.loadHomeDesign();
  s.beginDesign();
  s.openCatalog("shop");
  s.previewItem(homeItem("minimal"));
  const table = s.read().moving;
  assert.equal(s.commitPiece(), true);
  s.openCatalog("inventory");
  s.previewItem(homeItem("layar24"));
  s.applyHomeItem(homeItem("layar24"));
  assert.equal(s.read().moving.tableId, table.id, "preview starts on the nearby table");
  s.nextTable();
  assert.notEqual(s.read().moving.tableId, table.id);
  s.nextTable();
  assert.equal(s.read().moving.tableId, table.id);
  assert.equal(s.commitPiece(), true);
  assert.equal(inStorage(s.read(), "layar24"), 0);
  s.openCatalog("shop");
  s.previewItem(homeItem("telkantor"));
  assert.equal(s.read().moving.tableId, table.id);
  assert.equal(s.commitPiece(), true);
  assert.equal(design.homeCart(s.read()).total, 188000);
  s.removeFromCart("minimal");
  assert.equal(inStorage(s.read(), "layar24"), 1);
  assert.equal(design.homeCart(s.read()).count, 0);
  assert.ok(s.read().placements.every((p) => !p.tableId));
  s.undoDesign();
  assert.equal(design.homeCart(s.read()).count, 2);
  const quote = s.quoteHomeCart();
  assert.equal(await s.checkoutHomeCart(quote), true);
  const saved = s.requests.at(-1).placements;
  assert.equal(saved.filter((p) => p.tableId === table.id).length, 2);
  assert.ok(saved.every((p) => !("pending" in p)));
});

test("kitchen floor units and countertop pieces respect their supports on all four sides", () => {
  const kitchen = HOME_ITEMS.filter((i) => i.section === "kitchen");
  const countertop = kitchen.filter((i) => i.mount === "table").map((i) => i.id);
  assert.deepEqual(countertop, ["showkue"]);
  const surfaces = kitchen.filter((i) => i.tabletop);
  for (const id of [
    "restodua",
    "restosatu",
    "mejaroti",
    "bakresto",
    "mejamocha",
    "mejamewah",
    "provmint",
  ])
    assert.ok(
      surfaces.some((t) => t.id === id),
      id,
    );
  for (const i of kitchen) {
    assert.equal(i.mount, i.id === "showkue" ? "table" : i.id === "sink" ? "wall" : "floor", i.id);
    if (i.mount === "wall") continue;
    assert.equal(!!placementIssue(piece(-2, 0, 0, i.id), 5, []), i.mount === "table", i.id);
    if (i.mount !== "table")
      assert.ok(placementIssue({ ...piece(-2, 0, 0, i.id), tableId: "x", height: 0.92 }, 5, []));
  }
  for (const id of [...countertop, "telkantor"]) {
    assert.equal(suggestPlacement(id, 0, 5, [], spawn), null);
    for (const t of surfaces)
      for (const rotation of [0, 1, 2, 3]) {
        const table = { ...piece(-2, 0, 0, t.id), rotation };
        const chosen = suggestPlacement(id, 0, 5, [table], spawn);
        assert.equal(!!chosen, design.tableFitsItem(t, homeItem(id)), id + " at " + t.id);
        if (!chosen) continue;
        assert.equal(chosen.tableId, table.id);
        assert.equal(placementIssue(chosen, 5, [table]), "");
        const moved = { ...table, rotation: (rotation + 1) % 4, z: 0.7 };
        const [, result] = design.moveTableContents(moved, [table, chosen]);
        assert.equal(placementIssue(result, 5, [moved]), "");
        if (t.id === "bakresto") {
          // Reflect the dry side through the centre of the unit to try the basin.
          assert.ok(
            placementIssue({ ...chosen, x: 2 * table.x - chosen.x, z: 2 * table.z - chosen.z }, 5, [
              table,
            ]),
          );
        }
      }
  }
  assert.equal(design.tableFitsItem(homeItem("restosatu"), homeItem("showkue")), false);
  assert.equal(design.tableFitsItem(homeItem("mejaroti"), homeItem("showkue")), true);
});

test("plants and lights fit only their intended supports and powered parts stay separate", () => {
  const plants = HOME_ITEMS.filter((item) => item.section === "plants");
  assert.deepEqual(
    plants.map((i) => i.id).sort(),
    [...Object.keys(plantModels), "potlampuhitam", "palm", "vase"].sort(),
  );
  for (const [mount, count] of Object.entries({ floor: 59, wall: 6, table: 23 }))
    assert.equal(plants.filter((item) => item.mount === mount).length, count);
  for (const id of ["palm", "vase"]) assert.equal(homeItem(id).starter, 1);
  assert.equal(homeItem("potlampuhitam").device, "lamp");
  const lights = HOME_ITEMS.filter((item) => item.section === "lighting");
  for (const [mount, count] of Object.entries({ floor: 29, wall: 10, table: 15 }))
    assert.equal(lights.filter((item) => item.mount === mount).length, count);
  assert.deepEqual(
    Object.keys(lampFixtures).sort(),
    [...lights, homeItem("potlampuhitam")]
      .map((i) => i.id)
      .filter((id) => id !== "lamp")
      .sort(),
  );
  const desk = { ...piece(-2, 0, 0, "minimal"), id: "desk" };
  for (const item of [...lights, ...plants]) {
    const { id, mount } = item;
    assert.equal(item.category, "decor", id);
    if (item.section === "lighting") assert.equal(item.device, "lamp", id);
    const standing = piece(-2, 0, 0, id);
    const hanging = design.onWall(id, 0, 1, "right", 0, item.mountHeight ?? 1);
    const onDesk = { ...standing, tableId: desk.id, height: 0.778 };
    assert.equal(placementIssue(standing, 1, []) === "", mount === "floor", id);
    assert.equal(placementIssue(hanging, 1, []) === "", mount === "wall", id);
    assert.equal(placementIssue(onDesk, 1, [desk]) === "", mount === "table", id);
    if (mount === "table") {
      const p = suggestPlacement(id, 0, 1, [desk], spawn);
      assert.equal(p.tableId, desk.id, id);
      assert.equal(p.height, 0.778, id);
      assert.ok(placementIssue(onDesk, 1, []), id);
    }
    if (mount === "wall") assert.ok(placementIssue({ ...hanging, x: hanging.x - 0.3 }, 1, []), id);
    if (id === "lamp" || item.device !== "lamp") continue;
    const fixture = lampFixtures[id];
    assert.ok(fixture.body.length && fixture.glass.length, id);
    if (fixture.effects.motion === "fire") assert.deepEqual(fixture.body, fixture.parts, id);
    else assert.equal(fixture.parts.length, fixture.body.length + fixture.glass.length, id);
    assert.ok(fixture.source.every(Number.isFinite), id);
    assert.ok((fixture.effects.beams?.length ?? 0) <= 4, id);
  }
});

test("bathroom fixtures require the correct surface and leave vertical space for the mirror", () => {
  const bathroom = HOME_ITEMS.filter((item) => item.section === "bathroom");
  assert.equal(bathroom.length, 28);
  const wallItems = new Set([
    "basinsantorini",
    "sponsmandi",
    "sabunmandi",
    "sampomandi",
    "handuksantorini",
    "handukputri",
    "gantisu",
    "rakcermin",
    "gaunmandi",
    "rakhandukbesi",
    "urinoir",
  ]);
  for (const item of bathroom) {
    const wall = wallItems.has(item.id);
    assert.equal(item.mount, wall ? "wall" : "floor", item.id);
    const standing = piece(-2, 0, 0, item.id);
    const hanging = design.onWall(item.id, 0, 1, "right", 0, item.mountHeight ?? 1);
    assert.equal(placementIssue(wall ? hanging : standing, 1, []), "", item.id);
    assert.ok(placementIssue(wall ? standing : hanging, 1, []), item.id);
    assert.ok(placementIssue({ ...standing, tableId: "desk", height: 0.8 }, 1, []), item.id);
    if (wall) assert.ok(placementIssue({ ...hanging, x: hanging.x - 0.3 }, 1, []), item.id);
  }
  const sink = { ...piece(5.54, 0, 0, "basinpink"), rotation: 3 };
  const mirror = design.onWall("rakcermin", 0, 1, "right", 0, 1.3);
  assert.equal(placementIssue(mirror, 1, [sink]), "");
  assert.equal(placementIssue(sink, 1, [mirror]), "");
  assert.ok(placementIssue({ ...mirror, height: 0.9 }, 1, [sink]));
  for (const id of ["kloset", "klosetbaja"]) {
    const bowl = piece(-2, 0, 0, id);
    assert.deepEqual(homeItem(id).seats, [0]);
    assert.ok(placementIssue({ ...piece(-2, 1, 0, "cucirotan"), id: "bin" }, 1, [bowl]));
  }
});

test("kitchen appliances use a real counter or stand on the floor, including rotated vintage counters", () => {
  const appliances = HOME_ITEMS.filter((i) => i.section === "appliances");
  const surfaces = appliances.filter((i) => i.tabletop);
  assert.equal(surfaces.length, 4);
  assert.equal(appliances.filter((i) => i.mount === "table").length, 15);
  assert.equal(appliances.filter((i) => i.mount === "floor").length, 38);
  const desk = { ...piece(2, 0, 0, "minimal"), id: "desk" };
  for (const item of appliances) {
    assert.ok(design.isKitchenItem(item));
    assert.equal(!!item.device, !item.tabletop, item.id);
    const tabletop = ["icecream", "coffee", "water", "warmer", "toaster", "microwave"].includes(
      item.device,
    );
    assert.equal(item.mount, tabletop ? "table" : "floor", item.id);
    const p = piece(-2, 0, 0, item.id);
    if (!tabletop) {
      assert.equal(placementIssue(p, 1, []), "", item.id);
      assert.ok(placementIssue({ ...p, tableId: desk.id, height: 0.778 }, 1, [desk]), item.id);
      continue;
    }
    assert.equal(suggestPlacement(item.id, 0, 1, [], spawn), null, item.id);
    for (const rotation of [0, 1, 2, 3]) {
      const counter = { ...piece(-2, 0, 0, surfaces[rotation].id), rotation };
      const chosen = suggestPlacement(item.id, 0, 1, [desk, counter], spawn);
      assert.equal(chosen?.tableId, counter.id, item.id);
      near(chosen.height, 0.92);
      assert.equal(placementIssue(chosen, 1, [counter]), "", item.id);
      const next = { ...counter, floor: 1, z: -6, rotation: (rotation + 1) % 4 };
      const [, moved] = design.moveTableContents(next, [counter, chosen]);
      assert.equal(moved.floor, 1);
      assert.equal(placementIssue(moved, 5, [next]), "", item.id);
    }
  }
  const counter = piece(-2, 0, 0, "mejavintbiru");
  const toaster = suggestPlacement("toasttoska", 0, 1, [counter], spawn);
  assert.ok(placementIssue({ ...toaster, z: -0.24 }, 1, [counter]), "avoid the raised rear trim");
  assert.equal(placementIssue({ ...toaster, z: 0.24 }, 1, [counter]), "");
});

test("the restaurant prep stations count kitchenware and electronics together, freeing a slot on removal", async () => {
  const one = piece(-2, 0, 0, "restosatu");
  const phone = { ...suggestPlacement("telkantor", 0, 5, [one], spawn), id: "phone", x: -2.23 };
  const other = { ...phone, id: "other", itemId: "panelmini", x: -1.79 };
  assert.equal(placementIssue(other, 5, [one]), "");
  assert.match(placementIssue(other, 5, [one, phone]), /Slot/);
  assert.equal(placementIssue(phone, 5, [one, phone]), "");
  assert.equal(suggestPlacement("panelmini", 0, 5, [one, phone], spawn), null);
  const s = setup({ placements: design.BUILTINS });
  await s.loadHomeDesign();
  s.beginDesign();
  s.openCatalog("shop");
  for (const id of ["restodua", "showkue", "telkantor"]) {
    s.previewItem(homeItem(id));
    assert.equal(s.commitPiece(), true);
  }
  const [counter, display, device] = s.read().placements.slice(-3);
  assert.equal(display.tableId, counter.id);
  assert.equal(device.tableId, counter.id);
  assert.equal(suggestPlacement("panelmini", 0, 4, s.read().placements, spawn), null);
  s.removeFromCart("telkantor");
  s.previewItem(homeItem("panelmini"));
  assert.equal(s.read().moving.tableId, counter.id);
  assert.ok(s.commitPiece());
  assert.equal(design.homeCart(s.read()).total, 478000);
  s.selectPlacement(counter);
  s.storePiece();
  assert.equal(design.homeCart(s.read()).count, 0);
  s.undoDesign();
  assert.equal(design.homeCart(s.read()).count, 3);
});

test("DIY separates walk-through floor doors from wall windows, never tabletops", () => {
  const openings = HOME_ITEMS.filter((i) => i.category === "diy" && i.section === "openings");
  assert.equal(openings.length, 32);
  assert.equal(openings.filter((i) => i.doorWidth).length, 12);
  for (const item of openings) {
    const { id, doorWidth } = item;
    assert.equal(item.section, "openings");
    assert.equal(item.mount, doorWidth ? "floor" : "wall", id);
    const floor = piece(-2, 0, 0, id);
    const wall = design.onWall(id, 0, 1, "right", 0, item.mountHeight ?? 0.8);
    assert.equal(placementIssue(floor, 1, []) === "", !!doorWidth, id);
    assert.equal(placementIssue(wall, 1, []) === "", !doorWidth, id);
    assert.ok(placementIssue({ ...floor, tableId: "desk", height: 0.8 }, 1, []), id);
    if (doorWidth) {
      const chair = { ...piece(-2, 1, 0, "kantin"), id: "b" };
      assert.ok(placementIssue(chair, 1, [floor]), id);
      assert.ok(placementIssue(floor, 1, [chair]), id);
    } else assert.ok(placementIssue({ ...wall, x: wall.x - 0.2 }, 1, []), id);
  }
});

test("only fitted, aligned doors can occupy the upper room thresholds", async () => {
  for (const level of [4, 5]) {
    const left = piece(-7.4, -4.8, 1, "pintunatural");
    assert.equal(placementIssue(left, level, []), "");
    assert.equal(placementIssue({ ...left, rotation: 2 }, level, []), "");
    for (const change of [
      { x: -7.5 },
      { z: -4.7 },
      { rotation: 1 },
      { itemId: "gerbangdino" },
      { itemId: "vase" },
    ])
      assert.ok(placementIssue({ ...left, ...change }, level, []));
    assert.ok(placementIssue({ ...left, id: "extra" }, level, [left]));
    const second = suggestPlacement("pintupastel", 1, level, [left], spawn);
    assert.equal(!!design.atRoomDoor(second, level), level === 5);
    if (level === 5) assert.equal(second.x, 7.4);
  }
  const s = setup({ level: 5 });
  await s.loadHomeDesign();
  s.beginDesign();
  s.changeFloor(1);
  s.openCatalog("shop");
  s.previewItem(homeItem("pintunatural"));
  assert.equal(s.read().moving.x, -7.4);
  s.movePiece(-7.4, -4.8, 1);
  assert.equal(s.read().moving.rotation, 2);
  s.positionPiece({ kind: "floor", x: 7.22, z: -4.52 });
  const door = s.read().moving;
  assert.deepEqual([door.x, door.z, door.rotation], [7.4, -4.8, 2]);
  assert.equal(s.commitPiece(), true);
  s.previewItem(homeItem("jendelapatri"));
  s.positionPiece({ kind: "floor", x: 0, z: -6 });
  assert.equal(s.commitPiece(), false);
  s.positionPiece({ kind: "wall", wall: "right", along: -7, centerY: 2 });
  assert.equal(s.commitPiece(), true);
  assert.equal(s.read().placements.at(-1).wall, "right");
});

test("DIY partitions join edge to edge on the floor and keep openings clear", () => {
  const screens = HOME_ITEMS.filter((i) => i.section === "partitions");
  assert.equal(screens.length, 106);
  assert.equal(new Set(screens.map((i) => i.id)).size, 106);
  assert.equal(screens.filter((i) => i.passageWidth).length, 23);
  assert.equal(screens.filter((i) => i.swing).length, 13);
  for (const { id, category, mount, passageWidth, doorWidth, swing } of screens) {
    assert.equal(category, "diy");
    assert.equal(mount, "floor");
    assert.equal(doorWidth, undefined, id);
    if (swing) assert.ok(passageWidth, id);
    const floor = piece(-2, 0, 0, id);
    assert.equal(placementIssue(floor, 1, []), "", id);
    assert.ok(placementIssue({ ...floor, wall: "back", height: 1 }, 1, []), id);
    assert.ok(placementIssue({ ...floor, tableId: "desk", height: 0.8 }, 1, []), id);
    if (passageWidth)
      for (const z of [-0.7, 0.7]) {
        const chair = { ...piece(-2, z, 0, "kantin"), id: "b" };
        assert.ok(placementIssue(floor, 1, [chair]), id);
        assert.ok(placementIssue(chair, 1, [floor]), id);
      }
  }
  const left = piece(-1.2, 0, 0, "sekatpoligonpink");
  const right = { ...piece(1.2, 0, 0, "sekatputih"), id: "b" };
  assert.equal(placementIssue(left, 1, [right]), "");
  assert.ok(placementIssue({ ...right, x: 1 }, 1, [left]));
});

test("catalogue targets the current corner and can move a placed piece without buying it again", async (t) => {
  const old = useEditView.getState();
  t.after(() => useEditView.setState(old));
  const s = setup();
  await s.loadHomeDesign();
  s.beginDesign();
  useEditView.setState({ x: 6.2, z: -4.7, yaw: -Math.PI / 2 });
  s.openCatalog("shop");
  s.previewItem(homeItem("kantin"));
  const chair = s.read().moving;
  assert.deepEqual([chair.x, chair.z], [6.2, -4.7]);
  assert.equal(s.commitPiece(), true);
  s.selectPlacement(chair, "shop");
  s.movePiece(5, -4);
  assert.equal(s.commitPiece(), false, "keep the stairs clear while shopping");
  s.movePiece(6.7, -4);
  assert.equal(s.commitPiece(), true);
  assert.equal(s.read().panel, "shop");
  assert.equal(design.homeCart(s.read()).count, 1);
  const placed = s.read().placements.find((p) => p.id === chair.id);
  assert.equal(placed.x, 6.7);
  const bed = s.read().placements.find((p) => p.itemId === "bed");
  s.selectPlacement(bed, "shop");
  s.movePiece(0.4, bed.z);
  assert.equal(s.commitPiece(), true);
  assert.equal(s.read().panel, "shop");
  assert.equal(design.homeCart(s.read()).count, 1);
  assert.equal(s.read().placements.filter((p) => p.id === bed.id).length, 1);
  s.previewItem(homeItem("towel"));
  assert.equal(s.read().moving.wall, "right");
  assert.equal(s.read().moving.z, -4.7);
});

test("both sides of loft partitions can be targeted and block selection through plaster", (t) => {
  const old = useEditView.getState();
  t.after(() => useEditView.setState(old));
  useEditView.setState(viewport);
  for (const [level, wing, sign] of [
    [4, "west", -1],
    [5, "east", 1],
  ]) {
    for (const [direction, along, plane] of [
      ["left", -6.6, 5.7 * sign + 0.1],
      ["right", -6.6, 5.7 * sign - 0.1],
      ["back", 9 * sign, -4.7],
      ["front", 9 * sign, -4.9],
    ]) {
      const wall = wing + "-" + direction;
      const mount = design.onWall("towel", 1, level, wall, along, 1.1);
      assert.equal(placementIssue(mount, level, []), "", wall);
      assert.ok(placementIssue({ ...mount, floor: 0 }, level, []));
      assert.ok(placementIssue({ ...mount, rotation: (mount.rotation + 2) % 4 }, level, []));
      focusItem(mount);
      const view = editView(level, 1);
      const point =
        mount.rotation % 2 ? view.point(plane, along, 1.4) : view.point(along, plane, 1.4);
      const hit = view.surface(...point);
      assert.equal(hit?.wall, wall);
      near(hit.along, along);
      assert.equal(view.hit(...view.center(mount), [mount]), mount);
      const hidden = {
        ...mount,
        x: mount.rotation % 2 ? 2 * sign * 5.7 - mount.x : mount.x,
        z: mount.rotation % 2 ? mount.z : -9.6 - mount.z,
      };
      assert.equal(view.hit(...view.center(hidden), [hidden]), undefined);
    }
  }
  assert.ok(placementIssue(design.onWall("towel", 1, 4, "east-left", -6.6, 1.1), 4, []));
  assert.ok(placementIssue(design.onWall("towel", 1, 4, "west-back", -7.4, 1.1), 4, []));
  assert.ok(placementIssue(design.onWall("towel", 1, 4, "west-back", -9, 2), 4, []));
  const rack = suggestPlacement("towel", 1, 4, [], spawn, 0, {
    x: -4.9,
    z: -6.7,
    yaw: Math.PI / 2,
  });
  assert.equal(rack.wall, "west-left");
});

test("finishes preview independently, unlock once per motif and undo by room", async () => {
  const s = setup({ level: 5 });
  await s.loadHomeDesign();
  s.beginDesign();
  placeFromShop(s, "vinylpath");
  s.selectFinishRoom("west");
  s.previewItem(homeItem("vinylpuzzle"));
  assert.equal(s.read().roomFinishes.west.flooring, "oak");
  s.applyShopFinish();
  placeFromShop(s, "sage");
  s.selectFinishRoom("east");
  placeFromShop(s, "vinylpuzzle");
  assert.equal(design.homeCart(s.read()).total, 345000);
  assert.equal(s.read().roomFinishes.loft.flooring, "oak");
  assert.equal(s.read().roomFinishes.west.wall, "sage");
  assert.equal(s.read().roomFinishes.east.wall, "plaster");
  s.removeFromCart("vinylpuzzle");
  assert.equal(s.read().roomFinishes.west.flooring, "oak");
  assert.equal(s.read().roomFinishes.east.flooring, "oak");
  assert.equal(s.read().flooring, "vinylpath");
  s.undoDesign();
  assert.equal(s.read().roomFinishes.east.flooring, "vinylpuzzle");
  s.stopDesign();
  assert.equal(s.read().roomFinishes.west.wall, "plaster");
  assert.equal(s.read().flooring, "oak");
});

test("aiming at the staircase selects its solid side or the tall wall above it", () => {
  for (const level of [4, 5]) {
    const view = editView(level, 0, {
      ...viewport,
      x: 5,
      z: 0,
      y: 2.3,
      yaw: -Math.PI / 2,
      pitch: 0,
      zoom: 1.4,
    });
    const hit = view.surface(...view.point(7.75, -1, 1.6));
    assert.equal(hit.wall, "stairs");
    near(hit.centerY, 1.6);
    const high = view.surface(...view.point(model.homeRoom(level).w / 2, 0, 5.6));
    assert.equal(high.wall, "right");
    near(high.centerY, 5.6);
  }
});

test("floor taps near the wall keep the nearest fitting grid position on either floor", async () => {
  for (const floor of [0, 1]) {
    const s = setup({ level: 4 });
    await s.loadHomeDesign();
    s.beginDesign();
    s.changeFloor(floor);
    s.openCatalog("shop");
    s.previewItem(homeItem("vase"));
    s.positionPiece({ kind: "floor", x: -9.66, z: -6.8 });
    assert.equal(s.read().moving.x, -9.6);
    assert.equal(s.read().moving.floor, floor);
    assert.equal(s.commitPiece(), true);
    s.previewItem(homeItem("vase"));
    s.positionPiece({ kind: "floor", x: -9.6, z: -6.8 });
    assert.equal(s.commitPiece(), false);
  }
});

import assert from "node:assert/strict";
import test from "node:test";
import { AMBIENT_FLEET, rareCar } from "../src/game/traffic/fleet.ts";
import { CITY_ROUTES, isPatrol } from "../src/game/traffic/city-routes.ts";
import { tollCars } from "../src/game/bromo/toll-cars.ts";

const cars = CITY_ROUTES.flatMap((r) => r.cars).filter((c) => !isPatrol(c.id));

test("city and toll traffic are everyday cars, mostly Mazdas", () => {
  const everyday = new Set(["baja-ev", "family-mpv", "city-car", "sedan", "angkot"]);
  for (const kind of [
    ...cars.map((c) => c.variant),
    ...AMBIENT_FLEET.map((c) => c.variant),
    ...tollCars.map((c) => c.kind),
  ])
    assert.ok(everyday.has(kind), kind);
  const count = (kind) => cars.filter((c) => c.variant === kind).length;
  for (const kind of everyday) if (kind !== "baja-ev") assert.ok(count("baja-ev") > count(kind));
  assert.ok(count("sedan") < cars.length * 0.16);
  assert.ok(new Set(cars.filter((c) => c.variant === "baja-ev").map((c) => c.color)).size >= 4);
});

test("a dream car is rare, moves every hour and is the same for every player", () => {
  const hour = 3_600_000,
    start = Date.UTC(2026, 11, 25);
  const seen = Array.from({ length: 500 }, (_, h) =>
    cars.filter((c) => rareCar(c.id, start + h * hour)),
  );
  const firstHour = seen.findIndex((group) => group.length);
  const { id } = seen[firstHour][0];
  const now = start + firstHour * hour;
  const special = rareCar(id, now);
  assert.equal(rareCar(id, now + hour, { rare: special.variant }), special);
  assert.equal(rareCar(id, now, {}), undefined, "the host kept the ordinary car");
  const average = seen.flat().length / seen.length;
  assert.ok(average > 1 && average < 3.5, `${average} in the city at once`);
  assert.ok(new Set(seen.flat().map((c) => c.id)).size > cars.length * 0.8);
  const models = seen.flatMap((list, h) =>
    list.map((c) => rareCar(c.id, start + h * hour).variant),
  );
  assert.deepEqual([...new Set(models)].sort(), ["cung-rx7", "cung-supra", "sport"]);
  for (const c of cars) assert.equal(rareCar(c.id, start), rareCar(c.id, start + hour - 1));
});

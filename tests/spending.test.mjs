import test from "node:test";
import assert from "node:assert/strict";
import { showDebits, useSpending } from "../src/state/spending.ts";

test("one payment can cover multiple journal reasons without repeating the total", () => {
  useSpending.setState({ pending: [] });
  showDebits("cash", 64500, "RESTOCK=60000&KIRIM=4500");
  showDebits("savings", 3500, "BUS=3500");
  assert.deepEqual(useSpending.getState().pending, [
    { wallet: "cash", amount: 60000, reason: "Grosir" },
    { wallet: "cash", amount: 4500, reason: "Ongkir grosir" },
    { wallet: "savings", amount: 3500, reason: "Ongkos bus" },
  ]);
});
test("an incomplete breakdown never guesses a fine or changes the confirmed total", () => {
  useSpending.setState({ pending: [] });
  showDebits("cash", 64500, "RESTOCK=60000");
  showDebits("cash", 0);
  const receipts = useSpending.getState().pending;
  assert.equal(receipts.length, 1);
  assert.equal(receipts[0].amount, 64500);
  assert.match(receipts[0].reason, /Catatan kas/);
});

test("decor purchases show the cash or savings receipt once for the whole order", () => {
  for (const wallet of ["cash", "savings"]) {
    useSpending.setState({ pending: [] });
    showDebits(wallet, 76000, "HOME_DECOR=76000");
    assert.deepEqual(useSpending.getState().pending, [
      { wallet, amount: 76000, reason: "Belanja perabot rumah" },
    ]);
  }
});

import assert from "node:assert/strict";
import test from "node:test";
import { funnelSource } from "../src/lib/funnel.ts";

const visit = (search, saved) => {
  globalThis.location = { search };
  globalThis.localStorage = { getItem: () => (saved ? JSON.stringify(saved) : null) };
  return funnelSource();
};

test("a new account carries the first link source, or direct", () => {
  assert.equal(visit("?src=Threads"), "threads");
  assert.equal(visit(""), "direct");
  assert.equal(visit("?src=<script>"), "direct");
  assert.equal(visit("?src=tiktok", { source: "threads-post" }), "threads-post");
  globalThis.localStorage = {
    getItem() {
      throw new Error("blocked");
    },
  };
  // Storage blocked: the link in the address bar still counts.
  assert.equal(funnelSource(), "tiktok");
});

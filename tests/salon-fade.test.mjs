import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, ShaderLib } from "three";
import { salonHair } from "../src/game/avatar/salon/index.ts";

function mount(t, skin) {
  const head = new Group(),
    hair = salonHair(head);
  t.after(() => hair.dispose());
  const apply = (id, color = skin) => hair.apply("salon-" + id, false, "#fbcb86", false, color);
  const mesh = () => head.children[0].children[0];
  return { apply, mesh, hair };
}
function shaderSkin(material) {
  const shader = {
    ...ShaderLib[material.isMeshLambertMaterial ? "lambert" : "standard"],
    uniforms: {},
  };
  material.onBeforeCompile(shader);
  return shader.uniforms.skinTint.value;
}
test("skin fades stay local when two rigs reuse a cut and change tiers", (t) => {
  const a = mount(t, "#ffdab6"),
    b = mount(t, "#603927");
  for (const tier of ["HIGH", "MEDIUM", "LOW", "HIGH"]) {
    a.hair.setTier(tier);
    b.hair.setTier(tier);
    for (const style of ["peak", "hedgehog", "cornrows"]) {
      a.apply(style);
      b.apply(style);
      const { geometry, material } = a.mesh();
      assert.equal(geometry, b.mesh().geometry);
      assert.notEqual(material, b.mesh().material);
      const shade = shaderSkin(material);
      assert.equal(shade.getHex(), 0xffdab6);
      assert.equal(shaderSkin(b.mesh().material).getHex(), 0x603927);
      a.apply(style, "#c37e56");
      assert.equal(geometry, a.mesh().geometry);
      assert.equal(shade.getHex(), 0xc37e56);
      assert.equal(shaderSkin(b.mesh().material).getHex(), 0x603927);
      const axis = geometry.attributes.hairAxis;
      const w = Array.from({ length: axis.count }, (_, i) => axis.getW(i));
      assert.ok(w.some((x) => x > 0 && x < 0.33));
      assert.ok(w.some((x) => x > 0.38 && x < 0.86));
      assert.ok(w.some((x) => x > 0.97));
    }
  }
});
test("no triangle interpolates between the skin fade and an accent stripe", (t) => {
  const a = mount(t, "#603927");
  for (const id of ["oasis", "lilac", "veil", "bara-pendek", "surya"]) {
    a.apply(id);
    for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
      a.hair.setTier(tier);
      const {
        index,
        attributes: { hairAxis: axis },
      } = a.mesh().geometry;
      for (let i = 0; i < index.count; i += 3) {
        const ws = [0, 1, 2].map((j) => axis.getW(index.getX(i + j)));
        assert.ok(Math.min(...ws) > 0 || Math.max(...ws) <= 0, id + " " + tier);
      }
    }
  }
});

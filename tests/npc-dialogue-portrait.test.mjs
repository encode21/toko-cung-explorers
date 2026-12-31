import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";
import { NPC_CONFIG } from "../src/game/npc/population.ts";
import { STORIES, storyChapter } from "../src/game/npc/stories.ts";
import { NPC_AVATARS, npcExplorerLook } from "../src/identity/characters.ts";
import { QUEST_GIVERS } from "../src/game/npc/quest-marker.ts";
import { npcAppearance } from "../src/ui/dialogue/npc-appearance.ts";

// Inspect the actual portrait element without starting WebGL or the game network.
const source = readFileSync(
  new URL("../src/ui/dialogue/NpcDialoguePortrait.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const modules = {
  "@/game/jsx/jsx-runtime": jsx,
  "@react-three/fiber": { Canvas: "canvas" },
  "@/game/avatar/BaseAvatarV2": { BaseAvatarV2: "base" },
  "@/game/avatar/ExplorerAvatar": { ExplorerAvatar: "explorer" },
};
const exports = {};
new Function("require", "exports", outputText)((name) => modules[name], exports);
const portrait = (props) =>
  exports.default(props).props.children.find((child) => child.props.avatar);

test("all 15 story portraits use the same Explorer model and appearance as the nearby NPC", () => {
  assert.equal(Object.keys(STORIES).length, 15);
  for (const [id, story] of Object.entries(STORIES)) {
    const resident = NPC_CONFIG.find((npc) => npc.id === id);
    const preset = id === "gang-neighbor-c" ? "npc-salma" : (resident.avatarId ?? id);
    const world = npcExplorerLook(preset) ?? NPC_AVATARS[preset];
    for (const script of [story, ...[1, 2, 3].map((n) => storyChapter(id, n))]) {
      const model = portrait({ avatar: npcAppearance(id, script.avatar) });
      assert.equal(model.type, "explorer", story.name);
      assert.equal(model.props.avatar, world, story.name);
      assert.equal(model.props.animation, "Talk");
    }
  }
});

test("shopkeepers use the Explorer rig and equipped collectibles keep their own renderer", () => {
  for (const id of ["npc_daily_cung", "npc-ko-asu"]) {
    const avatar = NPC_AVATARS[id];
    assert.equal(portrait({ avatar }).type, "explorer");
  }
  const avatar = npcAppearance("npc-ci-lia");
  const player = portrait({ avatar, character: "koko-cung", playerAvatar: true });
  assert.equal(player.type, "base");
  assert.equal(player.props.character, "koko-cung");
  assert.equal(player.props.playerAvatar, true);
});

test("prolog neighbours and quest givers never fall back to the box model", () => {
  const steps = readFileSync(
    new URL("../src/game/prolog/pulang/steps.ts", import.meta.url),
    "utf8",
  );
  const neighbours = steps.match(/NEIGHBOR_AVATAR[^{]*\{([^}]*)\}/)[1].match(/npc-[\w-]+/g);
  assert.equal(neighbours.length, 2);
  for (const id of [...neighbours, "npc_daily_cung", ...Object.keys(QUEST_GIVERS)])
    assert.equal(portrait({ avatar: npcAppearance(id) }).type, "explorer", id);
});

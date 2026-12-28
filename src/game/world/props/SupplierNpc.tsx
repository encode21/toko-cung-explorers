/** @jsxImportSource @/game/jsx */
import { BaseAvatarV2 } from "@/game/avatar/BaseAvatarV2";
import { NpcLabel } from "@/game/world/NpcLabel";
import { SUPPLIER_TEMP_POST } from "@/game/world/landmarks";
import { DEFAULT_AVATAR } from "@/identity/avatar";
import { useDungeon } from "@/game/dungeon/store";

function useSupplierObjectiveActive() {
  const data = useDungeon((s) => s.data);
  const i = data?.instance;
  const c = data?.config;
  if (!i || i.status !== "ACTIVE" || (i.realm ?? "DUNGEON") !== "WORLD" || !c) return false;
  const index = c.objectives.findIndex((o, n) => (i.progress[n] ?? 0) < o.required);
  const o = index >= 0 ? c.objectives[index] : undefined;
  return o?.target === "supplier-confirm";
}

/** Bima only joins the street for his quest. The sidewalk stays walkable. */
export function SupplierNpc() {
  if (!useSupplierObjectiveActive()) return null;
  const [x, y, z] = SUPPLIER_TEMP_POST;
  return (
    <group name="supplier-bima" position={[x + 0.55, y, z]} rotation-y={Math.PI / 2}>
      <BaseAvatarV2
        avatar={{ ...DEFAULT_AVATAR, outfit: "driver", hair: "cap", outfitColor: "#3d6b52" }}
        speed={0}
      />
      <NpcLabel text="Bima · Supplier" />
    </group>
  );
}

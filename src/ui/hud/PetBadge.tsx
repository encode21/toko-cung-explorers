import { Egg } from "lucide-react";
import { PetPortrait } from "./PetPortrait";
import { catCoat, isCat } from "@/game/pets/catCoats";
import { isBreed } from "@/game/pets/dogCoats";
import type { PetKind, PetItem } from "@/game/pets/model";
import { petPalette } from "./pet-display";
import { CatPortrait } from "./CatPortrait";
import { DogPortrait } from "./DogPortrait";

type BadgeInfo = Pick<PetItem, "coat" | "egg">;

export function PetBadge({ kind, info }: { kind: PetKind; info: BadgeInfo }) {
  return (
    <span
      data-pet-portrait={kind}
      style={{ background: petPalette[kind], position: "relative" }}
      aria-hidden="true"
    >
      {isCat(kind) ? (
        <CatPortrait coat={catCoat(kind, info.coat)} badge={kind} />
      ) : isBreed(kind) ? (
        <DogPortrait kind={kind} index={info.coat ?? 0} />
      ) : (
        <PetPortrait kind={kind} />
      )}
      {info.egg && (
        <Egg
          size={15}
          fill="#fff6da"
          color="#975525"
          style={{ position: "absolute", left: -2, bottom: -1 }}
        />
      )}
    </span>
  );
}

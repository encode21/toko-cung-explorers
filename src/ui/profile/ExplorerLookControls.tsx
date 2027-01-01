import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { AvatarConfig } from "@/identity/avatar";
import {
  EXPLORER_GENDERS,
  EXPLORER_AGES,
  EXPLORER_BUILDS,
  type ExplorerAppearance,
} from "@/identity/explorer";
import type { WardrobeItem } from "@/identity/wardrobe";
import { CATALOG_TIERS } from "@/ui/game-ui/catalog-tiers";
import { ExplorerLookIcon } from "./ExplorerLookIcon";

export type LookTab = "body" | "hair" | "colors";

export function ExplorerLookControls({
  avatar,
  appearance,
  onAppearance,
  onHair,
  tab,
  onTabChange,
  valeriyStarter,
  ownedHair,
  children,
}: {
  avatar: AvatarConfig;
  appearance: ExplorerAppearance;
  onAppearance: (value: ExplorerAppearance) => void;
  tab: LookTab;
  onTabChange: (value: LookTab) => void;
  onHair: (id: AvatarConfig["hair"]) => void;
  valeriyStarter: boolean;
  ownedHair: WardrobeItem[];
  children: ReactNode;
}) {
  const icon = (kind: typeof tab, id: string) => (
    <ExplorerLookIcon
      kind={kind}
      id={id}
      skin={appearance.colors.skin}
      hair={valeriyStarter ? "#54403c" : "#d8d8e9"}
    />
  );
  return (
    <>
      <nav className="explorer-look-tabs" aria-label="Kategori penampilan">
        {(
          [
            ["body", "Tubuh"],
            ["hair", "Rambut"],
            ["colors", "Warna"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={(event) => {
              onTabChange(id);
              event.currentTarget
                .closest(".wardrobe-look")
                ?.querySelector(".explorer-look-controls")
                ?.scrollTo({ top: 0 });
            }}
          >
            {icon(id, id === "body" ? "regular" : valeriyStarter ? "valeriy" : "oguri")}
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {tab === "colors" ? (
        children
      ) : (
        <div className="explorer-look-controls">
          {tab === "body" && (
            <>
              <LookChoice
                label="Gender karakter"
                value={appearance.gender}
                options={EXPLORER_GENDERS}
                onChange={(gender) => onAppearance({ ...appearance, gender })}
              />
              <LookChoice
                label="Usia karakter"
                value={appearance.age}
                options={EXPLORER_AGES}
                onChange={(age) => onAppearance({ ...appearance, age })}
              />
              <LookChoice
                label="Bentuk tubuh"
                value={appearance.build}
                options={EXPLORER_BUILDS}
                art={(id) => icon("body", id)}
                onChange={(build) => onAppearance({ ...appearance, build })}
              />
            </>
          )}
          {tab === "hair" && (
            <LookChoice
              label="Gaya rambut"
              value={avatar.hair}
              options={[{ id: "short", label: "Bawaan" }, ...ownedHair]}
              art={(id) => {
                const icon =
                  id === "short" ? (valeriyStarter ? "starter-aether" : "starter-oguri") : id;
                return <img src={"/assets/wardrobe/" + icon + ".png"} alt="" />;
              }}
              onChange={(id) => onHair(id as AvatarConfig["hair"])}
            />
          )}
        </div>
      )}
    </>
  );
}
function LookChoice<T extends string>({
  label,
  value,
  options,
  onChange,
  art,
}: {
  label: string;
  value: T;
  options: readonly { id: T; label: string; tier?: WardrobeItem["tier"] }[];
  onChange: (value: T) => void;
  art?: (id: T) => ReactNode;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className={art ? "explorer-look-grid" : "explorer-look-chips"}>
        {options.map((option) => (
          <button
            type="button"
            key={option.id}
            aria-pressed={value === option.id}
            aria-description={option.tier && CATALOG_TIERS[option.tier]}
            onClick={() => onChange(option.id)}
          >
            {art && (
              <span className="explorer-look-art" data-tier={option.tier}>
                {art(option.id)}
                {value === option.id && <Check className="explorer-look-check" aria-hidden />}
              </span>
            )}
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

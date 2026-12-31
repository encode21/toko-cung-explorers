import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { HAIR_STYLES, EXPRESSIONS, type AvatarConfig } from "@/identity/avatar";
import {
  EXPLORER_GENDERS,
  EXPLORER_AGES,
  EXPLORER_BUILDS,
  type ExplorerAppearance,
} from "@/identity/explorer";
import type { WardrobeItem } from "@/identity/wardrobe";
import { CATALOG_TIERS } from "@/ui/game-ui/catalog-tiers";
import { ExplorerLookIcon } from "./ExplorerLookIcon";

export type LookTab = "body" | "hair" | "face" | "colors";

export function ExplorerLookControls({
  avatar,
  appearance,
  onAppearance,
  onHair,
  tab,
  onTabChange,
  onExpression,
  valeriyStarter,
  ownedHair,
  ownedExpressions,
  children,
}: {
  avatar: AvatarConfig;
  appearance: ExplorerAppearance;
  onAppearance: (value: ExplorerAppearance) => void;
  tab: LookTab;
  onTabChange: (value: LookTab) => void;
  onHair: (id: AvatarConfig["hair"]) => void;
  onExpression: (id: AvatarConfig["expression"]) => void;
  valeriyStarter: boolean;
  ownedHair: WardrobeItem[];
  ownedExpressions: WardrobeItem[];
  children: ReactNode;
}) {
  const icon = (kind: typeof tab, id: string) => (
    <ExplorerLookIcon
      kind={kind}
      id={id}
      skin={appearance.colors.skin}
      hair={appearance.colors.hair}
    />
  );
  return (
    <>
      <nav className="explorer-look-tabs" aria-label="Kategori penampilan">
        {(
          [
            ["body", "Tubuh"],
            ["hair", "Rambut"],
            ["face", "Wajah"],
            ["colors", "Warna"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={(event) => {
              onTabChange(id);
              event.currentTarget.closest(".appearance-options")?.scrollTo({ top: 0 });
            }}
          >
            {icon(id, id === "body" ? "regular" : id === "hair" ? "buns" : "smile")}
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
            <>
              {ownedHair.length > 0 && (
                <LookChoice
                  label="Koleksi dari Toko"
                  value={avatar.hair}
                  options={ownedHair}
                  art={(id) => <img src={`/assets/wardrobe/${id}.png`} alt="" loading="lazy" />}
                  onChange={(id) => onHair(id as AvatarConfig["hair"])}
                />
              )}
              <LookChoice
                label="Gaya rambut"
                value={avatar.hair === "cap" ? "short" : avatar.hair}
                options={HAIR_STYLES.filter((item) => item.id !== "cap").map((item) =>
                  item.id === "short" && valeriyStarter ? { ...item, label: "Valeriy" } : item,
                )}
                art={(id) => icon("hair", id === "short" && valeriyStarter ? "valeriy" : id)}
                onChange={onHair}
              />
              <p>Memilih rambut melepas topi. Pakai kembali topimu lewat Lemari.</p>
            </>
          )}
          {tab === "face" && (
            <LookChoice
              label="Ekspresi wajah"
              value={avatar.expression}
              options={[
                ...EXPRESSIONS,
                ...ownedExpressions.map((item) => ({
                  id: item.id as AvatarConfig["expression"],
                  label: item.label,
                })),
              ]}
              art={(id) =>
                id.startsWith("face-") ? (
                  <img src={`/assets/wardrobe/${id}.png`} alt="" />
                ) : (
                  icon("face", id)
                )
              }
              onChange={onExpression}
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

import { createContext } from "react";
import type { ExplorerAppearance } from "../../identity/explorer.ts";
import type { Performer } from "./performers.ts";

export const MIKA_FOOTWEAR = [
  { value: "none", label: "Tanpa" },
  { value: "sneakers", label: "Sepatu" },
  { value: "sandals", label: "Sandal" },
  { value: "heels", label: "High heels" },
] as const;
export type MikaFootwear = (typeof MIKA_FOOTWEAR)[number]["value"];
export const DEFAULT_MIKA_FOOTWEAR: MikaFootwear = "heels";

export interface CompanionAppearance {
  build: ExplorerAppearance["build"];
  hair: string | null;
  skin: string | null;
  top: string | null;
  footwear?: MikaFootwear;
}

type CompanionId = Extract<Performer, { service: "cheers" }>["id"];
// A local display preference per companion, independent of bookings and profiles.
export const CompanionLooksContext = createContext<
  Partial<Record<CompanionId, CompanionAppearance>>
>({});

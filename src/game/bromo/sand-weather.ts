import type { Weather } from "../weather/cycle";

/** Rain soaks the loose surface quickly. Runoff keeps it damp as skies clear. */
export function sandWetness({ rain, flood }: Pick<Weather, "rain" | "flood">) {
  return Math.max(rain * (2 - rain), flood);
}

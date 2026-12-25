import { vehiclePerformance } from "./performance.ts";

export const PLATE_THEMES = {
  jakarta: "Jakarta",
  cung: "Toko Cung",
  bromo: "Bromo",
  mandalika: "Mandalika",
  senja: "Senja",
  klasik: "Klasik",
  // Only the car from the old warehouse may wear this one; the server checks it.
  temuan: "Temuan",
} as const;
export type PlateTheme = keyof typeof PLATE_THEMES;
export type PlateChoice = {
  plateText?: string;
  plateTheme?: PlateTheme;
  plateRearOnly?: boolean;
};
export const PLATE_LIMIT = 10;
export const STOCK_PLATE = "B 2026 TC";

// Keep spaces while typing. The save command and the preview ignore outer spaces.
export function plateInput(text: string) {
  return text
    .replace(/[^a-zA-Z0-9 -]/g, "")
    .toUpperCase()
    .slice(0, PLATE_LIMIT);
}

export function samePlate(a: PlateChoice, b: PlateChoice) {
  const text = a.plateText?.trim() ?? "";
  return (
    text === (b.plateText?.trim() ?? "") &&
    (!text ||
      ((a.plateTheme ?? "jakarta") === (b.plateTheme ?? "jakarta") &&
        !!a.plateRearOnly === !!b.plateRearOnly))
  );
}

/** Omission leaves the stored plate alone. An explicit empty string resets it. */
export function plateCommand(choice: PlateChoice, applied: PlateChoice): PlateChoice {
  if (samePlate(choice, applied)) return {};
  const plateText = choice.plateText?.trim() ?? "";
  if (!plateText) return { plateText: "" };
  return {
    plateText,
    plateTheme: choice.plateTheme ?? "jakarta",
    ...(choice.plateRearOnly ? { plateRearOnly: true } : {}),
  };
}

export function displayedPlate(model: string, choice?: PlateChoice | null) {
  const electric = vehiclePerformance(model).electric;
  const text = typeof choice?.plateText === "string" ? plateInput(choice.plateText).trim() : "";
  const theme = choice?.plateTheme;
  if (text)
    return {
      text,
      theme: theme && Object.hasOwn(PLATE_THEMES, theme) ? theme : ("jakarta" as const),
      electric,
      rearOnly: !!choice?.plateRearOnly,
    };
  // Factory petrol cars keep the plate baked into their original body.
  return electric
    ? { text: STOCK_PLATE, theme: "jakarta" as const, electric, rearOnly: false }
    : null;
}

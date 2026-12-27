import { DEFAULT_AVATAR, type AvatarConfig } from "./avatar";
import { DEFAULT_EXPLORER } from "./explorer";

function airCrew(
  hair: AvatarConfig["hair"],
  skin: string,
  cabin = false,
  jacket = "#087586",
): AvatarConfig {
  return {
    ...DEFAULT_AVATAR,
    hair,
    skin,
    outfit: "smart",
    outfitColor: jacket,
    explorer: {
      ...DEFAULT_EXPLORER,
      gender: "female",
      top: "overshirt",
      bottom: "skirt-leggings",
      footwear: "mary-jane",
      back: "none",
      headwear: cabin ? "beret" : "none",
      neck: "neck-scarf",
      colors: {
        ...DEFAULT_EXPLORER.colors,
        skin,
        hair: "#332127",
        jacket,
        trim: "#ffac42",
        accessory: "#0a415a",
        pants: "#153950",
        shoes: "#223349",
      },
    },
  };
}

export const CUNG_AIR_CREW = {
  counterLeft: airCrew("ponytail", "#d29b74"),
  counterRight: airCrew("waves", "#f1c098", false, "#20477f"),
  attendant: airCrew("bob", "#e5af8e", true),
};

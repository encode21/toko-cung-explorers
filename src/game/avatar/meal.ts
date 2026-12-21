export const FOOD_POSES = ["EatSatay", "EatBakso", "EatNoodles", "EatCorn"] as const;
export type FoodPose = (typeof FOOD_POSES)[number];
export type MealPose = "Drink" | FoodPose;
export type SeatedMeal = `Sit${MealPose}`;

export function isMeal(pose?: string | null): pose is MealPose {
  return pose === "Drink" || FOOD_POSES.some((name) => name === pose);
}

// Keep the food in the network pose, but share one bite clip across dishes.
export function mealClip(pose: string) {
  return pose.startsWith("Eat") ? "Eat" : pose.startsWith("SitEat") ? "SitEat" : pose;
}

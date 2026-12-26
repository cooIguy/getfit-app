import { foodsById, recipesById } from "./store.js";
import { round2 } from "./nutrition.js";

export function buildShoppingList(state) {
  const foodsMap = foodsById(state.foods);
  const recipesMap = recipesById(state.recipes);
  const gramsByFood = {};

  const days = state.plan && Array.isArray(state.plan.days) ? state.plan.days : [];
  for (const day of days) {
    for (const meal of day.meals || []) {
      const recipe = recipesMap[meal.recipeId];
      if (!recipe) continue;
      const scales = [meal.myScale || 0];
      if (meal.slot === "dinner") scales.push(meal.herScale || 0);
      for (const scale of scales) {
        if (!scale) continue;
        for (const ing of recipe.ingredients) {
          gramsByFood[ing.foodId] = (gramsByFood[ing.foodId] || 0) + ing.grams * scale;
        }
      }
    }
  }

  const items = Object.entries(gramsByFood)
    .map(([foodId, grams]) => {
      const food = foodsMap[foodId];
      if (!food) return null;
      const packages = Math.max(1, Math.ceil(grams / food.packageSize - 1e-9));
      const cost = packages * food.packagePriceEur;
      return {
        foodId,
        name: food.name,
        store: food.store || "Any store",
        grams,
        packages,
        packageLabel: food.packageLabel || `${food.packageSize} g`,
        unitPrice: food.packagePriceEur,
        cost,
        placeholder: !!food.placeholder,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.store.localeCompare(b.store) || a.name.localeCompare(b.name));

  const groups = [];
  for (const item of items) {
    let group = groups.find((entry) => entry.store === item.store);
    if (!group) {
      group = { store: item.store, items: [], cost: 0 };
      groups.push(group);
    }
    group.items.push(item);
    group.cost += item.cost;
  }

  const total = items.reduce((sum, item) => sum + item.cost, 0);
  return { groups, items, total: round2(total) };
}

export function round1(value) {
  return Math.round(value * 10) / 10;
}

export function round2(value) {
  return Math.round(value * 100) / 100;
}

export function foodCost(food, grams) {
  if (!food || !food.packageSize) return 0;
  return (grams / food.packageSize) * food.packagePriceEur;
}

export function ingredientNutrition(food, grams) {
  if (!food) return { kcal: 0, protein: 0, cost: 0, liquidKcal: 0 };
  const kcal = (grams / 100) * food.kcalPer100;
  const protein = (grams / 100) * food.proteinPer100;
  return {
    kcal,
    protein,
    cost: foodCost(food, grams),
    liquidKcal: food.liquid ? kcal : 0,
  };
}

export function recipeTotals(recipe, foodsMap, scale = 1) {
  const totals = { kcal: 0, protein: 0, cost: 0, liquidKcal: 0, grams: [] };
  if (!recipe) return totals;
  for (const ing of recipe.ingredients) {
    const food = foodsMap[ing.foodId];
    const grams = ing.grams * scale;
    const part = ingredientNutrition(food, grams);
    totals.kcal += part.kcal;
    totals.protein += part.protein;
    totals.cost += part.cost;
    totals.liquidKcal += part.liquidKcal;
    totals.grams.push({ foodId: ing.foodId, grams, food });
  }
  return totals;
}

export function recipeIsShake(recipe, foodsMap) {
  if (!recipe) return false;
  if (recipe.isShake || recipe.meal === "shake") return true;
  const liquidGrams = recipe.ingredients.reduce((sum, ing) => {
    const food = foodsMap[ing.foodId];
    return sum + (food && food.liquid ? ing.grams : 0);
  }, 0);
  const totalGrams = recipe.ingredients.reduce((sum, ing) => sum + ing.grams, 0);
  return totalGrams > 0 && liquidGrams / totalGrams >= 0.6;
}

export function dinnerEligible(recipe, foodsMap) {
  if (!recipe || recipe.meal !== "dinner") return false;
  return recipe.ingredients.every((ing) => foodsMap[ing.foodId] && foodsMap[ing.foodId].girlfriendEats);
}

export function recipeBlockedFor(recipe, avoid) {
  if (!recipe || !avoid) return false;
  if ((avoid.recipeIds || []).includes(recipe.id)) return true;
  const foods = new Set(avoid.foodIds || []);
  return recipe.ingredients.some((ing) => foods.has(ing.foodId));
}

export function userCanEatRecipe(recipe, avoids) {
  return !recipeBlockedFor(recipe, avoids?.me);
}

export function dinnerOkForBoth(recipe, foodsMap, avoids) {
  if (!dinnerEligible(recipe, foodsMap)) return false;
  if (recipeBlockedFor(recipe, avoids?.me)) return false;
  if (recipeBlockedFor(recipe, avoids?.her)) return false;
  return true;
}

export function planConflictsAvoids(day, recipes, avoids, foodsMap) {
  const recipesMap = Object.fromEntries((recipes || []).map((recipe) => [recipe.id, recipe]));
  for (const meal of day?.meals || []) {
    const recipe = recipesMap[meal.recipeId];
    if (!recipe) continue;
    if (!userCanEatRecipe(recipe, avoids)) return true;
    if (meal.slot === "dinner" && !dinnerOkForBoth(recipe, foodsMap, avoids)) return true;
  }
  return false;
}

export function formatEur(value) {
  return `€${round2(value).toFixed(2)}`;
}

export function formatKcal(value) {
  return `${Math.round(value)} kcal`;
}

export function formatProtein(value) {
  return `${round1(value)} g`;
}

export function todayISO(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysISO(iso, days) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return todayISO(date);
}

export function weekStartISO(iso = todayISO()) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const weekday = date.getDay();
  const diff = weekday === 0 ? -6 : 1 - weekday;
  date.setDate(date.getDate() + diff);
  return todayISO(date);
}

export function weekdayLabel(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

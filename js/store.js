import { STORAGE_KEY, createSeedState, DEFAULT_SETTINGS, emptyAvoids } from "./data.js";
import { normalizeMealTimes } from "./schedule.js";

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw);
    return normalizeState(parsed);
  } catch {
    return createSeedState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetState() {
  const fresh = createSeedState();
  saveState(fresh);
  return fresh;
}

function normalizeSide(value) {
  return {
    foodIds: Array.isArray(value?.foodIds) ? [...new Set(value.foodIds.filter(Boolean))] : [],
    recipeIds: Array.isArray(value?.recipeIds) ? [...new Set(value.recipeIds.filter(Boolean))] : [],
  };
}

function normalizeAvoids(raw, foods, recipes) {
  const seed = emptyAvoids();
  const foodIds = new Set(foods.map((food) => food.id));
  const recipeIds = new Set(recipes.map((recipe) => recipe.id));
  const side = (value) => {
    const next = normalizeSide(value);
    return {
      foodIds: next.foodIds.filter((id) => foodIds.has(id)),
      recipeIds: next.recipeIds.filter((id) => recipeIds.has(id)),
    };
  };
  return {
    me: side(raw?.me || seed.me),
    her: side(raw?.her || seed.her),
  };
}

function normalizeState(parsed) {
  const seed = createSeedState();
  const foods = Array.isArray(parsed.foods) && parsed.foods.length ? parsed.foods : seed.foods;
  const recipes = Array.isArray(parsed.recipes) && parsed.recipes.length ? parsed.recipes : seed.recipes;
  return {
    version: 1,
    settings: {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings || {}),
      mealTimes: normalizeMealTimes(parsed.settings?.mealTimes),
      remindersEnabled: parsed.settings?.remindersEnabled !== false,
    },
    foods,
    recipes,
    plan: parsed.plan || null,
    weights: Array.isArray(parsed.weights) ? parsed.weights : [],
    checkedShop: parsed.checkedShop && typeof parsed.checkedShop === "object" ? parsed.checkedShop : {},
    avoids: normalizeAvoids(parsed.avoids, foods, recipes),
    reminded: parsed.reminded && typeof parsed.reminded === "object" ? parsed.reminded : {},
  };
}

export function foodsById(foods) {
  return Object.fromEntries(foods.map((food) => [food.id, food]));
}

export function recipesById(recipes) {
  return Object.fromEntries(recipes.map((recipe) => [recipe.id, recipe]));
}

export function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

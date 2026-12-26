import { foodsById } from "./store.js";
import {
  addDaysISO,
  dinnerOkForBoth,
  planConflictsAvoids,
  recipeIsShake,
  recipeTotals,
  userCanEatRecipe,
  weekStartISO,
} from "./nutrition.js";

const SLOT_ORDER = ["breakfast", "shake", "lunch", "dinner", "snack"];

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function mealCostAndNutrition(recipe, foodsMap, settings, myScale, herScale) {
  const mine = recipeTotals(recipe, foodsMap, myScale);
  const hers = recipe.meal === "dinner" ? recipeTotals(recipe, foodsMap, herScale) : { kcal: 0, protein: 0, cost: 0, liquidKcal: 0 };
  return {
    myKcal: mine.kcal,
    myProtein: mine.protein,
    myCost: mine.cost,
    herCost: hers.cost,
    dayCost: mine.cost + hers.cost,
    liquidKcal: mine.liquidKcal,
  };
}

function poolForSlot(slot, recipes, foodsMap, avoids) {
  const mine = recipes.filter((recipe) => userCanEatRecipe(recipe, avoids));
  if (slot === "shake") {
    return mine.filter((recipe) => recipe.isShake || recipe.meal === "shake");
  }
  if (slot === "dinner") {
    return recipes.filter((recipe) => dinnerOkForBoth(recipe, foodsMap, avoids));
  }
  if (slot === "snack") {
    return mine.filter((recipe) => recipe.meal === "snack" || recipeIsShake(recipe, foodsMap));
  }
  return mine.filter((recipe) => recipe.meal === slot);
}

function summarizeDay(meals, recipesMap, foodsMap, settings) {
  let kcal = 0;
  let protein = 0;
  let cost = 0;
  let liquidKcal = 0;
  let shakes = 0;
  const missing = [];

  for (const meal of meals) {
    const recipe = recipesMap[meal.recipeId];
    if (!recipe) {
      missing.push(meal.recipeId);
      continue;
    }
    const part = mealCostAndNutrition(recipe, foodsMap, settings, meal.myScale, meal.herScale);
    kcal += part.myKcal;
    protein += part.myProtein;
    cost += part.dayCost;
    liquidKcal += part.liquidKcal;
    if (recipe.isShake || recipe.meal === "shake") shakes += 1;
  }

  return { kcal, protein, cost, liquidKcal, shakes, missing };
}

function scoreDay(summary, settings, recipeIds, recentIds) {
  const kcalGap = Math.abs(summary.kcal - settings.kcalTarget);
  let score = 1000 - kcalGap * 3.2;
  if (summary.kcal > settings.kcalTarget + 120) score -= (summary.kcal - settings.kcalTarget - 120) * 4;

  if (summary.protein < settings.proteinMin) score -= (settings.proteinMin - summary.protein) * 40;
  else if (summary.protein > settings.proteinMax) score -= (summary.protein - settings.proteinMax) * 10;
  else score += 40;

  if (summary.cost > settings.budgetEur) score -= 400 + (summary.cost - settings.budgetEur) * 80;
  else score += (settings.budgetEur - summary.cost) * 4;

  if (summary.shakes < 1) score -= 500;
  if (settings.preferLiquid) score += (summary.liquidKcal / Math.max(summary.kcal, 1)) * 80;

  const repeats = recipeIds.filter((id) => recentIds.has(id)).length;
  score -= repeats * 35;
  const unique = new Set(recipeIds).size;
  score += unique * 8;

  if (summary.kcal < settings.kcalTarget - 180) score -= 160;
  if (summary.kcal > settings.kcalTarget + 180) score -= 220;
  return score;
}

function scaleBounds(meal, recipe, settings) {
  const shake = recipe && (recipe.isShake || recipe.meal === "shake");
  if (meal.slot === "dinner") {
    const floor = Math.max(settings.herDinnerPortion + 0.1, 1.05);
    return { min: Math.min(settings.myDinnerPortion, floor), max: Math.max(settings.myDinnerPortion, 1.8) };
  }
  if (shake) return { min: 0.8, max: 2.2 };
  if (meal.slot === "snack") return { min: 0.65, max: 1.7 };
  return { min: 0.65, max: 1.6 };
}

function adjustSlots(fitted, recipesMap, settings, slots, factor) {
  for (const meal of fitted) {
    if (!slots.includes(meal.slot)) continue;
    const recipe = recipesMap[meal.recipeId];
    const bounds = scaleBounds(meal, recipe, settings);
    meal.myScale = clamp(meal.myScale * factor, bounds.min, bounds.max);
  }
}

function fitScales(meals, recipesMap, foodsMap, settings) {
  const fitted = meals.map((meal) => ({ ...meal }));
  const apply = () => summarizeDay(fitted, recipesMap, foodsMap, settings);

  for (let step = 0; step < 12; step += 1) {
    const summary = apply();
    const gap = settings.kcalTarget - summary.kcal;
    if (Math.abs(gap) <= 70) break;
    const factor = clamp(settings.kcalTarget / Math.max(summary.kcal, 1), 0.82, 1.18);

    if (gap < 0) {
      adjustSlots(fitted, recipesMap, settings, ["breakfast", "lunch", "snack"], factor);
      if (apply().kcal > settings.kcalTarget + 70) {
        adjustSlots(fitted, recipesMap, settings, ["shake"], factor);
      }
      if (apply().kcal > settings.kcalTarget + 70) {
        adjustSlots(fitted, recipesMap, settings, ["dinner"], factor);
      }
    } else {
      const grow = settings.preferLiquid ? ["shake", "snack"] : ["shake", "snack", "breakfast", "lunch"];
      adjustSlots(fitted, recipesMap, settings, grow, factor);
      if (apply().kcal < settings.kcalTarget - 70) {
        adjustSlots(fitted, recipesMap, settings, ["breakfast", "lunch", "dinner"], factor);
      }
    }
  }

  for (let step = 0; step < 6; step += 1) {
    const summary = apply();
    if (summary.protein >= settings.proteinMin) break;
    if (summary.kcal > settings.kcalTarget + 140) break;
    const proteinMeal = fitted.find((meal) => meal.slot === "shake") || fitted.find((meal) => meal.slot === "lunch");
    if (!proteinMeal) break;
    const recipe = recipesMap[proteinMeal.recipeId];
    const bounds = scaleBounds(proteinMeal, recipe, settings);
    const before = proteinMeal.myScale;
    proteinMeal.myScale = clamp(proteinMeal.myScale + 0.1, bounds.min, bounds.max);
    if (proteinMeal.myScale === before) {
      const lunch = fitted.find((meal) => meal.slot === "lunch");
      if (!lunch || lunch === proteinMeal) break;
      const lunchBounds = scaleBounds(lunch, recipesMap[lunch.recipeId], settings);
      lunch.myScale = clamp(lunch.myScale + 0.1, lunchBounds.min, lunchBounds.max);
      if (lunch.myScale === lunchBounds.min && before === bounds.max) break;
    }
  }

  for (let step = 0; step < 8; step += 1) {
    const summary = apply();
    if (summary.kcal <= settings.kcalTarget + 90) break;
    const factor = clamp(settings.kcalTarget / Math.max(summary.kcal, 1), 0.85, 1);
    const trimSlots = summary.protein < settings.proteinMin + 8 ? ["breakfast", "snack"] : ["breakfast", "lunch", "snack"];
    adjustSlots(fitted, recipesMap, settings, trimSlots, factor);
    if (apply().kcal > settings.kcalTarget + 90 && apply().protein >= settings.proteinMin + 8) {
      adjustSlots(fitted, recipesMap, settings, ["shake"], factor);
    }
    if (apply().kcal > settings.kcalTarget + 90) adjustSlots(fitted, recipesMap, settings, ["dinner"], factor);
  }

  for (let step = 0; step < 6; step += 1) {
    const summary = apply();
    if (summary.protein >= settings.proteinMin) break;
    if (summary.kcal > settings.kcalTarget + 160) break;
    const shake = fitted.find((meal) => meal.slot === "shake");
    if (!shake) break;
    const bounds = scaleBounds(shake, recipesMap[shake.recipeId], settings);
    const before = shake.myScale;
    shake.myScale = clamp(shake.myScale + 0.08, bounds.min, bounds.max);
    if (shake.myScale === before) break;
  }

  const dinner = fitted.find((meal) => meal.slot === "dinner");
  if (dinner && dinner.myScale <= dinner.herScale) {
    dinner.myScale = dinner.herScale + 0.1;
  }

  return fitted;
}

function buildCandidate(pools, recipesMap, foodsMap, settings, recentIds, maxMinKcal = settings.kcalTarget + 120) {
  const meals = [];
  for (const slot of SLOT_ORDER) {
    const pool = pools[slot];
    if (!pool.length) return null;
    const unused = pool.filter((recipe) => !recentIds.has(recipe.id));
    const recipe = pick(unused.length && Math.random() > 0.25 ? unused : pool);
    const isDinner = slot === "dinner";
    meals.push({
      slot,
      recipeId: recipe.id,
      myScale: isDinner ? settings.myDinnerPortion : 1,
      herScale: isDinner ? settings.herDinnerPortion : 0,
    });
  }
  const minimumMeals = meals.map((meal) => {
    const recipe = recipesMap[meal.recipeId];
    const bounds = scaleBounds(meal, recipe, settings);
    return { ...meal, myScale: bounds.min };
  });
  if (summarizeDay(minimumMeals, recipesMap, foodsMap, settings).kcal > maxMinKcal) {
    return null;
  }
  return fitScales(meals, recipesMap, foodsMap, settings);
}

function warningsFor(summary, settings, pools) {
  const warnings = [];
  if (!pools.dinner?.length) warnings.push("No dinner works for both of you. Check foods she eats and what you do not eat.");
  if (!pools.shake?.length) warnings.push("Add a shake recipe that uses only foods you eat.");
  if (pools.breakfast && !pools.breakfast.length) warnings.push("No breakfast uses only foods you eat.");
  if (pools.lunch && !pools.lunch.length) warnings.push("No lunch uses only foods you eat.");
  if (pools.snack && !pools.snack.length) warnings.push("No snack uses only foods you eat.");
  if (summary.cost > settings.budgetEur + 0.01) {
    warnings.push(`This day costs ${summary.cost.toFixed(2)} €, over the €${settings.budgetEur.toFixed(2)} budget that includes her dinner.`);
  }
  if (summary.kcal < settings.kcalTarget - 180) {
    warnings.push(`Calories landed at ${Math.round(summary.kcal)}, short of the ${settings.kcalTarget} kcal target.`);
  }
  if (summary.kcal > settings.kcalTarget + 220) {
    warnings.push(`Calories landed at ${Math.round(summary.kcal)}, above the ${settings.kcalTarget} kcal target.`);
  }
  if (summary.protein < settings.proteinMin) {
    warnings.push(`Protein landed at ${summary.protein.toFixed(0)} g, under the ${settings.proteinMin} g minimum.`);
  }
  if (summary.shakes < 1) warnings.push("This day has no shake.");
  return warnings;
}

export function generateDay(state, date, recentIds = new Set(), options = {}) {
  const foodsMap = foodsById(state.foods);
  const recipesMap = Object.fromEntries(state.recipes.map((recipe) => [recipe.id, recipe]));
  const avoids = state.avoids;
  const pools = {
    breakfast: poolForSlot("breakfast", state.recipes, foodsMap, avoids),
    shake: poolForSlot("shake", state.recipes, foodsMap, avoids),
    lunch: poolForSlot("lunch", state.recipes, foodsMap, avoids),
    dinner: poolForSlot("dinner", state.recipes, foodsMap, avoids),
    snack: poolForSlot("snack", state.recipes, foodsMap, avoids),
  };
  const skipDinnerIds = options.skipDinnerIds;
  if (skipDinnerIds?.size) {
    const unused = pools.dinner.filter((recipe) => !skipDinnerIds.has(recipe.id));
    if (unused.length) pools.dinner = unused;
  }

  const search = (avoidIds, maxMinKcal) => {
    let found = null;
    for (let round = 0; round < 4; round += 1) {
      for (let i = 0; i < 90; i += 1) {
        const meals = buildCandidate(pools, recipesMap, foodsMap, state.settings, avoidIds, maxMinKcal);
        if (!meals) continue;
        const summary = summarizeDay(meals, recipesMap, foodsMap, state.settings);
        const score = scoreDay(summary, state.settings, meals.map((meal) => meal.recipeId), avoidIds);
        if (!found || score > found.score) found = { meals, summary, score };
      }
      if (
        found &&
        Math.abs(found.summary.kcal - state.settings.kcalTarget) <= 160 &&
        found.summary.protein >= state.settings.proteinMin &&
        found.summary.protein <= state.settings.proteinMax + 5 &&
        found.summary.cost <= state.settings.budgetEur
      ) {
        break;
      }
    }
    return found;
  };

  let best = search(recentIds, state.settings.kcalTarget + 120);
  if (!best) best = search(new Set(), state.settings.kcalTarget + 120);
  if (!best) best = search(new Set(), state.settings.kcalTarget + 280);

  if (!best) {
    return {
      date,
      meals: [],
      totals: { kcal: 0, protein: 0, cost: 0, liquidKcal: 0, shakes: 0 },
      warnings: ["Could not build a day. Add breakfast, shake, lunch, dinner, and snack recipes."],
    };
  }

  return {
    date,
    meals: best.meals,
    totals: {
      kcal: best.summary.kcal,
      protein: best.summary.protein,
      cost: best.summary.cost,
      liquidKcal: best.summary.liquidKcal,
      shakes: best.summary.shakes,
    },
    warnings: warningsFor(best.summary, state.settings, pools),
  };
}

function dayCloseEnough(day, settings) {
  return (
    day.meals.length &&
    Math.abs(day.totals.kcal - settings.kcalTarget) <= 180 &&
    day.totals.protein >= settings.proteinMin &&
    day.totals.cost <= settings.budgetEur &&
    day.totals.shakes >= 1
  );
}

function dinnerId(day) {
  return day.meals.find((meal) => meal.slot === "dinner")?.recipeId || "";
}

export function generateWeek(state, startISO = weekStartISO()) {
  const days = [];
  const recentIds = new Set();
  const usedDinners = new Set();
  for (let i = 0; i < 7; i += 1) {
    const date = addDaysISO(startISO, i);
    let day = generateDay(state, date, recentIds);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      if (dayCloseEnough(day, state.settings)) break;
      day = generateDay(state, date, recentIds);
    }
    if (usedDinners.has(dinnerId(day))) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const alt = generateDay(state, date, recentIds, { skipDinnerIds: usedDinners });
        if (dayCloseEnough(alt, state.settings) && !usedDinners.has(dinnerId(alt))) {
          day = alt;
          break;
        }
      }
    }
    days.push(day);
    if (dinnerId(day)) usedDinners.add(dinnerId(day));
    recentIds.clear();
    for (const recent of days) {
      for (const meal of recent.meals) recentIds.add(meal.recipeId);
    }
  }
  return { weekStart: startISO, days };
}

export function refreshDayTotals(state, day) {
  const foodsMap = foodsById(state.foods);
  const recipesMap = Object.fromEntries(state.recipes.map((recipe) => [recipe.id, recipe]));
  const summary = summarizeDay(day.meals || [], recipesMap, foodsMap, state.settings);
  const avoids = state.avoids;
  const pools = {
    breakfast: poolForSlot("breakfast", state.recipes, foodsMap, avoids),
    shake: poolForSlot("shake", state.recipes, foodsMap, avoids),
    lunch: poolForSlot("lunch", state.recipes, foodsMap, avoids),
    dinner: poolForSlot("dinner", state.recipes, foodsMap, avoids),
    snack: poolForSlot("snack", state.recipes, foodsMap, avoids),
  };
  const warnings = warningsFor(summary, state.settings, pools);
  if (planConflictsAvoids(day, state.recipes, avoids, foodsMap)) {
    warnings.unshift("This plan still includes something marked as not eaten. Generate it again.");
  }
  return {
    ...day,
    totals: {
      kcal: summary.kcal,
      protein: summary.protein,
      cost: summary.cost,
      liquidKcal: summary.liquidKcal,
      shakes: summary.shakes,
    },
    warnings,
  };
}

export function dayFromPlan(plan, date) {
  if (!plan || !Array.isArray(plan.days)) return null;
  return plan.days.find((day) => day.date === date) || null;
}

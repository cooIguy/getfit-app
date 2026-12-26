import { createSeedState } from "../js/data.js";
import { dinnerEligible, dinnerOkForBoth, recipeIsShake, todayISO } from "../js/nutrition.js";
import { foodsById } from "../js/store.js";
import { generateDay, generateWeek } from "../js/planner.js";
import { buildShoppingList } from "../js/shopping.js";
import { chartSvg, upsertWeight, weightTrend } from "../js/weight.js";
import { dueMeals, nextMeal, normalizeMealTimes, sortMealsByTime } from "../js/schedule.js";

const state = createSeedState();
const foodsMap = foodsById(state.foods);
const failures = [];

function check(name, condition, detail = "") {
  if (!condition) failures.push(`${name}${detail ? `: ${detail}` : ""}`);
}

check("25 foods", state.foods.length === 25, String(state.foods.length));
check("all placeholders", state.foods.every((food) => food.placeholder));
check(
  "no fish",
  state.foods.every((food) => !/fish|salmon|tuna|herring|cod|trout|räim|lõhe|kala/i.test(food.name)) &&
    state.recipes.every((recipe) => !/fish|salmon|tuna|herring/i.test(recipe.name))
);
check("has shake", state.recipes.some((recipe) => recipeIsShake(recipe, foodsMap)));
check(
  "dinners she eats",
  state.recipes.filter((recipe) => recipe.meal === "dinner").every((recipe) => dinnerEligible(recipe, foodsMap))
);
check("default budget", state.settings.budgetEur === 10);
check("my portion bigger", state.settings.myDinnerPortion > state.settings.herDinnerPortion);
check("avoids start empty", state.avoids.me.foodIds.length === 0 && state.avoids.her.recipeIds.length === 0);
check("default lunch time", state.settings.mealTimes.lunch === "13:00");
check("bad meal time falls back", normalizeMealTimes({ lunch: "25:99" }).lunch === "13:00");
const timedMeals = [
  { slot: "dinner", recipeId: "dn-omelette" },
  { slot: "breakfast", recipeId: "bf-oats" },
  { slot: "lunch", recipeId: "ln-thigh-rice" },
];
check(
  "meals sort by time",
  sortMealsByTime(timedMeals, state.settings).map((meal) => meal.slot).join(",") === "breakfast,lunch,dinner"
);
check(
  "next meal before lunch",
  nextMeal(timedMeals, state.settings, new Date("2026-12-26T12:10:00")).slot === "lunch"
);
check(
  "lunch reminder is due at 13:05",
  dueMeals(timedMeals, state.settings, [], new Date("2026-12-26T13:05:00")).some((meal) => meal.slot === "lunch")
);
check(
  "reminded lunch is not due again",
  !dueMeals(timedMeals, state.settings, ["lunch"], new Date("2026-12-26T13:05:00")).some((meal) => meal.slot === "lunch")
);

let underBudget = 0;
let withShake = 0;
let dinnerOk = 0;
let proteinOk = 0;
const samples = 20;
for (let i = 0; i < samples; i += 1) {
  const day = generateDay(state, todayISO());
  const dinner = day.meals.find((meal) => meal.slot === "dinner");
  const recipe = state.recipes.find((item) => item.id === dinner?.recipeId);
  if (day.totals.cost <= state.settings.budgetEur + 0.01) underBudget += 1;
  if (day.totals.shakes >= 1) withShake += 1;
  if (recipe && dinnerEligible(recipe, foodsMap) && dinner.myScale > dinner.herScale) dinnerOk += 1;
  if (day.totals.protein >= state.settings.proteinMin - 0.5) proteinOk += 1;
  if (Math.abs(day.totals.kcal - state.settings.kcalTarget) > 180) {
    failures.push(`kcal far from target: ${Math.round(day.totals.kcal)}`);
  }
  const shakeMeal = day.meals.find((meal) => meal.slot === "shake");
  const shakeRecipe = state.recipes.find((item) => item.id === shakeMeal?.recipeId);
  if (!shakeRecipe || !(shakeRecipe.isShake || shakeRecipe.meal === "shake")) {
    failures.push("shake slot is not a shake recipe");
  }
  if (dinner && dinner.myScale <= dinner.herScale) failures.push("dinner portion is not larger than hers");
  if (day.totals.cost > state.settings.budgetEur + 0.01 && !day.warnings.some((text) => /budget/i.test(text))) {
    failures.push("over budget without warning");
  }
}

check("shake every sample day", withShake === samples, `${withShake}/${samples}`);
check("dinner rules every sample", dinnerOk === samples, `${dinnerOk}/${samples}`);
check("most days within budget", underBudget >= samples * 0.7, `${underBudget}/${samples}`);
check("protein meets the minimum", proteinOk >= samples * 0.85, `${proteinOk}/${samples}`);

state.plan = generateWeek(state);
check("week has 7 days", state.plan.days.length === 7);
const signatures = state.plan.days.map((day) => day.meals.map((meal) => meal.recipeId).join("|"));
check("week days are not copies", new Set(signatures).size >= 5, `${new Set(signatures).size} unique days`);
check(
  "week stays near calorie target",
  state.plan.days.every((day) => Math.abs(day.totals.kcal - state.settings.kcalTarget) <= 200),
  state.plan.days.map((day) => Math.round(day.totals.kcal)).join(",")
);
const shop = buildShoppingList(state);
check("shopping has items", shop.items.length > 0);
check("shopping total positive", shop.total > 0);
const eatenCost = state.plan.days.reduce((sum, day) => sum + day.totals.cost, 0);
check("package total covers eaten cost", shop.total + 0.05 >= eatenCost, `${shop.total} vs ${eatenCost}`);

let weights = [];
weights = upsertWeight(weights, "2026-12-20", 70);
weights = upsertWeight(weights, "2026-12-26", 70.6);
const trend = weightTrend(weights);
check("weight trend", trend.change === 0.6, String(trend.change));
check("chart renders", chartSvg(weights).includes("polyline") || chartSvg(weights).includes("path"));

const avoidState = createSeedState();
avoidState.avoids.me.foodIds = ["kefir", "cabbage"];
avoidState.avoids.her.recipeIds = ["dn-omelette"];
const avoidFoods = foodsById(avoidState.foods);
let avoidHits = 0;
for (let i = 0; i < 12; i += 1) {
  const day = generateDay(avoidState, todayISO());
  for (const meal of day.meals) {
    const recipe = avoidState.recipes.find((item) => item.id === meal.recipeId);
    if (!recipe) {
      failures.push("avoid plan missing recipe");
      continue;
    }
    if (recipe.ingredients.some((ing) => ing.foodId === "kefir" || ing.foodId === "cabbage")) avoidHits += 1;
    if (meal.slot === "dinner" && recipe.id === "dn-omelette") avoidHits += 1;
    if (meal.slot === "dinner" && !dinnerOkForBoth(recipe, avoidFoods, avoidState.avoids)) {
      failures.push(`dinner breaks avoid rules: ${recipe.id}`);
    }
  }
  if (!day.meals.length) failures.push("avoid plan could not be built");
  if (day.totals.shakes < 1) failures.push("avoid plan lost the shake");
}
check("excluded kefir, cabbage, and omelette stay out", avoidHits === 0, String(avoidHits));
avoidState.plan = generateWeek(avoidState);
const avoidDinners = avoidState.plan.days.map((day) => day.meals.find((meal) => meal.slot === "dinner")?.recipeId);
check("excluded week still varies dinner", new Set(avoidDinners).size >= 2, avoidDinners.join(","));
check(
  "excluded week keeps dinner portions larger",
  avoidState.plan.days.every((day) => {
    const dinner = day.meals.find((meal) => meal.slot === "dinner");
    return dinner && dinner.myScale > dinner.herScale;
  })
);

if (failures.length) {
  console.error("FAILED");
  for (const failure of failures) console.error("-", failure);
  process.exit(1);
}

const sample = generateDay(state, todayISO());
console.log("OK", {
  foods: state.foods.length,
  recipes: state.recipes.length,
  sampleKcal: Math.round(sample.totals.kcal),
  sampleProtein: Math.round(sample.totals.protein),
  sampleCost: Number(sample.totals.cost.toFixed(2)),
  sampleShakes: sample.totals.shakes,
  weekShop: shop.total,
  underBudget: `${underBudget}/${samples}`,
});

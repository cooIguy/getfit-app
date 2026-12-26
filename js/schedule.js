export const MEAL_SLOTS = ["breakfast", "shake", "lunch", "snack", "dinner"];

export const DEFAULT_MEAL_TIMES = {
  breakfast: "08:00",
  shake: "10:30",
  lunch: "13:00",
  snack: "16:30",
  dinner: "19:00",
};

export function isTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
}

export function normalizeMealTimes(raw) {
  const next = { ...DEFAULT_MEAL_TIMES };
  for (const slot of MEAL_SLOTS) {
    if (isTime(raw?.[slot])) next[slot] = raw[slot];
  }
  return next;
}

export function minutesOf(hhmm) {
  const [hours, minutes] = String(hhmm || "00:00").split(":").map(Number);
  return hours * 60 + minutes;
}

export function nowMinutes(date = new Date()) {
  return date.getHours() * 60 + date.getMinutes();
}

export function mealTime(settings, slot) {
  return normalizeMealTimes(settings?.mealTimes)[slot] || DEFAULT_MEAL_TIMES[slot] || "";
}

export function sortMealsByTime(meals, settings) {
  return [...(meals || [])].sort((a, b) => minutesOf(mealTime(settings, a.slot)) - minutesOf(mealTime(settings, b.slot)));
}

export function nextMeal(meals, settings, date = new Date()) {
  const current = nowMinutes(date);
  return sortMealsByTime(meals, settings).find((meal) => minutesOf(mealTime(settings, meal.slot)) >= current) || null;
}

export function dueMeals(meals, settings, reminded = [], date = new Date(), windowMin = 30) {
  const current = nowMinutes(date);
  const done = new Set(reminded);
  return sortMealsByTime(meals, settings).filter((meal) => {
    const at = minutesOf(mealTime(settings, meal.slot));
    return current >= at && current - at <= windowMin && !done.has(meal.slot);
  });
}

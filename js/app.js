import { loadState, resetState, saveState, uid, foodsById, recipesById } from "./store.js";
import { DEFAULT_SETTINGS } from "./data.js";
import {
  addDaysISO,
  dinnerOkForBoth,
  formatEur,
  formatKcal,
  formatProtein,
  recipeBlockedFor,
  recipeIsShake,
  recipeTotals,
  todayISO,
  userCanEatRecipe,
  weekdayLabel,
  weekStartISO,
} from "./nutrition.js";
import { dayFromPlan, generateDay, generateWeek, refreshDayTotals } from "./planner.js";
import { buildShoppingList } from "./shopping.js";
import { chartSvg, defaultWeightDate, upsertWeight, weightTrend } from "./weight.js";
import {
  MEAL_SLOTS,
  dueMeals,
  mealTime,
  nextMeal,
  normalizeMealTimes,
  sortMealsByTime,
} from "./schedule.js";

const app = document.getElementById("app");
const content = document.querySelector("ion-content");
const titleEl = document.getElementById("screen-title");
const settingsBtn = document.getElementById("settings-btn");
const backBtn = document.getElementById("back-btn");
const tabbar = document.getElementById("tabbar");

let state = loadState();
let foodsTab = "foods";
let avoidWho = "me";
let reminderBanner = null;

function persist() {
  saveState(state);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function route() {
  const hash = location.hash.replace(/^#/, "") || "today";
  const [screen, id] = hash.split("/");
  return { screen, id };
}

function setTitle(text) {
  titleEl.textContent = text;
}

function setBack(href) {
  if (href) {
    backBtn.hidden = false;
    backBtn.style.display = "block";
    backBtn.href = href;
  } else {
    backBtn.hidden = true;
    backBtn.style.display = "none";
    backBtn.removeAttribute("href");
  }
}

function markTab(screen) {
  if (screen) tabbar.selectedTab = screen;
  else tabbar.removeAttribute("selected-tab");
  tabbar.querySelectorAll("ion-tab-button").forEach((button) => {
    button.selected = button.tab === screen;
  });
}

function control(form, name) {
  return form.querySelector(`[name="${name}"]`);
}

function readValue(form, name) {
  return control(form, name)?.value ?? "";
}

function readNumber(form, name) {
  return Number(readValue(form, name));
}

function readChecked(form, name) {
  return !!control(form, name)?.checked;
}

function currentDay() {
  const today = todayISO();
  const existing = dayFromPlan(state.plan, today);
  return existing ? refreshDayTotals(state, existing) : null;
}

function ensureWeekContains(day) {
  const start = weekStartISO(day.date);
  if (!state.plan || state.plan.weekStart !== start) {
    state.plan = { weekStart: start, days: [day] };
    return;
  }
  const index = state.plan.days.findIndex((item) => item.date === day.date);
  if (index >= 0) state.plan.days[index] = day;
  else state.plan.days.push(day);
  state.plan.days.sort((a, b) => a.date.localeCompare(b.date));
}

function dateChip(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const weekday = date.toLocaleDateString("en-GB", { weekday: "short" });
  return `${weekday} ${day}`;
}

function dateStrip(activeDate, weekAnchor = activeDate) {
  const start = weekStartISO(weekAnchor);
  const days = Array.from({ length: 7 }, (_, index) => addDaysISO(start, index));
  const active = activeDate === todayISO() ? "#today" : `#day/${activeDate}`;
  return `
    <div class="dates" aria-label="Week">
      ${days
        .map((iso) => {
          const href = iso === todayISO() ? "#today" : `#day/${iso}`;
          const active = iso === activeDate;
          return `<ion-button class="date-btn" size="small" fill="${active ? "solid" : "clear"}" href="${href}">${escapeHtml(dateChip(iso).split(" ")[1])}</ion-button>`;
        })
        .join("")}
    </div>
  `;
}

function chip(text, color = "primary") {
  return `<ion-chip color="${color}" outline><ion-label>${escapeHtml(text)}</ion-label></ion-chip>`;
}

function mealIcon(slot, shake) {
  if (shake) return "water-outline";
  if (slot === "breakfast") return "cafe-outline";
  if (slot === "lunch") return "restaurant-outline";
  if (slot === "dinner") return "people-outline";
  return "nutrition-outline";
}

function slotLabel(slot) {
  return slot === "shake" ? "Shake" : slot[0].toUpperCase() + slot.slice(1);
}

function mealCard(meal) {
  const recipe = recipesById(state.recipes)[meal.recipeId];
  const foodsMap = foodsById(state.foods);
  const time = mealTime(state.settings, meal.slot);
  if (!recipe) {
    return `<ion-card><ion-card-header><ion-card-title>${escapeHtml(meal.slot)}</ion-card-title></ion-card-header><ion-card-content>Missing recipe</ion-card-content></ion-card>`;
  }
  const mine = recipeTotals(recipe, foodsMap, meal.myScale);
  const hers = meal.slot === "dinner" ? recipeTotals(recipe, foodsMap, meal.herScale) : null;
  const shake = recipe.isShake || recipe.meal === "shake";
  const thumb = shake ? "shake" : meal.slot;
  return `
    <ion-card>
      <ion-card-header>
        <div class="meal-head">
          <div class="meal-icon ${escapeHtml(thumb)}" aria-hidden="true">
            <ion-icon name="${mealIcon(meal.slot, shake)}"></ion-icon>
          </div>
          <div>
            <ion-card-subtitle>${escapeHtml(slotLabel(meal.slot))}</ion-card-subtitle>
            <ion-card-title>${escapeHtml(recipe.name)}</ion-card-title>
          </div>
          <button type="button" class="meal-time" data-action="edit-times" aria-label="Edit ${escapeHtml(slotLabel(meal.slot))} time">${escapeHtml(time)}</button>
        </div>
      </ion-card-header>
      <ion-card-content>
        <p class="kcal">${formatKcal(mine.kcal)}</p>
        <p class="muted small">${formatProtein(mine.protein)} protein · your food ${formatEur(mine.cost)}${hers ? ` · her plate ${formatEur(hers.cost)}` : ""}</p>
        <div class="chips">
          ${shake ? chip("Shake", "tertiary") : ""}
          ${meal.slot === "dinner" ? chip(`You ${meal.myScale.toFixed(1)}× · her ${meal.herScale.toFixed(1)}×`, "medium") : ""}
        </div>
      </ion-card-content>
    </ion-card>
  `;
}

function totalsHero(day, heading) {
  const settings = state.settings;
  const totals = day?.totals || { kcal: 0, protein: 0, cost: 0, shakes: 0 };
  const over = totals.cost > settings.budgetEur + 0.01;
  const eaten = Math.round(totals.kcal);
  const overKcal = eaten > settings.kcalTarget;
  const remainder = overKcal ? eaten - settings.kcalTarget : Math.max(0, settings.kcalTarget - eaten);
  const kcalProgress = Math.min(1, eaten / Math.max(settings.kcalTarget, 1));
  const proteinProgress = Math.min(1, totals.protein / Math.max(settings.proteinMin, 1));
  return `
    <ion-card>
      <ion-card-header>
        <ion-card-subtitle>${escapeHtml(heading)}</ion-card-subtitle>
        <ion-card-title>${eaten} / ${settings.kcalTarget} kcal</ion-card-title>
      </ion-card-header>
      <ion-card-content class="stack">
        <ion-progress-bar value="${kcalProgress}" color="${overKcal ? "warning" : "primary"}"></ion-progress-bar>
        <p class="muted small">${overKcal ? `${remainder} kcal over target` : `${remainder} kcal left`}</p>
        <ion-progress-bar value="${proteinProgress}" color="success"></ion-progress-bar>
        <div class="stat-row">
          <div><strong>${Math.round(totals.protein)} g</strong><span>Protein</span><small>${settings.proteinMin}–${settings.proteinMax} g</small></div>
          <div><strong>${formatEur(totals.cost)}</strong><span>Day cost</span><small>of ${formatEur(settings.budgetEur)}</small></div>
          <div><strong>${totals.shakes || 0}</strong><span>Shakes</span><small>at least 1</small></div>
        </div>
        <p class="small muted">${over ? "Over the daily budget, including her dinner." : "Daily cost includes her dinner portion."}</p>
      </ion-card-content>
    </ion-card>
  `;
}

function warningHtml(day) {
  if (!day?.warnings?.length) return "";
  return day.warnings
    .map(
      (text) => `
        <ion-card color="warning">
          <ion-card-content>${escapeHtml(text)}</ion-card-content>
        </ion-card>`
    )
    .join("");
}

function nextMealCard(day) {
  const upcoming = nextMeal(day.meals, state.settings);
  const recipe = upcoming ? recipesById(state.recipes)[upcoming.recipeId] : null;
  const text = upcoming && recipe
    ? `Next meal: ${slotLabel(upcoming.slot)} at ${mealTime(state.settings, upcoming.slot)} · ${recipe.name}`
    : "Today's meal times are done.";
  return `
    <ion-card>
      <ion-card-content>
        <p id="next-meal">${escapeHtml(text)}</p>
        <ion-button fill="clear" size="small" data-action="edit-times">Edit meal times</ion-button>
      </ion-card-content>
    </ion-card>
  `;
}

function reminderHtml() {
  if (!reminderBanner) return "";
  return `
    <ion-card color="primary" id="meal-reminder">
      <ion-card-header>
        <ion-card-subtitle>Reminder</ion-card-subtitle>
        <ion-card-title>Time to eat ${escapeHtml(slotLabel(reminderBanner.slot).toLowerCase())}</ion-card-title>
      </ion-card-header>
      <ion-card-content>
        <p>${escapeHtml(reminderBanner.time)} · ${escapeHtml(reminderBanner.name)}</p>
        <ion-button fill="solid" color="light" data-action="dismiss-reminder">Got it</ion-button>
      </ion-card-content>
    </ion-card>
  `;
}

function renderToday() {
  setTitle("Today");
  setBack("");
  const day = currentDay();
  if (!day) {
    app.innerHTML = `
      ${dateStrip(todayISO())}
      <ion-card>
        <ion-card-header>
          <ion-card-title>No plan for today</ion-card-title>
        </ion-card-header>
        <ion-card-content>Generate a day that aims for your calories and protein, keeps one shake, and stays near ${formatEur(state.settings.budgetEur)} including her dinner.</ion-card-content>
      </ion-card>
      <ion-button expand="block" data-action="gen-today">Generate today</ion-button>
      <ion-button expand="block" fill="outline" data-action="gen-week">Generate this week</ion-button>
      <ion-button expand="block" fill="clear" data-action="edit-times">Edit meal times</ion-button>
    `;
    return;
  }
  const meals = sortMealsByTime(day.meals, state.settings);
  app.innerHTML = `
    ${dateStrip(day.date)}
    ${reminderHtml()}
    ${nextMealCard(day)}
    ${totalsHero(day, "Today")}
    ${warningHtml(day)}
    ${meals.map(mealCard).join("")}
    <div class="actions">
      <ion-button expand="block" data-action="gen-today">New day</ion-button>
      <ion-button expand="block" fill="outline" data-action="gen-week">New week</ion-button>
    </div>
  `;
}

function renderPlan() {
  setTitle("Plan");
  setBack("");
  const plan = state.plan;
  if (!plan || !plan.days.length) {
    app.innerHTML = `
      ${dateStrip(todayISO())}
      <ion-card>
        <ion-card-content>Generate a week to see breakfast, a shake, lunch, dinner for two, and a snack.</ion-card-content>
      </ion-card>
      <ion-button expand="block" data-action="gen-week">Generate week</ion-button>
    `;
    return;
  }
  const days = plan.days.map((day) => refreshDayTotals(state, day));
  app.innerHTML = `
    ${dateStrip(plan.days.some((day) => day.date === todayISO()) ? todayISO() : plan.days[0].date, plan.weekStart)}
    <ion-button expand="block" data-action="gen-week">Generate week</ion-button>
    <ion-list inset="true">
      ${days
        .map((day) => {
          const over = day.totals.cost > state.settings.budgetEur + 0.01;
          return `
            <ion-item button detail href="#day/${day.date}">
              <ion-icon slot="start" name="calendar-outline" aria-hidden="true"></ion-icon>
              <ion-label>
                <h2>${escapeHtml(weekdayLabel(day.date))}</h2>
                <p>${formatKcal(day.totals.kcal)} · ${formatProtein(day.totals.protein)} protein · ${day.totals.shakes} shake</p>
                <p>${escapeHtml(day.meals.map((meal) => recipesById(state.recipes)[meal.recipeId]?.name || "Missing").join(" · "))}</p>
              </ion-label>
              <ion-note slot="end" color="${over ? "danger" : "medium"}">${formatEur(day.totals.cost)}</ion-note>
            </ion-item>
          `;
        })
        .join("")}
    </ion-list>
  `;
}

function renderDay(date) {
  setTitle(weekdayLabel(date));
  setBack("#plan");
  const raw = dayFromPlan(state.plan, date);
  if (!raw) {
    app.innerHTML = `
      ${dateStrip(date)}
      <ion-card>
        <ion-card-content>That day is not in the current plan.</ion-card-content>
      </ion-card>
      <ion-button expand="block" fill="outline" href="#plan">Back to week</ion-button>
    `;
    return;
  }
  const day = refreshDayTotals(state, raw);
  const meals = sortMealsByTime(day.meals, state.settings);
  app.innerHTML = `
    ${dateStrip(day.date)}
    ${totalsHero(day, weekdayLabel(day.date))}
    ${warningHtml(day)}
    ${meals.map(mealCard).join("")}
    <ion-button expand="block" fill="outline" data-action="edit-times">Edit meal times</ion-button>
    <ion-button expand="block" data-action="gen-date" data-date="${escapeHtml(date)}">Regenerate this day</ion-button>
  `;
}

function foodForm(food) {
  const item = food || {
    name: "",
    store: "",
    packageSize: 1000,
    packageLabel: "1 kg",
    packagePriceEur: 1,
    kcalPer100: 100,
    proteinPer100: 10,
    girlfriendEats: false,
    liquid: false,
    placeholder: false,
  };
  return `
    <form class="stack" data-form="food" data-id="${escapeHtml(food?.id || "")}">
      <ion-list inset="true">
        <ion-item>
          <ion-input label="Name" label-placement="stacked" name="name" required value="${escapeHtml(item.name)}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Store" label-placement="stacked" name="store" value="${escapeHtml(item.store)}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Package size, g" label-placement="stacked" name="packageSize" type="number" min="1" step="1" required value="${escapeHtml(item.packageSize)}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Package label" label-placement="stacked" name="packageLabel" value="${escapeHtml(item.packageLabel || "")}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Price, EUR" label-placement="stacked" name="packagePriceEur" type="number" min="0" step="0.01" required value="${escapeHtml(item.packagePriceEur)}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="kcal / 100 g" label-placement="stacked" name="kcalPer100" type="number" min="0" step="0.1" required value="${escapeHtml(item.kcalPer100)}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Protein / 100 g" label-placement="stacked" name="proteinPer100" type="number" min="0" step="0.1" required value="${escapeHtml(item.proteinPer100)}"></ion-input>
        </ion-item>
      </ion-list>
      <ion-list inset="true">
        <ion-item>
          <ion-checkbox name="girlfriendEats" label-placement="end" ${item.girlfriendEats ? "checked" : ""}>Girlfriend eats this</ion-checkbox>
        </ion-item>
        <ion-item>
          <ion-checkbox name="liquid" label-placement="end" ${item.liquid ? "checked" : ""}>Liquid</ion-checkbox>
        </ion-item>
        <ion-item>
          <ion-checkbox name="placeholder" label-placement="end" ${item.placeholder ? "checked" : ""}>Placeholder values</ion-checkbox>
        </ion-item>
      </ion-list>
      <ion-button expand="block" type="submit">Save food</ion-button>
      ${food ? `<ion-button expand="block" fill="outline" color="danger" type="button" data-action="delete-food" data-id="${escapeHtml(food.id)}">Delete food</ion-button>` : ""}
    </form>
  `;
}

function recipeForm(recipe) {
  const item = recipe || { name: "", meal: "lunch", isShake: false, ingredients: [{ foodId: state.foods[0]?.id || "", grams: 100 }] };
  const options = (selected) =>
    state.foods
      .map((food) => `<ion-select-option value="${escapeHtml(food.id)}" ${food.id === selected ? "selected" : ""}>${escapeHtml(food.name)}</ion-select-option>`)
      .join("");
  return `
    <form class="stack" data-form="recipe" data-id="${escapeHtml(recipe?.id || "")}">
      <ion-list inset="true">
        <ion-item>
          <ion-input label="Name" label-placement="stacked" name="name" required value="${escapeHtml(item.name)}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-select label="Meal" label-placement="stacked" name="meal" interface="popover" value="${escapeHtml(item.meal)}">
            ${["breakfast", "shake", "lunch", "dinner", "snack"]
              .map((meal) => `<ion-select-option value="${meal}">${meal}</ion-select-option>`)
              .join("")}
          </ion-select>
        </ion-item>
        <ion-item>
          <ion-checkbox name="isShake" label-placement="end" ${item.isShake || item.meal === "shake" ? "checked" : ""}>Shake</ion-checkbox>
        </ion-item>
      </ion-list>
      <div class="stack" id="ingredient-list">
        ${item.ingredients
          .map(
            (ing, index) => `
            <ion-list inset="true">
              <ion-item>
                <ion-select label="Food" label-placement="stacked" name="foodId" interface="popover" value="${escapeHtml(ing.foodId)}">
                  ${options(ing.foodId)}
                </ion-select>
              </ion-item>
              <ion-item>
                <ion-input label="Grams" label-placement="stacked" name="grams" type="number" min="1" step="1" value="${escapeHtml(ing.grams)}"></ion-input>
                <ion-button slot="end" fill="clear" color="medium" type="button" data-action="remove-ing" data-index="${index}" aria-label="Remove ingredient">
                  <ion-icon slot="icon-only" name="close-outline" aria-hidden="true"></ion-icon>
                </ion-button>
              </ion-item>
            </ion-list>`
          )
          .join("")}
      </div>
      <ion-button expand="block" fill="outline" type="button" data-action="add-ing">
        <ion-icon slot="start" name="add-outline" aria-hidden="true"></ion-icon>
        Add ingredient
      </ion-button>
      <ion-button expand="block" type="submit">Save recipe</ion-button>
      ${recipe ? `<ion-button expand="block" fill="outline" color="danger" type="button" data-action="delete-recipe" data-id="${escapeHtml(recipe.id)}">Delete recipe</ion-button>` : ""}
    </form>
  `;
}

function renderFoods() {
  setTitle("Foods");
  setBack("");
  const foodsMap = foodsById(state.foods);
  app.innerHTML = `
    <ion-button expand="block" fill="outline" href="#avoids">What do you not eat?</ion-button>
    <ion-segment value="${foodsTab}" data-role="foods" swipe-gesture="false">
      <ion-segment-button value="foods"><ion-label>Foods</ion-label></ion-segment-button>
      <ion-segment-button value="recipes"><ion-label>Recipes</ion-label></ion-segment-button>
    </ion-segment>
    ${
      foodsTab === "foods"
        ? `
          <ion-button expand="block" href="#food-edit">
            <ion-icon slot="start" name="add-outline" aria-hidden="true"></ion-icon>
            Add food
          </ion-button>
          <ion-list inset="true">
            ${state.foods
              .map(
                (food) => `
                <ion-item button detail href="#food-edit/${food.id}">
                  <ion-icon slot="start" name="${food.liquid ? "water-outline" : "nutrition-outline"}" aria-hidden="true"></ion-icon>
                  <ion-label>
                    <h2>${escapeHtml(food.name)}</h2>
                    <p>${escapeHtml(food.store)} · ${escapeHtml(food.packageLabel || food.packageSize + " g")} · ${food.kcalPer100} kcal · ${food.proteinPer100} g protein / 100 g</p>
                    <div class="chips">
                      ${food.placeholder ? chip("Placeholder", "warning") : ""}
                      ${food.girlfriendEats ? chip("She eats", "success") : ""}
                      ${food.liquid ? chip("Liquid", "tertiary") : ""}
                      ${state.avoids.me.foodIds.includes(food.id) ? chip("You skip", "danger") : ""}
                      ${state.avoids.her.foodIds.includes(food.id) ? chip("She skips", "danger") : ""}
                    </div>
                  </ion-label>
                  <ion-note slot="end">${formatEur(food.packagePriceEur)}</ion-note>
                </ion-item>`
              )
              .join("")}
          </ion-list>
        `
        : `
          <ion-button expand="block" href="#recipe-edit">
            <ion-icon slot="start" name="add-outline" aria-hidden="true"></ion-icon>
            Add recipe
          </ion-button>
          <ion-list inset="true">
            ${state.recipes
              .map((recipe) => {
                const totals = recipeTotals(recipe, foodsMap, 1);
                const dinnerOk = recipe.meal !== "dinner" || dinnerOkForBoth(recipe, foodsMap, state.avoids);
                const iSkip = !userCanEatRecipe(recipe, state.avoids);
                const sheSkip = recipeBlockedFor(recipe, state.avoids?.her);
                return `
                  <ion-item button detail href="#recipe-edit/${recipe.id}">
                    <ion-icon slot="start" name="${recipeIsShake(recipe, foodsMap) ? "water-outline" : "restaurant-outline"}" aria-hidden="true"></ion-icon>
                    <ion-label>
                      <h2>${escapeHtml(recipe.name)}</h2>
                      <p>${formatKcal(totals.kcal)} · ${formatProtein(totals.protein)} · ${formatEur(totals.cost)}</p>
                      <div class="chips">
                        ${chip(recipe.meal[0].toUpperCase() + recipe.meal.slice(1), "medium")}
                        ${recipeIsShake(recipe, foodsMap) ? chip("Shake", "tertiary") : ""}
                        ${iSkip ? chip("You do not eat this", "danger") : ""}
                        ${sheSkip ? chip("She does not eat this", "danger") : ""}
                        ${recipe.meal === "dinner" ? chip(dinnerOk ? "Dinner for two" : "Not for dinner", dinnerOk ? "success" : "danger") : ""}
                      </div>
                    </ion-label>
                  </ion-item>`;
              })
              .join("")}
          </ion-list>
        `
    }
  `;
}

function renderShop() {
  setTitle("Shop");
  setBack("");
  if (!state.plan || !state.plan.days.length) {
    app.innerHTML = `
      <ion-card>
        <ion-card-content>Generate a week first. The shopping list uses that plan, including her dinner portions.</ion-card-content>
      </ion-card>
    `;
    return;
  }
  const list = buildShoppingList(state);
  app.innerHTML = `
    <ion-card>
      <ion-card-header>
        <ion-card-subtitle>Week total</ion-card-subtitle>
        <ion-card-title>${formatEur(list.total)}</ion-card-title>
      </ion-card-header>
      <ion-card-content class="muted small">Package prices are placeholders until you check them. Cost is full packages, not loose grams.</ion-card-content>
    </ion-card>
    ${list.groups
      .map(
        (group) => `
        <ion-list inset="true">
          <ion-list-header>
            <ion-label>${escapeHtml(group.store)}</ion-label>
            <ion-note>${formatEur(group.cost)}</ion-note>
          </ion-list-header>
          ${group.items
            .map((item) => {
              const checked = !!state.checkedShop[item.foodId];
              return `
                <ion-item>
                  <ion-checkbox slot="start" data-action="check-shop" data-id="${escapeHtml(item.foodId)}" ${checked ? "checked" : ""} aria-label="${escapeHtml(item.name)}"></ion-checkbox>
                  <ion-label>
                    <h2>${escapeHtml(item.name)}</h2>
                    <p>${Math.round(item.grams)} g · buy ${item.packages} × ${escapeHtml(item.packageLabel)}${item.placeholder ? " · placeholder" : ""}</p>
                  </ion-label>
                  <ion-note slot="end">${formatEur(item.cost)}</ion-note>
                </ion-item>`;
            })
            .join("")}
        </ion-list>`
      )
      .join("")}
  `;
}

function renderWeight() {
  setTitle("Weight");
  setBack("");
  const trend = weightTrend(state.weights);
  app.innerHTML = `
    <ion-card>
      <ion-card-content>
        ${chartSvg(state.weights)}
        <p class="muted small">${
          trend.latest
            ? `Latest ${trend.latest.kg} kg on ${trend.latest.date}. Change since first log: ${trend.change > 0 ? "+" : ""}${trend.change} kg.`
            : "Log a weight to see the trend."
        }</p>
      </ion-card-content>
    </ion-card>
    <form class="stack" data-form="weight">
      <ion-list inset="true">
        <ion-item>
          <ion-input label="Date" label-placement="stacked" name="date" type="date" required value="${defaultWeightDate()}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Weight, kg" label-placement="stacked" name="kg" type="number" min="30" max="250" step="0.1" required value="${escapeHtml(trend.latest?.kg || state.settings.weightKg)}"></ion-input>
        </ion-item>
      </ion-list>
      <ion-button expand="block" type="submit">Save weight</ion-button>
    </form>
    <ion-list inset="true">
      ${trend.points
        .slice()
        .reverse()
        .map(
          (point) => `
          <ion-item>
            <ion-label>
              <h2>${point.kg} kg</h2>
              <p>${escapeHtml(point.date)}</p>
            </ion-label>
            <ion-button slot="end" fill="clear" color="danger" data-action="delete-weight" data-date="${escapeHtml(point.date)}">Delete</ion-button>
          </ion-item>`
        )
        .join("")}
    </ion-list>
  `;
}

function avoidChip(kind, id, name, icon, selected) {
  return `
    <button type="button" class="avoid-chip" data-action="toggle-avoid" data-kind="${kind}" data-id="${escapeHtml(id)}" aria-pressed="${selected ? "true" : "false"}">
      <ion-icon name="${icon}" aria-hidden="true"></ion-icon>
      <span>${escapeHtml(name)}</span>
    </button>
  `;
}

function renderAvoids() {
  setTitle("What do you not eat?");
  setBack("#foods");
  const side = state.avoids?.[avoidWho] || { foodIds: [], recipeIds: [] };
  const foodsMap = foodsById(state.foods);
  app.innerHTML = `
    <ion-card>
      <ion-card-header>
        <ion-card-subtitle>Ingredient warnings</ion-card-subtitle>
        <ion-card-title>What do you not eat?</ion-card-title>
      </ion-card-header>
      <ion-card-content class="muted small">Tap a food or recipe to leave it out. Your choices skip every meal you eat. Her choices skip dinners for two.</ion-card-content>
    </ion-card>
    <ion-segment value="${avoidWho}" data-role="avoids" swipe-gesture="false">
      <ion-segment-button value="me"><ion-label>Me</ion-label></ion-segment-button>
      <ion-segment-button value="her"><ion-label>Girlfriend</ion-label></ion-segment-button>
    </ion-segment>
    <p class="section-label">Foods</p>
    <div class="avoid-grid">
      ${state.foods
        .map((food) => avoidChip("food", food.id, food.name, food.liquid ? "water-outline" : "nutrition-outline", side.foodIds.includes(food.id)))
        .join("")}
    </div>
    <p class="section-label">Recipes</p>
    <div class="avoid-grid">
      ${state.recipes
        .map((recipe) => avoidChip("recipe", recipe.id, recipe.name, recipeIsShake(recipe, foodsMap) ? "water-outline" : "restaurant-outline", side.recipeIds.includes(recipe.id)))
        .join("")}
    </div>
    <p class="muted small">Selected items stay out of the next generated plan. If a saved plan still includes one, generate that day or week again.</p>
    <ion-button expand="block" href="#today">Done</ion-button>
    <p class="credit">Screen pattern from Litebite Meal Plan Tracker by Khushi Shroff, CC BY 4.0. <a href="https://www.figma.com/community/file/1573025095988578251/litebite-meal-plan-tracker">Figma Community</a></p>
  `;
}

function renderTimes() {
  setTitle("Meal times");
  setBack("#today");
  const times = normalizeMealTimes(state.settings.mealTimes);
  const notify = typeof Notification === "undefined" ? "unsupported" : Notification.permission;
  app.innerHTML = `
    <form class="stack" data-form="times">
      <ion-card>
        <ion-card-content>These times show on each meal. Change a time and save. The same times are used every day.</ion-card-content>
      </ion-card>
      <ion-list inset="true">
        ${MEAL_SLOTS.map(
          (slot) => `
          <ion-item>
            <ion-input label="${escapeHtml(slotLabel(slot))}" label-placement="stacked" name="${slot}" type="time" value="${escapeHtml(times[slot])}"></ion-input>
          </ion-item>`
        ).join("")}
        <ion-item>
          <ion-checkbox name="remindersEnabled" label-placement="end" ${state.settings.remindersEnabled ? "checked" : ""}>Remind me at meal times</ion-checkbox>
        </ion-item>
      </ion-list>
      <ion-button expand="block" type="submit">Save times</ion-button>
      <ion-button expand="block" fill="outline" type="button" data-action="enable-notify">Allow notifications</ion-button>
      <p class="muted small">${
        notify === "granted"
          ? "Notifications are allowed. Reminders still need this page to stay open."
          : notify === "denied"
            ? "Notifications are blocked in the browser. The Today screen still shows the reminder."
            : "Allow notifications if you want a browser alert at each meal time. The Today screen reminds you either way."
      }</p>
    </form>
  `;
}

function renderSettings() {
  setTitle("Targets");
  setBack("#today");
  const s = state.settings;
  app.innerHTML = `
    <form class="stack" data-form="settings">
      <ion-card>
        <ion-card-content>${escapeHtml(s.sex)}, ${s.age}, ${s.heightCm} cm, starting ${s.weightKg} kg, ${escapeHtml(s.city)}. Raise the calorie target yourself toward ${s.kcalStepMin}–${s.kcalStepMax} kcal.</ion-card-content>
      </ion-card>
      <ion-button expand="block" fill="outline" type="button" href="#avoids">What do you not eat?</ion-button>
      <ion-button expand="block" fill="outline" type="button" href="#times">Meal times</ion-button>
      <ion-list inset="true">
        <ion-item>
          <ion-input label="Age" label-placement="stacked" name="age" type="number" value="${s.age}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Height, cm" label-placement="stacked" name="heightCm" type="number" value="${s.heightCm}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="City" label-placement="stacked" name="city" value="${escapeHtml(s.city)}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Daily kcal" label-placement="stacked" name="kcalTarget" type="number" min="1200" max="4500" value="${s.kcalTarget}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Protein min, g" label-placement="stacked" name="proteinMin" type="number" value="${s.proteinMin}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Protein max, g" label-placement="stacked" name="proteinMax" type="number" value="${s.proteinMax}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Daily budget, EUR, including her dinner" label-placement="stacked" name="budgetEur" type="number" min="1" step="0.1" value="${s.budgetEur}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="My dinner portion" label-placement="stacked" name="myDinnerPortion" type="number" min="0.5" step="0.1" value="${s.myDinnerPortion}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-input label="Her dinner portion" label-placement="stacked" name="herDinnerPortion" type="number" min="0.5" step="0.1" value="${s.herDinnerPortion}"></ion-input>
        </ion-item>
        <ion-item>
          <ion-checkbox name="preferLiquid" label-placement="end" ${s.preferLiquid ? "checked" : ""}>Prefer shakes and liquids</ion-checkbox>
        </ion-item>
      </ion-list>
      <ion-button expand="block" type="submit">Save targets</ion-button>
      <ion-button expand="block" fill="outline" color="danger" type="button" data-action="reset">Reset starter data</ion-button>
      <p class="credit">UI uses Ionic Framework and Ionicons, MIT license. <a href="https://ionicframework.com/docs">ionicframework.com/docs</a></p>
    </form>
  `;
}

function render() {
  const { screen, id } = route();
  const tab = screen === "settings" || screen === "avoids" || screen === "times"
    ? ""
    : ["today", "plan", "foods", "shop", "weight"].includes(screen)
      ? screen
      : screen === "day"
        ? "plan"
        : screen.startsWith("food") || screen.startsWith("recipe")
          ? "foods"
          : "today";
  markTab(tab);
  if (screen === "today") renderToday();
  else if (screen === "plan") renderPlan();
  else if (screen === "day") renderDay(id);
  else if (screen === "foods") renderFoods();
  else if (screen === "food-edit") {
    setTitle(id ? "Edit food" : "Add food");
    setBack("#foods");
    app.innerHTML = foodForm(state.foods.find((food) => food.id === id));
  } else if (screen === "recipe-edit") {
    setTitle(id ? "Edit recipe" : "Add recipe");
    setBack("#foods");
    app.innerHTML = recipeForm(state.recipes.find((recipe) => recipe.id === id));
  } else if (screen === "shop") renderShop();
  else if (screen === "weight") renderWeight();
  else if (screen === "settings") renderSettings();
  else if (screen === "avoids") renderAvoids();
  else if (screen === "times") renderTimes();
  else renderToday();
  content?.scrollToTop?.(0);
}

function saveTimes(form) {
  const next = {};
  for (const slot of MEAL_SLOTS) {
    const value = String(readValue(form, slot)).slice(0, 5);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      alert(`Enter a time for ${slotLabel(slot).toLowerCase()}.`);
      return;
    }
    next[slot] = value;
  }
  state.settings.mealTimes = next;
  state.settings.remindersEnabled = readChecked(form, "remindersEnabled");
  state.reminded[todayISO()] = [];
  reminderBanner = null;
  persist();
  location.hash = "#today";
  render();
  checkReminders();
}

async function enableNotifications() {
  if (typeof Notification === "undefined") {
    alert("This browser cannot show notifications. The Today screen still shows meal reminders.");
    return;
  }
  const result = await Notification.requestPermission();
  if (route().screen === "times") render();
  if (result !== "granted") {
    alert("Notifications are off. The Today screen still shows meal reminders while the page is open.");
  }
}

function remindedToday() {
  const key = todayISO();
  if (!Array.isArray(state.reminded[key])) state.reminded[key] = [];
  return state.reminded[key];
}

function checkReminders() {
  if (!state.settings.remindersEnabled) return;
  const day = currentDay();
  if (!day) return;
  const due = dueMeals(day.meals, state.settings, remindedToday());
  if (!due.length) return;
  const meal = due[due.length - 1];
  const recipe = recipesById(state.recipes)[meal.recipeId];
  const time = mealTime(state.settings, meal.slot);
  for (const item of due) remindedToday().push(item.slot);
  persist();
  reminderBanner = {
    slot: meal.slot,
    time,
    name: recipe?.name || slotLabel(meal.slot),
  };
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    new Notification(`Time to eat ${slotLabel(meal.slot).toLowerCase()}`, {
      body: `${time} · ${reminderBanner.name}`,
    });
  }
  if (route().screen === "today") render();
}

function saveFood(form) {
  const name = String(readValue(form, "name")).trim();
  if (!name) {
    alert("Enter a food name.");
    return;
  }
  const id = form.dataset.id || uid("food");
  const next = {
    id,
    name,
    store: String(readValue(form, "store")).trim(),
    packageSize: readNumber(form, "packageSize"),
    packageLabel: String(readValue(form, "packageLabel")).trim(),
    packagePriceEur: readNumber(form, "packagePriceEur"),
    kcalPer100: readNumber(form, "kcalPer100"),
    proteinPer100: readNumber(form, "proteinPer100"),
    girlfriendEats: readChecked(form, "girlfriendEats"),
    liquid: readChecked(form, "liquid"),
    placeholder: readChecked(form, "placeholder"),
  };
  const index = state.foods.findIndex((food) => food.id === id);
  if (index >= 0) state.foods[index] = next;
  else state.foods.push(next);
  persist();
  foodsTab = "foods";
  location.hash = "#foods";
}

function collectIngredients(form) {
  const foods = [...form.querySelectorAll("ion-select[name=foodId]")].map((el) => el.value);
  const grams = [...form.querySelectorAll("ion-input[name=grams]")].map((el) => Number(el.value));
  return foods.map((foodId, index) => ({ foodId, grams: grams[index] })).filter((ing) => ing.foodId && ing.grams > 0);
}

function saveRecipe(form) {
  const ingredients = collectIngredients(form);
  if (!ingredients.length) {
    alert("Add at least one ingredient.");
    return;
  }
  const id = form.dataset.id || uid("recipe");
  const meal = readValue(form, "meal");
  const next = {
    id,
    name: String(readValue(form, "name")).trim(),
    meal,
    isShake: readChecked(form, "isShake") || meal === "shake",
    ingredients,
  };
  const index = state.recipes.findIndex((recipe) => recipe.id === id);
  if (index >= 0) state.recipes[index] = next;
  else state.recipes.push(next);
  persist();
  foodsTab = "recipes";
  location.hash = "#foods";
}

function acceptableDay(day) {
  return (
    day.meals.length &&
    Math.abs(day.totals.kcal - state.settings.kcalTarget) <= 180 &&
    day.totals.protein >= state.settings.proteinMin &&
    day.totals.cost <= state.settings.budgetEur &&
    day.totals.shakes >= 1
  );
}

function generateTodayPlan() {
  let day = generateDay(state, todayISO());
  for (let attempt = 0; attempt < 4 && !acceptableDay(day); attempt += 1) {
    day = generateDay(state, todayISO());
  }
  ensureWeekContains(day);
  persist();
  location.hash = "#today";
  render();
}

function generateWeekPlan() {
  state.plan = generateWeek(state, weekStartISO());
  state.checkedShop = {};
  persist();
  location.hash = "#plan";
  render();
}

function recipeDraft(form) {
  return {
    id: form.dataset.id,
    name: readValue(form, "name"),
    meal: readValue(form, "meal"),
    isShake: readChecked(form, "isShake"),
    ingredients: collectIngredients(form),
  };
}

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || button.dataset.action === "check-shop") return;
  const action = button.dataset.action;
  if (action === "gen-today") generateTodayPlan();
  if (action === "gen-week") generateWeekPlan();
  if (action === "gen-date") {
    let day = generateDay(state, button.dataset.date);
    for (let attempt = 0; attempt < 4 && !acceptableDay(day); attempt += 1) {
      day = generateDay(state, button.dataset.date);
    }
    ensureWeekContains(day);
    persist();
    render();
  }
  if (action === "delete-food") {
    const used = state.recipes.some((recipe) => recipe.ingredients.some((ing) => ing.foodId === button.dataset.id));
    if (used) {
      alert("Remove this food from recipes first.");
      return;
    }
    state.foods = state.foods.filter((food) => food.id !== button.dataset.id);
    for (const who of ["me", "her"]) {
      state.avoids[who].foodIds = state.avoids[who].foodIds.filter((id) => id !== button.dataset.id);
    }
    persist();
    location.hash = "#foods";
  }
  if (action === "delete-recipe") {
    state.recipes = state.recipes.filter((recipe) => recipe.id !== button.dataset.id);
    for (const who of ["me", "her"]) {
      state.avoids[who].recipeIds = state.avoids[who].recipeIds.filter((id) => id !== button.dataset.id);
    }
    persist();
    foodsTab = "recipes";
    location.hash = "#foods";
  }
  if (action === "delete-weight") {
    state.weights = state.weights.filter((entry) => entry.date !== button.dataset.date);
    persist();
    render();
  }
  if (action === "add-ing") {
    const form = button.closest("form");
    const draft = recipeDraft(form);
    app.innerHTML = recipeForm({
      ...draft,
      id: form.dataset.id || undefined,
      ingredients: [...draft.ingredients, { foodId: state.foods[0]?.id || "", grams: 50 }],
    });
  }
  if (action === "remove-ing") {
    const form = button.closest("form");
    const draft = recipeDraft(form);
    draft.ingredients.splice(Number(button.dataset.index), 1);
    app.innerHTML = recipeForm({
      ...draft,
      id: form.dataset.id || undefined,
      ingredients: draft.ingredients.length ? draft.ingredients : [{ foodId: state.foods[0]?.id || "", grams: 50 }],
    });
  }
  if (action === "edit-times") {
    location.hash = "#times";
  }
  if (action === "dismiss-reminder") {
    reminderBanner = null;
    render();
  }
  if (action === "enable-notify") {
    enableNotifications();
  }
  if (action === "reset") {
    if (!confirm("Reset foods, recipes, plan, and weight log to the starter data?")) return;
    state = resetState();
    location.hash = "#today";
    render();
  }
  if (action === "toggle-avoid") {
    const who = avoidWho === "her" ? "her" : "me";
    const key = button.dataset.kind === "recipe" ? "recipeIds" : "foodIds";
    const id = button.dataset.id;
    const list = state.avoids[who][key];
    state.avoids[who][key] = list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
    persist();
    render();
  }
});

app.addEventListener("ionChange", (event) => {
  const segment = event.target.closest?.("ion-segment") || (event.target.matches?.("ion-segment") ? event.target : null);
  if (segment?.dataset.role === "dates" && event.detail?.value) {
    location.hash = event.detail.value;
    return;
  }
  if (segment?.dataset.role === "foods" && event.detail?.value) {
    foodsTab = event.detail.value;
    render();
    return;
  }
  if (segment?.dataset.role === "avoids" && event.detail?.value) {
    avoidWho = event.detail.value === "her" ? "her" : "me";
    render();
    return;
  }
  const box = event.target.closest?.("[data-action=check-shop]") || (event.target.dataset?.action === "check-shop" ? event.target : null);
  if (!box) return;
  state.checkedShop[box.dataset.id] = box.checked;
  persist();
});

app.addEventListener("submit", (event) => {
  const form = event.target.closest("form");
  if (!form) return;
  event.preventDefault();
  if (form.dataset.form === "food") saveFood(form);
  if (form.dataset.form === "recipe") saveRecipe(form);
  if (form.dataset.form === "weight") {
    state.weights = upsertWeight(state.weights, readValue(form, "date"), readValue(form, "kg"));
    state.settings.weightKg = readNumber(form, "kg");
    persist();
    render();
  }
  if (form.dataset.form === "times") saveTimes(form);
  if (form.dataset.form === "settings") {
    state.settings = {
      ...DEFAULT_SETTINGS,
      ...state.settings,
      age: readNumber(form, "age"),
      heightCm: readNumber(form, "heightCm"),
      city: String(readValue(form, "city")).trim() || "Tartu",
      kcalTarget: readNumber(form, "kcalTarget"),
      proteinMin: readNumber(form, "proteinMin"),
      proteinMax: readNumber(form, "proteinMax"),
      budgetEur: readNumber(form, "budgetEur"),
      myDinnerPortion: readNumber(form, "myDinnerPortion"),
      herDinnerPortion: readNumber(form, "herDinnerPortion"),
      preferLiquid: readChecked(form, "preferLiquid"),
    };
    persist();
    location.hash = "#today";
  }
});

settingsBtn.addEventListener("click", () => {
  location.hash = "#settings";
});

backBtn.addEventListener("click", (event) => {
  const href = backBtn.getAttribute("href") || backBtn.href;
  if (!href) return;
  event.preventDefault();
  location.hash = href.startsWith("#") ? href : new URL(href, location.href).hash || "#today";
});

tabbar.addEventListener("ionTabButtonClick", (event) => {
  const tab = event.detail?.tab;
  const href = event.detail?.href || (tab ? `#${tab}` : "");
  if (tab === "foods") foodsTab = "foods";
  if (!href) return;
  if (location.hash === href) render();
  else location.hash = href;
});

window.addEventListener("hashchange", render);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkReminders();
});
render();
checkReminders();
setInterval(checkReminders, 20000);

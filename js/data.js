export const STORAGE_KEY = "getfit-meal-v1";

export const DEFAULT_SETTINGS = {
  age: 20,
  sex: "male",
  heightCm: 180,
  weightKg: 70,
  city: "Tartu",
  kcalTarget: 2000,
  proteinMin: 110,
  proteinMax: 140,
  kcalStepMin: 2500,
  kcalStepMax: 2800,
  budgetEur: 10,
  myDinnerPortion: 1.5,
  herDinnerPortion: 1,
  preferLiquid: true,
  remindersEnabled: true,
  mealTimes: {
    breakfast: "08:00",
    shake: "10:30",
    lunch: "13:00",
    snack: "16:30",
    dinner: "19:00",
  },
};

function food(partial) {
  return {
    placeholder: true,
    girlfriendEats: false,
    liquid: false,
    ...partial,
  };
}

export const SEED_FOODS = [
  food({ id: "milk", name: "Milk 2.5%", store: "Maxima", packageSize: 1000, packageLabel: "1 L", packagePriceEur: 1.09, kcalPer100: 50, proteinPer100: 3.3, girlfriendEats: true, liquid: true }),
  food({ id: "kefir", name: "Kefir", store: "Rimi", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 1.29, kcalPer100: 50, proteinPer100: 3.3, girlfriendEats: true, liquid: true }),
  food({ id: "kohupiim", name: "Kohupiim 5%", store: "Coop", packageSize: 380, packageLabel: "380 g", packagePriceEur: 1.49, kcalPer100: 121, proteinPer100: 12, girlfriendEats: true }),
  food({ id: "yogurt", name: "Natural yogurt", store: "Lidl", packageSize: 400, packageLabel: "400 g", packagePriceEur: 0.99, kcalPer100: 61, proteinPer100: 4.2, girlfriendEats: true, liquid: true }),
  food({ id: "eggs", name: "Eggs", store: "Maxima", packageSize: 600, packageLabel: "10 pcs", packagePriceEur: 2.49, kcalPer100: 143, proteinPer100: 12.6, girlfriendEats: true }),
  food({ id: "oats", name: "Oats", store: "Lidl", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 1.19, kcalPer100: 370, proteinPer100: 13, girlfriendEats: true }),
  food({ id: "rye", name: "Rye bread", store: "Rimi", packageSize: 600, packageLabel: "600 g", packagePriceEur: 1.29, kcalPer100: 219, proteinPer100: 6.1, girlfriendEats: true }),
  food({ id: "rice", name: "Rice", store: "Prisma", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 1.49, kcalPer100: 350, proteinPer100: 7.1, girlfriendEats: true }),
  food({ id: "pasta", name: "Pasta", store: "Lidl", packageSize: 500, packageLabel: "500 g", packagePriceEur: 0.89, kcalPer100: 355, proteinPer100: 12, girlfriendEats: true }),
  food({ id: "potato", name: "Potatoes", store: "Maxima", packageSize: 2000, packageLabel: "2 kg", packagePriceEur: 1.79, kcalPer100: 77, proteinPer100: 2, girlfriendEats: true }),
  food({ id: "thigh", name: "Chicken thigh", store: "Rimi", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 4.49, kcalPer100: 177, proteinPer100: 18.4, girlfriendEats: true }),
  food({ id: "breast", name: "Chicken breast", store: "Prisma", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 6.99, kcalPer100: 110, proteinPer100: 23, girlfriendEats: false }),
  food({ id: "mince", name: "Minced meat", store: "Maxima", packageSize: 500, packageLabel: "500 g", packagePriceEur: 3.49, kcalPer100: 220, proteinPer100: 17, girlfriendEats: true }),
  food({ id: "pork", name: "Pork shoulder", store: "Coop", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 5.49, kcalPer100: 242, proteinPer100: 17, girlfriendEats: false }),
  food({ id: "pb", name: "Peanut butter", store: "Lidl", packageSize: 350, packageLabel: "350 g", packagePriceEur: 2.99, kcalPer100: 598, proteinPer100: 25, girlfriendEats: true }),
  food({ id: "banana", name: "Banana", store: "Maxima", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 1.49, kcalPer100: 89, proteinPer100: 1.1, girlfriendEats: true }),
  food({ id: "apple", name: "Apple", store: "Rimi", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 1.29, kcalPer100: 52, proteinPer100: 0.3, girlfriendEats: true }),
  food({ id: "cheese", name: "Cheese", store: "Prisma", packageSize: 500, packageLabel: "500 g", packagePriceEur: 4.99, kcalPer100: 350, proteinPer100: 25, girlfriendEats: true }),
  food({ id: "butter", name: "Butter", store: "Coop", packageSize: 200, packageLabel: "200 g", packagePriceEur: 2.29, kcalPer100: 740, proteinPer100: 0.7, girlfriendEats: true }),
  food({ id: "oil", name: "Sunflower oil", store: "Lidl", packageSize: 920, packageLabel: "1 L", packagePriceEur: 1.99, kcalPer100: 884, proteinPer100: 0, girlfriendEats: true }),
  food({ id: "onion", name: "Onion", store: "Maxima", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 0.99, kcalPer100: 40, proteinPer100: 1.1, girlfriendEats: true }),
  food({ id: "carrot", name: "Carrot", store: "Rimi", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 0.89, kcalPer100: 41, proteinPer100: 0.9, girlfriendEats: true }),
  food({ id: "cabbage", name: "Cabbage", store: "Coop", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 0.79, kcalPer100: 25, proteinPer100: 1.3, girlfriendEats: true }),
  food({ id: "lentils", name: "Lentils", store: "Lidl", packageSize: 500, packageLabel: "500 g", packagePriceEur: 1.49, kcalPer100: 336, proteinPer100: 24, girlfriendEats: false }),
  food({ id: "frozenveg", name: "Frozen vegetables", store: "Prisma", packageSize: 1000, packageLabel: "1 kg", packagePriceEur: 1.99, kcalPer100: 65, proteinPer100: 3.2, girlfriendEats: true }),
];

function recipe(partial) {
  return { isShake: false, ...partial };
}

export const SEED_RECIPES = [
  recipe({
    id: "shake-mass",
    name: "Mass shake",
    meal: "shake",
    isShake: true,
    ingredients: [
      { foodId: "milk", grams: 350 },
      { foodId: "oats", grams: 50 },
      { foodId: "pb", grams: 30 },
      { foodId: "banana", grams: 120 },
    ],
  }),
  recipe({
    id: "shake-kefir",
    name: "Kefir oat shake",
    meal: "shake",
    isShake: true,
    ingredients: [
      { foodId: "kefir", grams: 350 },
      { foodId: "oats", grams: 40 },
      { foodId: "banana", grams: 120 },
      { foodId: "pb", grams: 15 },
    ],
  }),
  recipe({
    id: "shake-kohu",
    name: "Kohupiim banana shake",
    meal: "shake",
    isShake: true,
    ingredients: [
      { foodId: "kohupiim", grams: 180 },
      { foodId: "milk", grams: 250 },
      { foodId: "banana", grams: 120 },
      { foodId: "oats", grams: 20 },
    ],
  }),
  recipe({
    id: "bf-oats",
    name: "Oat porridge with banana",
    meal: "breakfast",
    ingredients: [
      { foodId: "oats", grams: 80 },
      { foodId: "milk", grams: 250 },
      { foodId: "banana", grams: 100 },
    ],
  }),
  recipe({
    id: "bf-eggs",
    name: "Eggs on rye bread",
    meal: "breakfast",
    ingredients: [
      { foodId: "eggs", grams: 120 },
      { foodId: "rye", grams: 80 },
      { foodId: "butter", grams: 8 },
    ],
  }),
  recipe({
    id: "bf-kohu",
    name: "Kohupiim with oats and apple",
    meal: "breakfast",
    ingredients: [
      { foodId: "kohupiim", grams: 200 },
      { foodId: "oats", grams: 40 },
      { foodId: "apple", grams: 120 },
    ],
  }),
  recipe({
    id: "bf-yogurt",
    name: "Yogurt oat bowl",
    meal: "breakfast",
    ingredients: [
      { foodId: "yogurt", grams: 250 },
      { foodId: "oats", grams: 50 },
      { foodId: "banana", grams: 80 },
      { foodId: "pb", grams: 15 },
    ],
  }),
  recipe({
    id: "ln-thigh-rice",
    name: "Chicken thigh rice",
    meal: "lunch",
    ingredients: [
      { foodId: "thigh", grams: 180 },
      { foodId: "rice", grams: 90 },
      { foodId: "frozenveg", grams: 120 },
      { foodId: "oil", grams: 8 },
    ],
  }),
  recipe({
    id: "ln-breast-potato",
    name: "Chicken breast and potatoes",
    meal: "lunch",
    ingredients: [
      { foodId: "breast", grams: 200 },
      { foodId: "potato", grams: 300 },
      { foodId: "oil", grams: 8 },
      { foodId: "carrot", grams: 80 },
    ],
  }),
  recipe({
    id: "ln-lentils",
    name: "Lentil potato bowl",
    meal: "lunch",
    ingredients: [
      { foodId: "lentils", grams: 90 },
      { foodId: "potato", grams: 250 },
      { foodId: "onion", grams: 40 },
      { foodId: "oil", grams: 8 },
    ],
  }),
  recipe({
    id: "ln-pork-rice",
    name: "Pork rice plate",
    meal: "lunch",
    ingredients: [
      { foodId: "pork", grams: 160 },
      { foodId: "rice", grams: 90 },
      { foodId: "cabbage", grams: 120 },
      { foodId: "oil", grams: 8 },
    ],
  }),
  recipe({
    id: "dn-thigh-potato",
    name: "Chicken thigh, potatoes, carrot",
    meal: "dinner",
    ingredients: [
      { foodId: "thigh", grams: 180 },
      { foodId: "potato", grams: 280 },
      { foodId: "carrot", grams: 80 },
      { foodId: "oil", grams: 8 },
      { foodId: "onion", grams: 40 },
    ],
  }),
  recipe({
    id: "dn-pasta-mince",
    name: "Pasta with minced meat",
    meal: "dinner",
    ingredients: [
      { foodId: "pasta", grams: 100 },
      { foodId: "mince", grams: 150 },
      { foodId: "onion", grams: 50 },
      { foodId: "oil", grams: 8 },
      { foodId: "carrot", grams: 60 },
    ],
  }),
  recipe({
    id: "dn-omelette",
    name: "Cabbage omelette with rye",
    meal: "dinner",
    ingredients: [
      { foodId: "eggs", grams: 150 },
      { foodId: "cabbage", grams: 120 },
      { foodId: "cheese", grams: 30 },
      { foodId: "rye", grams: 70 },
      { foodId: "butter", grams: 8 },
    ],
  }),
  recipe({
    id: "dn-rice-mince",
    name: "Rice with minced meat and veg",
    meal: "dinner",
    ingredients: [
      { foodId: "rice", grams: 90 },
      { foodId: "mince", grams: 140 },
      { foodId: "frozenveg", grams: 120 },
      { foodId: "onion", grams: 40 },
      { foodId: "oil", grams: 8 },
    ],
  }),
  recipe({
    id: "dn-pasta-cheese",
    name: "Pasta with cheese and cabbage",
    meal: "dinner",
    ingredients: [
      { foodId: "pasta", grams: 110 },
      { foodId: "cheese", grams: 40 },
      { foodId: "cabbage", grams: 100 },
      { foodId: "butter", grams: 10 },
    ],
  }),
  recipe({
    id: "sn-pb-banana",
    name: "Peanut butter banana rye",
    meal: "snack",
    ingredients: [
      { foodId: "rye", grams: 60 },
      { foodId: "pb", grams: 25 },
      { foodId: "banana", grams: 80 },
    ],
  }),
  recipe({
    id: "sn-kohu",
    name: "Kohupiim apple bowl",
    meal: "snack",
    ingredients: [
      { foodId: "kohupiim", grams: 180 },
      { foodId: "apple", grams: 100 },
    ],
  }),
  recipe({
    id: "sn-kefir",
    name: "Kefir and banana",
    meal: "snack",
    ingredients: [
      { foodId: "kefir", grams: 300 },
      { foodId: "banana", grams: 100 },
    ],
  }),
];

export function emptyAvoids() {
  return {
    me: { foodIds: [], recipeIds: [] },
    her: { foodIds: [], recipeIds: [] },
  };
}

export function createSeedState() {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS, mealTimes: { ...DEFAULT_SETTINGS.mealTimes } },
    foods: SEED_FOODS.map((item) => ({ ...item })),
    recipes: SEED_RECIPES.map((item) => ({
      ...item,
      ingredients: item.ingredients.map((ing) => ({ ...ing })),
    })),
    plan: null,
    weights: [],
    checkedShop: {},
    avoids: emptyAvoids(),
    reminded: {},
  };
}

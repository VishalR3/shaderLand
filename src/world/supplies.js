import { zones } from "./biomes.js";

export const relics = zones.map((zone) => zone + " gem");
export const prices = {
  Stardust: 25,
  Moonpetal: 18,
  Food: 3,
  Herb: 4,
  Wood: 2,
  Hide: 8,
  Artifact: 30,
  Salve: 12,
  ...Object.fromEntries(relics.map((r) => [r, 20])),
};
export const recipes = [
  { name: "Salve", cost: { Herb: 2 }, note: "Restores 55 health" },
  {
    name: "Saddlebags",
    cost: { Hide: 3, Wood: 2 },
    note: "Adds six pack slots",
  },
  {
    name: "Trail coat",
    cost: { Hide: 4, Herb: 2 },
    note: "Reduces predator damage by 30%",
  },
  {
    name: "Camp kitchen",
    cost: { Wood: 5, Artifact: 1 },
    note: "Doubles the benefits of food",
  },
  {
    name: "Scout boots",
    cost: { Coins: 60, Hide: 1 },
    note: "Halves sprint stamina drain",
  },
];
export const storageKey = "wildlands.camp.v1";
export function supplies() {
  return {
    bag: {},
    vault: {},
    gear: [],
    coins: 0,
    collection: [],
    round: 0,
    completed: [],
    mounted: false,
    mission: null,
    drops: [],
    harvested: new Map(),
    pickup: null,
    saveError: false,
  };
}
export function saveCamp(w, store) {
  try {
    const { vault, gear, coins, collection, round, completed } = w;
    (store ?? localStorage).setItem(
      storageKey,
      JSON.stringify({ vault, gear, coins, collection, round, completed }),
    );
    w.saveError = false;
  } catch {
    w.saveError = true;
  }
}
export function loadCamp(w, store) {
  try {
    const data = JSON.parse((store ?? localStorage).getItem(storageKey));
    if (!data) return;
    const count = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
    for (const item of Object.keys(prices))
      if (count(data.vault?.[item])) w.vault[item] = data.vault[item];
    w.coins = count(data.coins);
    w.round = count(data.round);
    for (const key of ["collection", "gear", "completed"])
      if (Array.isArray(data[key]))
        w[key] = data[key].filter((n) => typeof n === "string");
  } catch {
    w.saveError = true;
  }
}
export function slots(bag) {
  return Object.values(bag).reduce((sum, n) => sum + Math.ceil(n / 5), 0);
}
export const capacity = (w) =>
  (w.gear.includes("Saddlebags") ? 18 : 12) +
  (w.companion === "elephant" ? 8 : 0);
function change(bag, key, amount) {
  const n = (bag[key] || 0) + amount;
  if (n > 0) bag[key] = n;
  else delete bag[key];
}
export function add(w, key, n = 1) {
  const next = { ...w.bag };
  change(next, key, n);
  if (slots(next) > capacity(w)) return false;
  w.bag = next;
  return true;
}
export function deposit(w, key) {
  const amount = w.bag[key];
  if (!amount) return;
  change(w.vault, key, amount);
  delete w.bag[key];
  if (relics.includes(key) && !w.collection.includes(key)) {
    w.collection.push(key);
    if (w.collection.length === relics.length) w.coins += 150;
  }
}
export function withdraw(w, key) {
  if (!w.vault[key] || !add(w, key)) return false;
  change(w.vault, key, -1);
  return true;
}
export function sell(w, key) {
  if (!w.vault[key]) return;
  change(w.vault, key, -1);
  w.coins += prices[key];
}
export function consume(w, key) {
  if (!w.bag[key] || !["Food", "Salve"].includes(key)) return;
  change(w.bag, key, -1);
  const scale = w.gear.includes("Camp kitchen") ? 2 : 1;
  w.hp = Math.min(100, w.hp + (key === "Food" ? 15 * scale : 55));
  if (key === "Food") w.stamina = Math.min(100, w.stamina + 35 * scale);
}
export function craft(w, recipe) {
  if (w.gear.includes(recipe.name)) return false;
  const costs = Object.entries(recipe.cost);
  if (
    costs.some(
      ([k, n]) =>
        (k === "Coins" ? w.coins : (w.bag[k] || 0) + (w.vault[k] || 0)) < n,
    )
  )
    return false;
  for (const [k, n] of costs) {
    if (k === "Coins") {
      w.coins -= n;
      continue;
    }
    const fromBag = Math.min(w.bag[k] || 0, n);
    change(w.bag, k, -fromBag);
    change(w.vault, k, fromBag - n);
  }
  if (recipe.name === "Salve") change(w.vault, "Salve", 1);
  else w.gear.push(recipe.name);
  return true;
}

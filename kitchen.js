// Each recipe: [dish name, ingredients, how to make it]
// "a|b" means either one works
const RECIPES = [
  ["Grilled fish with lemon", ["halibut|mackerel|tuna|salmon|cod|fish", "lemon"], "Marinate with lemon and salt, then grill."],
  ["Fish curry", ["halibut|mackerel|salmon|cod|fish", "tomato", "onion|garlic|coconut milk"], "Make a spiced gravy and simmer the fish until fully cooked."],
  ["Tuna sandwich", ["tuna", "bread", "cucumber|onion"], "Mix tuna with chopped vegetables and fill the bread."],
  ["Cheesy pasta", ["pasta|spaghetti|macaroni", "parmesan|cheese|mozzarella|cheddar"], "Boil pasta, toss with cheese and a little pasta water."],
  ["Garlic bread", ["bread|sourdough", "garlic", "butter|cheese|parmesan"], "Spread garlic butter, top with cheese and toast."],
  ["Fruit salad", ["papaya", "banana|apple|mango|kiwi|strawberr(y|ies)|pineapple|orange"], "Chop the fruit and serve chilled."],
  ["Smoothie", ["papaya|banana|mango|strawberr(y|ies)|blueberr(y|ies)|peach", "milk|yogurt|curd"], "Blend and serve immediately."],
  ["Cold coffee", ["coffee", "milk"], "Blend coffee, milk, sugar and ice."],
  ["Vegetable fried rice", ["rice", "carrot|bell pepper|capsicum|cabbage|beans|peas"], "Stir-fry the vegetables, then add cooked rice and heat well."],
  ["Mixed vegetable soup", ["carrot|cabbage|broccoli|spinach|mushroom|zucchini", "onion|garlic|tomato"], "Boil, season and serve hot."],
  ["Stir-fried vegetables", ["bell pepper|capsicum|broccoli|zucchini|mushroom|cabbage|carrot", "oil|garlic"], "Cook on high heat so they stay crunchy."],
  ["Tomato soup", ["tomato", "garlic|onion|butter"], "Cook, blend and season."],
  ["Paneer or cheese wrap", ["paneer|feta|cheese", "bell pepper|capsicum|onion|cucumber"], "Fill a roti or wrap and toast."],
  ["Omelette", ["egg", "onion|tomato|bell pepper|spinach|mushroom|cheese"], "Beat eggs, add the filling and cook through."],
  ["French toast", ["bread", "egg", "milk"], "Dip bread in egg and milk, then pan fry."],
  ["Curd rice", ["rice", "curd|yogurt"], "Mix, add tempering and serve cool."],
  ["Chicken curry", ["chicken", "tomato|onion|yogurt|curd"], "Cook in spiced gravy until fully done."],
  ["Mashed potato cutlets", ["potato", "bread|flour|onion|peas"], "Mash, shape and shallow fry."],
  ["Kheer", ["milk", "rice|vermicelli"], "Simmer slowly with sugar."],
  ["Pancakes", ["flour", "milk|egg|banana"], "Whisk into a batter and cook on a pan."]
];

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// Does the food name match this ingredient (like "tuna|salmon")?
const matches = (food, ingredient) => new RegExp(`\\b(${ingredient})(s|es)?\\b`, "i").test(food);

function recipeCards(foods) {
  return RECIPES.map(([name, needs, how]) => {
    const have = [], missing = [];
    needs.forEach(n => {
      const food = foods.find(f => matches(f, n));
      if (food) have.push(food);
      else missing.push(n.split("|")[0].replace("(y|ies)", "y"));
    });
    return {name, how, have: [...new Set(have)], missing};
  }).filter(r => r.have.length)
    .sort((a, b) => b.have.length - a.have.length || a.missing.length - b.missing.length)
    .slice(0, 9)
    .map(r => {
      const card = el("div", "", "product");
      card.append(el("b", r.name), el("span", "Uses: " + r.have.join(", ")));
      if (r.missing.length) card.append(el("small", "Also need: " + r.missing.join(", ")));
      card.append(el("small", r.how));
      addPhoto(card, r.name);
      const view = el("button", "View recipe");
      view.type = "button";
      card.append(view);
      card.classList.add("clickable");
      card.onclick = () => openRecipe(r);
      return card;
    });
}

// Suggestions from excess stock that is not expired
function showKitchen() {
  const extra = items.map(calculate).filter(x => x.risk > 0 && x.days >= 0)
    .sort((a, b) => b.loss - a.loss).map(x => x.item);
  const cards = recipeCards(extra);
  document.getElementById("specials").replaceChildren(...cards);
  if (!cards.length) document.getElementById("specials").textContent = "No recipe ideas for the extra stock right now.";
}

// Suggestions from leftovers typed by the user
document.getElementById("leftForm").onsubmit = e => {
  e.preventDefault();
  const foods = document.getElementById("left").value.split(",").map(f => f.trim()).filter(Boolean);
  const cards = recipeCards(foods);
  document.getElementById("leftIdeas").replaceChildren(...cards);
  if (!cards.length) document.getElementById("leftIdeas").textContent = "No recipe found. Try names like rice, tomato, bread or milk.";
};

// ---------- Dish photos from TheMealDB + Wikipedia + SVG fallback ----------
const PHOTO_SEARCH = {
  "Grilled fish with lemon": "fish", "Fish curry": "fish curry", "Tuna sandwich": "tuna",
  "Cheesy pasta": "pasta", "Garlic bread": "bread", "Fruit salad": "fruit salad", "Smoothie": "smoothie",
  "Cold coffee": "iced coffee", "Vegetable fried rice": "fried rice", "Mixed vegetable soup": "soup",
  "Stir-fried vegetables": "stir fry", "Tomato soup": "tomato soup", "Paneer or cheese wrap": "wrap",
  "Omelette": "omelette", "French toast": "french toast", "Curd rice": "curd rice",
  "Chicken curry": "chicken curry", "Mashed potato cutlets": "potato", "Kheer": "kheer",
  "Pancakes": "pancakes"
};

const WIKI_TITLES = {
  "Cold coffee": "Iced_coffee",
  "Iced black coffee": "Iced_coffee",
  "Lemon coffee": "Mazagran_(drink)",
  "Mocha": "Caffè_mocha",
  "Coffee banana smoothie": "Smoothie",
  "Coffee jelly": "Coffee_jelly",
  "Coffee popsicles": "Ice_pop",
  "Fruit salad": "Fruit_salad",
  "Smoothie": "Smoothie",
  "Papaya smoothie": "Smoothie",
  "Papaya lassi": "Lassi",
  "Papaya chaat": "Chaat",
  "Papaya halwa": "Halva",
  "Papaya jam": "Fruit_preserves",
  "Papaya popsicles": "Ice_pop",
  "Papaya salsa": "Salsa_(sauce)",
  "Strawberry milkshake": "Milkshake",
  "Strawberry jam": "Fruit_preserves",
  "Strawberry lassi": "Lassi",
  "Strawberry French toast": "French_toast",
  "Strawberry compote": "Compote",
  "Strawberry sandwich": "Fruit_sandwich",
  "Strawberry popsicles": "Ice_pop",
  "Curd rice": "Curd_rice",
  "Kheer": "Kheer",
  "Matar paneer": "Matar_paneer",
  "Peas pulao": "Pilaf",
  "Aloo matar": "Aloo_matar",
  "Aloo paratha": "Aloo_paratha",
  "Peas paratha": "Paratha",
  "Cabbage paratha": "Paratha",
  "Onion paratha": "Paratha",
  "Peas upma": "Upma",
  "Bread upma": "Upma",
  "Bread pakora": "Bread_pakora",
  "Cabbage pakora": "Pakora",
  "Onion pakora": "Pakora",
  "Masala chai": "Masala_chai",
  "Homemade paneer": "Paneer",
  "Masala chaas": "Chaas",
  "Kadhi": "Kadhi",
  "Onion uttapam": "Uttapam",
  "Buttermilk idli": "Idli",
  "Lemon rice": "Chitranna",
  "Tomato rice": "Tomato_rice",
  "Cabbage poriyal": "Poriyal",
  "Grape juice": "Grape_juice",
  "Grape raita": "Raita",
  "Pineapple raita": "Raita",
  "Pineapple juice": "Pineapple_juice",
  "Pineapple sheera": "Suji_ka_halwa",
  "Peach iced tea": "Iced_tea",
  "Tomato bruschetta": "Bruschetta",
  "Caprese salad": "Caprese_salad",
  "Mozzarella sticks": "Mozzarella_sticks",
  "Grilled cheese sandwich": "Grilled_cheese",
  "Bread pudding": "Bread_pudding",
  "Croutons": "Crouton",
  "Coleslaw": "Coleslaw",
  "Jeera aloo": "Jeera_aloo",
  "Potato wedges": "Potato_wedges",
  "Tomato chutney": "Tomato_chutney",
  "Garlic bread": "Garlic_bread",
  "Tomato soup": "Tomato_soup",
  "Mixed vegetable soup": "Vegetable_soup",
  "Onion soup": "French_onion_soup",
  "Potato soup": "Potato_soup",
  "Green peas soup": "Pea_soup",
  "Cabbage soup": "Cabbage_soup",
  "Paneer or cheese wrap": "Wrap_(food)",
  "Tuna melt": "Tuna_melt",
  "Tuna salad": "Tuna_salad"
};

const photoCache = {};

// Ingredient names as TheMealDB knows them
const API_NAMES = {
  pea: "Peas", curd: "Yogurt", buttermilk: "Milk", grape: "Grapes", fish: "Salmon",
  halibut: "Salmon", "strawberr(y|ies)": "Strawberries", "eggs?": "Eggs"
};
const apiName = ingredient => {
  const first = ingredient.split("|")[0];
  return API_NAMES[first] || first[0].toUpperCase() + first.slice(1);
};
const needsOf = dish => RECIPES.find(r => r[0] === dish)?.[1] || [];

const apiCache = {};
const wikiCache = {};
const usedPhotos = new Set();

function getMeals(path) {
  apiCache[path] ||= fetch("https://www.themealdb.com/api/json/v1/1/" + path)
    .then(res => res.json())
    .then(data => data.meals || [])
    .catch(() => []);
  return apiCache[path];
}

function getWikiSummary(title) {
  wikiCache[title] ||= fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(title))
    .then(res => (res.ok ? res.json() : null))
    .then(data => data && data.thumbnail && data.thumbnail.source ? {
      strMeal: data.title || title.replace(/_/g, " "),
      strMealThumb: data.thumbnail.source,
      source: "Wikipedia"
    } : null)
    .catch(() => null);
  return wikiCache[title];
}

function dishSvgDataUrl(dish) {
  const idx = Math.max(0, RECIPES.findIndex(r => r[0] === dish));
  const hue = (idx * 137) % 360;
  const icons = needsOf(dish).slice(0, 3).map(n => {
    const key = apiName(n).toLowerCase();
    return ICONS[key] || ICONS[n.split("|")[0].toLowerCase()] || "\u{1F37D}\uFE0F";
  }).join(" ");
  const safeDish = dish.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="hsl(${hue},65%,92%)"/>
      <stop offset="100%" stop-color="hsl(${(hue + 40) % 360},60%,84%)"/>
    </linearGradient></defs>
    <rect width="400" height="240" rx="16" fill="url(#g)"/>
    <text x="200" y="108" text-anchor="middle" font-size="52">${icons || "\u{1F372}"}</text>
    <text x="200" y="168" text-anchor="middle" font-family="system-ui,sans-serif" font-size="20" font-weight="700" fill="#17261c">${safeDish.slice(0, 28)}</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

// Try TheMealDB dish search -> Wikipedia food photo -> TheMealDB ingredient meal -> reuse match
async function searchPhoto(dish) {
  const idx = Math.max(0, RECIPES.findIndex(r => r[0] === dish));
  const query = PHOTO_SEARCH[dish] || dish;

  // 1. Exact/mapped dish name in TheMealDB
  const directMeals = await getMeals("search.php?s=" + encodeURIComponent(query));
  const unusedDirect = directMeals.find(m => !usedPhotos.has(m.strMealThumb));
  if (unusedDirect) {
    usedPhotos.add(unusedDirect.strMealThumb);
    return {...unusedDirect, source: "TheMealDB"};
  }

  // 2. Wikipedia dish photo (covers Indian, fruit, drink & snack dishes)
  const wikiKey = WIKI_TITLES[dish] || dish.replace(/ /g, "_");
  const wikiMeal = await getWikiSummary(wikiKey);
  if (wikiMeal) return wikiMeal;

  // 3. TheMealDB by main ingredient
  const main = apiName(needsOf(dish)[0] || dish);
  const ingPaths = [
    "search.php?s=" + encodeURIComponent(main),
    "filter.php?i=" + encodeURIComponent(main.replace(/ /g, "_"))
  ];
  let fallbackPool = directMeals;
  for (const path of ingPaths) {
    const meals = await getMeals(path);
    if (!fallbackPool.length && meals.length) fallbackPool = meals;
    const meal = meals.find(m => !usedPhotos.has(m.strMealThumb));
    if (meal) {
      usedPhotos.add(meal.strMealThumb);
      return {...meal, source: "TheMealDB"};
    }
  }

  // 4. Reuse a matching meal photo rather than showing no image
  if (fallbackPool.length) {
    const picked = fallbackPool[idx % fallbackPool.length];
    return {...picked, source: "TheMealDB"};
  }
  return null;
}

function findPhoto(dish) {
  photoCache[dish] ||= searchPhoto(dish).catch(() => {
    delete photoCache[dish];
    return null;
  });
  return photoCache[dish];
}

// No unused photo: make a picture that is unique to this recipe
function ingredientPicture(dish) {
  const box = document.createElement("div"), row = document.createElement("div"), title = document.createElement("b");
  const number = Math.max(0, RECIPES.findIndex(r => r[0] === dish));
  box.className = "collage";
  box.style.background = `hsl(${(number * 137) % 360}, 60%, 90%)`;
  row.append(...needsOf(dish).slice(0, 3).map(n => foodImage(apiName(n))));
  title.textContent = dish;
  box.append(row, title);
  return box;
}

async function addPhoto(card, dish) {
  const img = document.createElement("img");
  img.alt = dish;
  img.src = dishSvgDataUrl(dish);
  img.onerror = () => { img.src = dishSvgDataUrl(dish); };
  const credit = el("small", "Recipe illustration", "credit");
  card.prepend(img, credit);

  const meal = await findPhoto(dish);
  if (!meal || !card.isConnected) return;
  img.src = meal.strMealThumb;
  img.alt = meal.strMeal;
  credit.textContent = `Photo: ${meal.strMeal} (${meal.source || "TheMealDB"})`;
}

// ---------- Item pictures ----------
const ICONS = {
  "pasta": "\u{1F35D}", "bell pepper": "\u{1FAD1}", "grapes": "\u{1F347}", "grape": "\u{1F347}",
  "peach": "\u{1F351}", "halibut": "\u{1F41F}", "mackerel": "\u{1F41F}", "tuna": "\u{1F41F}",
  "fish": "\u{1F41F}", "salmon": "\u{1F41F}", "peas": "\u{1FAD1}", "pea": "\u{1FAD1}",
  "rice": "\u{1F35A}", "wild rice": "\u{1F35A}", "bread": "\u{1F35E}", "multigrain bread": "\u{1F35E}",
  "cheese": "\u{1F9C0}", "mozzarella": "\u{1F9C0}", "mozzarella cheese": "\u{1F9C0}", "parmesan": "\u{1F9C0}",
  "parmesan cheese": "\u{1F9C0}", "paneer": "\u{1F9C0}", "milk": "\u{1F95B}", "buttermilk": "\u{1F95B}",
  "yogurt": "\u{1F963}", "curd": "\u{1F963}", "coffee": "\u2615", "black coffee": "\u2615",
  "tomato": "\u{1F345}", "onion": "\u{1F9C5}", "potato": "\u{1F954}", "papaya": "\u{1F96D}",
  "pineapple": "\u{1F34D}", "cabbage": "\u{1F96C}", "strawberries": "\u{1F353}", "strawberry": "\u{1F353}",
  "lemon": "\u{1F34B}", "garlic": "\u{1F9C4}", "egg": "\u{1F95A}", "eggs": "\u{1F95A}",
  "butter": "\u{1F9C8}", "chicken": "\u{1F357}", "flour": "\u{1F33E}", "banana": "\u{1F34C}",
  "sugar": "\u{1F36C}", "oil": "\u{1FAD2}", "salt": "\u{1F9C2}"
};
const IMAGE_NAMES = {
  "Parmesan Cheese": "Parmesan",
  "Curd": "Yogurt",
  "Halibut": "Salmon",
  "Wild Rice": "Rice",
  "Multigrain Bread": "Bread",
  "Mozzarella Cheese": "Mozzarella",
  "Black Coffee": "Coffee",
  "Pasta": "Spaghetti",
  "Bell Pepper": "Red Pepper",
  "Bell pepper": "Red Pepper"
};
const MISSING_REMOTE_INGREDIENTS = new Set(["grapes", "grape", "peach", "peaches"]);

function foodImage(name) {
  const mapped = IMAGE_NAMES[name] || name;
  if (MISSING_REMOTE_INGREDIENTS.has(mapped.toLowerCase())) {
    return el("div", ICONS[mapped.toLowerCase()] || name[0].toUpperCase(), "noimg");
  }
  const img = document.createElement("img");
  img.className = "food";
  img.alt = name;
  img.loading = "lazy";
  const file = mapped.replace(/ /g, "_");
  img.src = `https://www.themealdb.com/images/ingredients/${encodeURIComponent(file)}-small.png`;
  img.onerror = () => img.replaceWith(el("div", ICONS[name.toLowerCase()] || ICONS[mapped.toLowerCase()] || name[0].toUpperCase(), "noimg"));
  return img;
}

// ---------- Recipe steps ----------
const STEPS = {
  "Grilled fish with lemon": ["Clean the fish and pat it dry.", "Rub with salt, pepper, oil and lemon. Rest 15 minutes.", "Grill on medium heat, turning once, until cooked through."],
  "Fish curry": ["Fry onion and garlic in oil.", "Add tomato and spices and cook into a thick gravy.", "Add the fish and simmer until cooked through."],
  "Tuna sandwich": ["Drain cooked or canned tuna.", "Mix with chopped onion or cucumber and a little curd.", "Fill the bread and serve."],
  "Cheesy pasta": ["Boil the pasta in salted water.", "Drain, keeping a little water.", "Toss with cheese and the saved water."],
  "Garlic bread": ["Mix chopped garlic into soft butter.", "Spread on bread and add cheese.", "Toast until golden."],
  "Fruit salad": ["Wash the fruit well.", "Peel and chop into small pieces.", "Mix with a little lemon and serve cold."],
  "Smoothie": ["Chop the fruit.", "Add milk or yogurt.", "Blend until smooth and serve."],
  "Cold coffee": ["Dissolve coffee in a little warm water.", "Add cold milk, sugar and ice.", "Blend until frothy."],
  "Vegetable fried rice": ["Chop the vegetables.", "Stir-fry them in hot oil.", "Add cooked rice and sauce, and heat well."],
  "Mixed vegetable soup": ["Chop the vegetables, onion and garlic.", "Boil in water with salt until soft.", "Season with pepper and serve hot."],
  "Stir-fried vegetables": ["Cut the vegetables evenly.", "Heat oil with garlic.", "Toss on high heat until just tender."],
  "Tomato soup": ["Cook tomato, onion and garlic in butter.", "Blend and strain.", "Boil again, season and serve."],
  "Paneer or cheese wrap": ["Chop the vegetables and cheese or paneer.", "Fill a roti or wrap.", "Toast both sides on a pan."],
  "Omelette": ["Beat the eggs with salt.", "Add chopped vegetables or cheese.", "Cook on a pan until set."],
  "French toast": ["Whisk egg, milk and a little sugar.", "Dip each bread slice.", "Pan fry both sides until golden."],
  "Curd rice": ["Mash cooked rice lightly.", "Mix in curd and salt.", "Add tempering and serve cool."],
  "Chicken curry": ["Fry onion, then add tomato and spices.", "Add chicken and yogurt.", "Cover and cook until fully done."],
  "Mashed potato cutlets": ["Boil and mash the potato.", "Mix with onion, peas and spices, then shape.", "Coat in bread crumbs and shallow fry."],
  "Kheer": ["Boil the milk.", "Add rice or vermicelli and simmer slowly.", "Add sugar and cardamom."],
  "Pancakes": ["Whisk flour, milk and egg or banana.", "Pour onto a hot pan.", "Flip when bubbles appear."]
};
const PICTURED = ["Lemon", "Salt", "Pepper", "Oil", "Onion", "Garlic", "Tomato", "Tuna", "Cucumber", "Bread",
  "Cheese", "Butter", "Milk", "Yogurt", "Coffee", "Sugar", "Rice", "Eggs", "Chicken", "Potato", "Flour", "Banana", "Paneer",
  "Halibut", "Mackerel", "Parmesan", "Mozzarella", "Papaya", "Strawberries", "Peas", "Grapes", "Peach", "Cabbage", "Pineapple"];

const popup = document.createElement("dialog");
document.body.append(popup);

async function openRecipe(r) {
  const close = el("button", "Close");
  close.type = "button";
  close.onclick = () => popup.close();

  const ingredients = el("p", [r.have.length ? "Uses: " + r.have.join(", ") : "", r.missing.length ? "Also need: " + r.missing.join(", ") : ""].filter(Boolean).join(" | "));
  const list = document.createElement("ol");
  list.append(...(STEPS[r.name] || [r.how]).map(text => {
    const li = el("li", text);
    const pics = el("div", "", "pics");
    PICTURED.filter(p => matches(text, p === "Eggs" ? "egg" : p)).forEach(p => pics.append(foodImage(p)));
    li.append(pics);
    return li;
  }));

  const hero = document.createElement("img");
  hero.className = "hero";
  hero.src = dishSvgDataUrl(r.name);
  hero.alt = r.name;
  hero.onerror = () => { hero.src = dishSvgDataUrl(r.name); };
  const credit = el("small", "Recipe illustration", "credit");

  popup.replaceChildren(el("h2", r.name), hero, credit, ingredients, list, close);
  popup.showModal();

  const meal = await findPhoto(r.name);
  if (!popup.open || popup.querySelector("h2").textContent !== r.name || !meal) return;
  hero.src = meal.strMealThumb;
  hero.alt = meal.strMeal;
  credit.textContent = `Photo: ${meal.strMeal} (${meal.source || "TheMealDB"})`;
  if (meal.strYoutube) {
    const link = el("a", "Watch a video of a related dish: " + meal.strMeal);
    Object.assign(link, {href: meal.strYoutube, target: "_blank", rel: "noopener"});
    close.before(link, document.createElement("br"));
  }
}

// ---------- Name suggestions while typing (after the last comma) ----------
const COMMON = ["rice", "bread", "milk", "curd", "egg", "tomato", "onion", "garlic", "potato", "carrot", "cheese",
  "paneer", "chicken", "fish", "tuna", "pasta", "flour", "banana", "papaya", "lemon", "coffee", "butter", "bell pepper"];
const leftInput = document.getElementById("left");
const hints = document.createElement("div");
hints.className = "hints";
leftInput.after(hints);
leftInput.autocomplete = "off";

leftInput.oninput = () => {
  const parts = leftInput.value.split(",");
  const word = parts.pop().trim().toLowerCase();
  const used = parts.map(p => p.trim().toLowerCase());
  const names = [...new Set([...COMMON, ...items.map(x => x.item.toLowerCase())])];
  const found = word ? names.filter(n => n.includes(word) && n !== word && !used.includes(n))
    .sort((a, b) => b.startsWith(word) - a.startsWith(word)).slice(0, 6) : [];
  hints.replaceChildren(...found.map(n => {
    const chip = el("button", n);
    chip.type = "button";
    chip.onclick = () => {
      leftInput.value = [...used, n].join(", ") + ", ";
      hints.replaceChildren();
      leftInput.focus();
    };
    return chip;
  }));
};

// ---------- Recipe book: one recipe per line ----------
// Name ; ingredients ; step / step / step
const MORE = `
Pan-seared halibut;halibut,butter,lemon;Pat the halibut dry and salt it./Sear in a hot pan until golden on both sides and cooked through./Finish with butter and lemon.
Halibut tikka;halibut,curd|yogurt|buttermilk;Cut into cubes and coat in spiced curd./Rest 20 minutes in the fridge./Grill until cooked through.
Halibut tomato bake;halibut,tomato,onion;Layer sliced onion and tomato in a tray./Place the halibut on top and season./Bake until the fish flakes easily.
Parmesan crusted halibut;halibut,parmesan;Season the halibut./Press grated parmesan on top./Bake until golden and cooked through.
Halibut fish cakes;halibut,potato,onion;Boil the potato and cook the fish./Mash with chopped onion and spices./Shape and shallow fry.
Buttermilk fried fish;halibut|mackerel|fish,buttermilk;Soak fish pieces in buttermilk in the fridge./Coat in spiced flour./Fry until crisp and cooked through.
Tandoori mackerel;mackerel,curd|yogurt|buttermilk,lemon;Slit the cleaned fish./Coat in spiced curd and lemon./Grill until charred and cooked through.
Mackerel tawa fry;mackerel,garlic|onion;Rub the fish with garlic and chilli paste./Rest 15 minutes in the fridge./Pan fry both sides until crisp.
Mackerel rice bowl;mackerel,rice,onion;Cook the rice./Pan fry the mackerel and flake it, removing bones./Serve over rice with sliced onion.
Mackerel tomato stew;mackerel,tomato,potato;Cook onion, tomato and potato in spices./Add water and simmer until soft./Add the fish and cook through.
Mackerel on toast;mackerel,bread,tomato;Cook and flake the mackerel, removing bones./Toast the bread./Top with fish and chopped tomato.
Mackerel cutlets;mackerel,potato,bread;Cook the fish and remove bones./Mix with mashed potato and spices./Coat in bread crumbs and shallow fry.
Pineapple fish curry;mackerel|halibut|fish,pineapple,onion;Fry onion with spices./Add pineapple and water and simmer./Add fish and cook through.
Tuna pasta;tuna,pasta,tomato;Boil the pasta./Warm tuna in a tomato sauce./Toss together.
Tuna salad;tuna,onion,tomato;Drain the cooked or canned tuna./Chop onion and tomato./Mix with lemon, salt and pepper.
Tuna fried rice;tuna,rice,pea;Fry peas and onion./Add cooked rice and tuna./Heat well and season.
Tuna potato patties;tuna,potato;Mash boiled potato./Mix in cooked tuna and spices./Shape and pan fry.
Tuna melt;tuna,bread,mozzarella|cheese;Spread tuna mix on bread./Top with cheese./Toast until the cheese melts.
Tuna pepper masala;tuna,onion,tomato;Fry onion until brown./Add tomato, pepper and spices./Stir in tuna and cook through.
Parmesan potatoes;parmesan,potato;Cut potatoes into wedges./Toss with oil and parmesan./Roast until crisp.
Parmesan garlic toast;parmesan,bread;Mix butter, garlic and parmesan./Spread on bread./Toast until golden.
Parmesan tomato pasta;parmesan,pasta,tomato;Boil the pasta./Make a quick tomato sauce./Toss and top with parmesan.
Parmesan peas rice;parmesan,rice,pea;Cook rice with a little extra water./Stir in peas and butter./Finish with parmesan.
Parmesan cabbage roast;parmesan,cabbage;Cut cabbage into wedges./Brush with oil and roast./Sprinkle parmesan and roast until golden.
Parmesan crisps;parmesan;Grate the cheese./Make small heaps on a lined tray./Bake until golden, then cool.
Parmesan omelette;parmesan,egg;Beat eggs with grated parmesan./Pour into a buttered pan./Cook until set.
Papaya smoothie;papaya,milk;Chop ripe papaya./Blend with cold milk./Serve at once.
Papaya lassi;papaya,curd|yogurt|buttermilk;Chop ripe papaya./Blend with curd or buttermilk and sugar./Serve chilled.
Papaya chaat;papaya;Cube ripe papaya./Add lemon, salt and chaat masala./Serve at once.
Papaya halwa;papaya,milk;Mash ripe papaya./Cook with ghee until thick./Add milk and sugar and cook until it holds together.
Papaya jam;papaya;Mash ripe papaya./Simmer with sugar and lemon until thick./Cool and keep in the fridge.
Papaya popsicles;papaya;Blend papaya with a little sugar./Pour into moulds./Freeze until firm.
Papaya salsa;papaya,onion,tomato;Dice papaya, onion and tomato./Add lemon and salt./Serve with snacks or grilled fish.
Strawberry milkshake;strawberr(y|ies),milk;Wash and trim the strawberries./Blend with milk and sugar./Serve cold.
Strawberry jam;strawberr(y|ies);Chop the strawberries./Simmer with sugar and lemon until thick./Cool and refrigerate.
Strawberry lassi;strawberr(y|ies),curd|yogurt|buttermilk;Wash the strawberries./Blend with curd or buttermilk and sugar./Serve chilled.
Strawberry French toast;strawberr(y|ies),bread,milk;Dip bread in sweet milk and egg or custard mix./Pan fry until golden./Top with sliced strawberries.
Strawberry compote;strawberr(y|ies);Halve the strawberries./Simmer with a little sugar./Serve on pancakes or curd.
Strawberry sandwich;strawberr(y|ies),bread;Slice the strawberries./Spread cream or butter on bread./Fill and serve.
Strawberry popsicles;strawberr(y|ies);Blend strawberries with sugar./Pour into moulds./Freeze until firm.
Matar paneer;pea,tomato,onion;Fry onion and tomato with spices./Add peas and water and simmer./Add paneer and cook briefly.
Peas pulao;pea,rice;Fry whole spices and onion./Add washed rice, peas and water./Cover and cook until done.
Green peas soup;pea,onion,milk;Saute onion and add peas./Boil and blend./Add milk, season and warm.
Aloo matar;pea,potato,tomato;Fry spices and tomato./Add potato, peas and water./Cook until soft.
Peas cutlet;pea,potato,bread;Mash peas and boiled potato./Add spices and shape./Coat in crumbs and shallow fry.
Peas paratha;pea;Mash boiled peas with spices./Stuff into wheat dough and roll./Cook on a tawa with ghee.
Peas upma;pea,onion;Roast semolina and set aside./Fry onion and peas and add water./Stir in semolina and cook.
Grape juice;grape;Wash the grapes well./Blend and strain./Add lemon and serve cold.
Frozen grapes;grape;Wash and dry the grapes./Spread on a tray./Freeze for a few hours.
Grape jam;grape;Mash washed grapes./Simmer with sugar until thick./Cool and refrigerate.
Grape raita;grape,curd|yogurt|buttermilk;Halve the grapes./Whisk curd with salt and cumin./Mix and chill.
Grape and cheese salad;grape,mozzarella|parmesan|cheese;Halve the grapes./Cube or shave the cheese./Toss with pepper and a little oil.
Grape smoothie;grape,milk|curd|yogurt;Wash the grapes./Blend with milk or curd./Strain if you like and serve.
Grape sharbat;grape,lemon;Blend and strain the grapes./Add lemon, sugar and cold water./Serve over ice.
Bread pizza;bread,mozzarella|cheese,tomato;Spread tomato sauce on bread./Add onion and cheese./Toast until the cheese melts.
Bread upma;bread,onion,tomato;Cube the bread./Fry onion, tomato and spices./Toss the bread in and heat.
Bread pudding;bread,milk;Cube bread into a dish./Pour sweet milk custard over it./Bake until set.
Grilled cheese sandwich;bread,mozzarella|cheese;Butter the bread./Fill with cheese./Toast until golden.
Bread pakora;bread,potato;Fill bread with spiced mashed potato./Dip in gram flour batter./Fry until golden.
Croutons;bread;Cube the bread./Toss with oil and salt./Bake until crisp.
Wild rice salad;rice,tomato,onion;Cook wild rice until tender and cool it quickly./Add chopped tomato and onion./Dress with lemon and oil.
Lemon rice;rice,lemon;Cook the rice./Temper mustard seeds and turmeric./Mix in rice and lemon juice.
Tomato rice;rice,tomato,onion;Fry onion and tomato with spices./Add rice and water./Cover and cook.
Cabbage rice;rice,cabbage;Stir-fry shredded cabbage./Add cooked rice and spices./Heat well.
Buttermilk rice;rice,buttermilk;Mash cooked rice lightly./Mix with buttermilk and salt./Add tempering and serve.
Cheesy rice balls;rice,mozzarella|cheese;Mix cooked rice with seasoning./Stuff with cheese and shape./Coat in crumbs and fry.
Mushroom wild rice soup;rice,milk,onion;Saute onion and mushrooms./Add wild rice and water and simmer until soft./Stir in milk and season.
Peach smoothie;peach,milk|curd|yogurt;Remove the stone and chop./Blend with milk or curd./Serve cold.
Peach iced tea;peach,lemon;Simmer chopped peach with sugar and water./Mix with cooled black tea and lemon./Serve over ice.
Peach jam;peach;Chop the peaches./Simmer with sugar and lemon until thick./Cool and refrigerate.
Grilled peaches;peach;Halve and stone the peaches./Brush with butter./Grill until soft.
Peach salsa;peach,onion,tomato;Dice everything./Add lemon and salt./Rest 10 minutes and serve.
Peach crumble;peach;Slice peaches into a dish./Top with flour, butter and sugar crumbs./Bake until golden.
Cabbage poriyal;cabbage,onion;Shred the cabbage./Temper mustard seeds and onion./Cook cabbage until just soft.
Cabbage paratha;cabbage;Grate cabbage and add spices./Mix into wheat dough./Roll and cook on a tawa.
Coleslaw;cabbage,curd|yogurt;Shred the cabbage finely./Mix with thick curd, sugar and salt./Chill before serving.
Cabbage pakora;cabbage,onion;Slice cabbage and onion./Mix with gram flour and spices./Fry spoonfuls until crisp.
Cabbage soup;cabbage,tomato,onion;Saute onion./Add cabbage, tomato and water./Simmer until soft and season.
Cabbage peas sabzi;cabbage,pea;Temper cumin./Add cabbage, peas and spices./Cover and cook.
Onion pakora;onion;Slice onions thinly./Mix with gram flour and spices./Fry until crisp.
Onion soup;onion,bread,cheese|parmesan|mozzarella;Cook sliced onion slowly until brown./Add stock and simmer./Top with toast and cheese.
Onion uttapam;onion,rice;Spread soaked and fermented rice batter on a pan./Top with chopped onion./Cook both sides.
Pickled onion;onion,lemon;Slice onions into rings./Add lemon, salt and chilli./Rest 30 minutes.
Onion tomato chutney;onion,tomato;Fry onion and tomato with chilli./Cool and grind./Add tempering.
Onion paratha;onion;Chop onion finely with spices./Stuff into dough and roll./Cook with ghee.
Pineapple juice;pineapple;Peel and chop./Blend and strain./Serve cold.
Pineapple raita;pineapple,curd|yogurt|buttermilk;Chop pineapple small./Whisk curd with salt and cumin./Mix and chill.
Pineapple sheera;pineapple,milk;Roast semolina in ghee./Add milk, sugar and pineapple./Cook until thick.
Pineapple fried rice;pineapple,rice,pea;Stir-fry peas and onion./Add cooked rice and sauce./Toss in pineapple.
Pineapple salsa;pineapple,onion,tomato;Dice everything./Add lemon and salt./Serve fresh.
Aloo paratha;potato;Boil and mash the potato with spices./Stuff into dough and roll./Cook with ghee.
Potato wedges;potato;Cut into wedges./Toss with oil and spices./Roast until crisp.
Jeera aloo;potato;Boil and cube the potatoes./Fry cumin in oil./Toss the potatoes with spices.
Potato soup;potato,milk,onion;Saute onion./Boil potato until soft and blend./Add milk and season.
Tomato bruschetta;tomato,bread;Toast sliced bread./Chop tomato with garlic and oil./Spoon on top.
Caprese salad;tomato,mozzarella;Slice tomato and mozzarella./Arrange in layers./Add oil, salt and pepper.
Tomato chutney;tomato;Chop the tomatoes./Cook with spices and a little sugar until thick./Cool and refrigerate.
Margherita toast;mozzarella,tomato,bread;Spread tomato on bread./Add mozzarella./Grill until bubbling.
Mozzarella sticks;mozzarella,bread;Cut mozzarella into sticks./Coat in batter and crumbs and freeze briefly./Fry until golden.
Mozzarella stuffed potato;mozzarella,potato;Mash boiled potato with spices./Wrap around mozzarella cubes./Coat and fry.
Masala chai;milk;Boil water with ginger and tea leaves./Add milk and sugar./Simmer and strain.
Homemade paneer;milk,lemon;Boil the milk./Add lemon juice until it curdles./Strain in cloth and press.
Milk custard;milk;Boil most of the milk./Stir in custard powder mixed with cold milk and sugar./Cook until thick and chill.
Masala chaas;buttermilk;Whisk buttermilk with salt and cumin./Add coriander and ginger./Serve cold.
Kadhi;buttermilk,onion;Whisk buttermilk with gram flour./Simmer with onion and turmeric, stirring./Add tempering.
Buttermilk pancakes;buttermilk,flour;Mix flour, buttermilk and a pinch of soda./Pour onto a hot pan./Flip when bubbles appear.
Buttermilk idli;buttermilk,rice;Soak rice semolina in buttermilk./Add salt and rest./Steam in moulds.
Iced black coffee;coffee;Brew strong coffee./Cool it./Serve over ice.
Lemon coffee;coffee,lemon;Brew black coffee and cool it./Add lemon juice and sugar./Pour over ice.
Mocha;coffee,milk;Mix coffee with cocoa and hot water./Add hot milk./Sweeten and serve.
Coffee banana smoothie;coffee,banana|milk;Cool the coffee./Blend with banana and milk./Serve at once.
Coffee jelly;coffee;Dissolve gelatine or agar in hot sweet coffee./Pour into cups./Chill until set.
Coffee popsicles;coffee,milk;Mix coffee, milk and sugar./Pour into moulds./Freeze until firm.
`;

MORE.trim().split("\n").forEach(line => {
  const [name, needs, method] = line.split(";");
  const steps = method.split("/");
  if (RECIPES.some(r => r[0] === name)) return;
  RECIPES.push([name, needs.split(","), steps[1]]);
  STEPS[name] = steps;
});

// All recipes with a search box, inside the Kitchen tab (lazy-loads real dish photos)
const book = document.createElement("div");
book.className = "card";
book.innerHTML = '<h2></h2><input id="bookSearch" type="search" placeholder="Search by dish or food: tuna, milk, soup..."><div id="bookList" class="grid"></div>';
document.getElementById("kitchen").append(book);
book.querySelector("h2").textContent = `Recipe book (${RECIPES.length} recipes)`;

const bookObserver = typeof IntersectionObserver !== "undefined"
  ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const img = entry.target;
      bookObserver.unobserve(img);
      const dish = img.dataset.dish;
      if (!dish) return;
      findPhoto(dish).then(meal => {
        if (meal && img.isConnected) {
          img.src = meal.strMealThumb;
          img.alt = meal.strMeal;
        }
      });
    });
  }, {rootMargin: "200px"})
  : null;

function showBook() {
  const word = document.getElementById("bookSearch").value.trim().toLowerCase();
  const found = RECIPES.filter(([name, needs]) => (name + " " + needs.join(" ")).toLowerCase().includes(word));
  document.getElementById("bookList").replaceChildren(...found.map(([name, needs, how]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tile";
    const img = document.createElement("img");
    img.className = "dish-thumb";
    img.alt = name;
    img.src = dishSvgDataUrl(name);
    img.dataset.dish = name;
    img.onerror = () => { img.src = dishSvgDataUrl(name); };
    if (bookObserver) bookObserver.observe(img);
    else findPhoto(name).then(meal => { if (meal && img.isConnected) img.src = meal.strMealThumb; });
    const label = el("span", name);
    button.append(img, label);
    button.onclick = () => {
      const foods = items.filter(x => calculate(x).days >= 0).map(x => x.item);
      const have = needs.map(n => foods.find(f => matches(f, n))).filter(Boolean);
      const missing = needs.filter(n => !foods.some(f => matches(f, n))).map(n => n.split("|")[0].replace("(y|ies)", "y"));
      openRecipe({name, how, have: [...new Set(have)], missing});
    };
    return button;
  }));
}
document.getElementById("bookSearch").oninput = showBook;
showBook();

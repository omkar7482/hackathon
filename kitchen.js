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
    .slice(0, 6)
    .map(r => {
      const card = make("div", "", "product");
      card.append(make("b", r.name), make("span", "Uses: " + r.have.join(", ")));
      if (r.missing.length) card.append(make("small", "Also need: " + r.missing.join(", ")));
      card.append(make("small", r.how));
      addPhoto(card, r.name);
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

// ---------- Dish photos from TheMealDB (themealdb.com) ----------
const PHOTO_SEARCH = {
  "Grilled fish with lemon": "fish", "Fish curry": "fish curry", "Tuna sandwich": "tuna",
  "Cheesy pasta": "pasta", "Garlic bread": "bread", "Fruit salad": "fruit", "Smoothie": "smoothie",
  "Cold coffee": "coffee", "Vegetable fried rice": "fried rice", "Mixed vegetable soup": "soup",
  "Stir-fried vegetables": "stir fry", "Tomato soup": "tomato soup", "Paneer or cheese wrap": "wrap",
  "Omelette": "omelette", "French toast": "french toast", "Curd rice": "rice",
  "Chicken curry": "chicken curry", "Mashed potato cutlets": "potato", "Kheer": "rice pudding",
  "Pancakes": "pancakes"
};
const photoCache = {};

function findPhoto(dish) {
  photoCache[dish] ||= fetch("https://www.themealdb.com/api/json/v1/1/search.php?s=" + encodeURIComponent(PHOTO_SEARCH[dish] || dish))
    .then(res => res.json())
    .then(data => data.meals?.[0])
    .catch(() => { delete photoCache[dish]; });
  return photoCache[dish];
}

async function addPhoto(card, dish) {
  const meal = await findPhoto(dish);
  if (!meal) return; // no photo found, the card still works
  const img = document.createElement("img");
  img.src = meal.strMealThumb;
  img.alt = meal.strMeal;
  card.prepend(img, make("small", "Photo: " + meal.strMeal + " (TheMealDB)", "credit"));
}

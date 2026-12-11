const $ = id => document.getElementById(id);
const KEY = "freshsave";
const HKEY = "freshsave-history";
let items = [], result = [], orders = [];
try { orders = JSON.parse(localStorage.getItem(HKEY)) || []; } catch {}

function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    localStorage.setItem(HKEY, JSON.stringify(orders));
  } catch {}
}

function make(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

// Offer: extra stock that won't sell in time gets a discount
const OFFER = 20; // percent off
const offerPrice = x => calculate(x).risk > 0 ? Math.round(x.cost * (100 - OFFER) / 100) : x.cost;

// Shop: search, choose quantity, buy
function showShop() {
  const word = $("search").value.trim().toLowerCase();
  const found = items.filter(x => x.item.toLowerCase().includes(word) && calculate(x).days >= 0)
    .sort((a, b) => (calculate(b).risk > 0) - (calculate(a).risk > 0));
  $("products").replaceChildren(...found.map(x => {
    const card = make("div", "", "product");
    const qty = document.createElement("input");
    Object.assign(qty, {type: "number", min: 1, max: x.stock, step: 1, value: 1});
    const button = make("button", x.stock > 0 ? "Add to cart" : "Out of stock");
    button.disabled = qty.disabled = x.stock === 0;
    button.onclick = () => addToCart(x, Number(qty.value));
    const price = offerPrice(x);
    card.append(make("b", x.item));
    if (price < x.cost) {
      card.classList.add("deal");
      card.append(make("span", `${OFFER}% OFF`, "badge discount"), make("s", `Rs ${x.cost}`));
    }
    card.append(make("span", `Rs ${price} | ${x.stock} in stock`), qty, button);
    card.prepend(foodImage(x.item));
    return card;
  }));
  if (!found.length) $("products").textContent = "No product found.";
}

let cart = []; // each entry: {name, qty}

function addToCart(x, qty) {
  const entry = cart.find(c => c.name === x.item);
  const left = x.stock - (entry ? entry.qty : 0);
  if (!Number.isInteger(qty) || qty < 1 || qty > left) {
    $("note").textContent = left > 0 ? `Enter a quantity from 1 to ${left}.` : `All ${x.item} stock is already in your cart.`;
    return;
  }
  if (entry) entry.qty += qty;
  else cart.push({name: x.item, qty});
  $("note").textContent = `Added ${qty} x ${x.item} to cart.`;
  showCart();
}

// Cart lines with today's price (drops expired or sold-out items)
function cartLines() {
  return cart.map(c => {
    const x = items.find(i => i.item === c.name);
    if (!x || x.stock < 1 || calculate(x).days < 0) return null;
    c.qty = Math.min(c.qty, x.stock);
    const price = offerPrice(x);
    return {x, qty: c.qty, total: price * c.qty, saved: (x.cost - price) * c.qty};
  }).filter(Boolean);
}

function showCart() {
  const lines = cartLines();
  $("cart").replaceChildren(...lines.map(l => {
    const row = make("div", "", "line");
    const remove = make("button", "Remove", "remove-btn");
    remove.type = "button";
    remove.onclick = () => {
      cart = cart.filter(c => c.name !== l.x.item);
      $("note").textContent = "";
      showCart();
    };
    row.append(make("span", `${l.x.item} x ${l.qty}`), make("b", `Rs ${l.total}`), remove);
    return row;
  }));
  const total = lines.reduce((s, l) => s + l.total, 0);
  const saved = lines.reduce((s, l) => s + l.saved, 0);
  $("cartTotal").textContent = lines.length
    ? `Total: Rs ${total.toLocaleString("en-IN")}` + (saved ? ` (you save Rs ${saved.toLocaleString("en-IN")})` : "")
    : "Your cart is empty.";
  $("checkout").disabled = !lines.length;
}

function checkout() {
  const lines = cartLines(); // prices are fixed before stock changes
  if (!lines.length) return;
  const total = lines.reduce((s, l) => s + l.total, 0);
  orders.unshift({
    time: new Date().toLocaleString("en-IN"),
    item: lines.map(l => `${l.x.item} x ${l.qty}`).join(", "),
    qty: lines.reduce((s, l) => s + l.qty, 0),
    total
  });
  lines.forEach(l => l.x.stock -= l.qty);
  cart = [];
  store();
  show();
  $("note").textContent = `Order placed. You paid Rs ${total.toLocaleString("en-IN")}.`;
}

$("checkout").onclick = checkout;

function showHistory() {
  $("orders").replaceChildren(...orders.map(o => {
    const tr = document.createElement("tr");
    [o.time, o.item, o.qty, o.total].forEach(v => cell(tr, v));
    return tr;
  }));
  const total = orders.reduce((s, o) => s + o.total, 0);
  $("sales").textContent = orders.length
    ? `${orders.length} purchase(s), total Rs ${total.toLocaleString("en-IN")}`
    : "No purchases yet.";
}

$("search").oninput = showShop;

document.querySelectorAll("nav button").forEach(tab => tab.onclick = () => {
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("active", b === tab));
  document.querySelectorAll("main section").forEach(s => s.hidden = s.id !== tab.dataset.tab);
  $("note").textContent = $("msg").textContent = "";
});

async function loadCSV() {
  const res = await fetch("stock.csv");
  if (!res.ok) throw new Error("stock.csv not found");
  const lines = (await res.text()).trim().split(/\r?\n/).slice(1);
  return lines.map(line => {
    const p = line.split(",");
    const [stock, daily_sales, cost, expiry] = p.splice(-4);
    return {item: p.join(",").replace(/"/g, ""), stock: +stock, daily_sales: +daily_sales, cost: +cost, expiry};
  });
}

function calculate(x) {
  const [y, m, d] = x.expiry.split("-").map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((new Date(y, m - 1, d) - today) / 86400000);
  const risk = Math.max(0, x.stock - x.daily_sales * Math.max(0, days));
  let action;
  if (days < 0) action = "Remove (expired)";
  else if (risk === 0) action = x.stock < 2 * x.daily_sales ? "Reorder" : "OK";
  else action = days <= 1 ? "Donate extra today" : "Discount now";
  return {...x, days, risk, loss: risk * x.cost, action};
}

function cell(row, text) {
  const td = document.createElement("td");
  td.textContent = text;
  row.appendChild(td);
}

function show() {
  showKitchen();
  showShop();
  showCart();
  showHistory();
  result = items.map(calculate).sort((a, b) => b.loss - a.loss);
  $("total").textContent = "Rs " + result.reduce((s, x) => s + x.loss, 0).toLocaleString("en-IN");
  $("count").textContent = result.filter(x => x.risk > 0).length;
  $("units").textContent = result.reduce((s, x) => s + x.risk, 0);
  $("rows").replaceChildren(...result.map(x => {
    const tr = document.createElement("tr");
    [x.item, x.stock, x.days, x.risk, x.loss.toLocaleString("en-IN")].forEach(v => cell(tr, v));
    const td = document.createElement("td"), tag = document.createElement("span");
    tag.className = "badge " + x.action.split(" ")[0].toLowerCase();
    tag.textContent = x.action;
    td.appendChild(tag);
    if (x.days < 0) { // expired: let the owner discard it
      const bin = make("button", "Discard", "bin");
      bin.type = "button";
      bin.onclick = () => discard(x);
      td.appendChild(bin);
    }
    tr.appendChild(td);
    return tr;
  }));
  const max = result[0]?.loss || 1;
  $("chart").replaceChildren(...result.slice(0, 8).map(x => {
    const row = document.createElement("div");
    row.className = "row";
    const name = document.createElement("span"), track = document.createElement("div");
    const bar = document.createElement("div"), value = document.createElement("span");
    name.textContent = x.item;
    bar.className = "bar";
    bar.style.width = (x.loss / max * 100) + "%";
    value.textContent = "Rs " + x.loss;
    track.appendChild(bar);
    row.append(name, track, value);
    return row;
  }));
}

$("form").onsubmit = e => {
  e.preventDefault();
  const x = {item: $("item").value.trim(), stock: +$("stock").value,
    daily_sales: +$("daily_sales").value, cost: +$("cost").value, expiry: $("expiry").value};
  items = items.filter(i => i.item.toLowerCase() !== x.item.toLowerCase());
  items.push(x);
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch {}
  e.target.reset();
  show();
};

$("clear").onclick = () => {
  try { localStorage.removeItem(KEY); localStorage.removeItem(HKEY); localStorage.removeItem("freshsave-wasted"); } catch {}
  location.reload();
};

$("ngo").onclick = () => {
  const extra = result.filter(x => x.risk > 0 && x.days >= 0);
  $("msg").textContent = extra.length
    ? "Hello, we have extra food to donate:\n" +
      extra.map(x => `- ${x.item}: ${x.risk} units, expires ${x.expiry}`).join("\n") +
      "\nCan you pick it up today?"
    : "No extra food right now.";
};

(async () => {
  try {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
    items = saved || await loadCSV();
    show();
  } catch (err) {
    $("total").textContent = "Could not load stock.csv";
  }
})();

// ---------- Discard expired food and keep a record ----------
const WKEY = "freshsave-wasted";
let wasted = [];
try { wasted = JSON.parse(localStorage.getItem(WKEY)) || []; } catch {}

function discard(x) {
  if (!confirm(`Discard ${x.stock} units of expired ${x.item}?`)) return;
  wasted.push({item: x.item, qty: x.stock, loss: x.stock * x.cost});
  try { localStorage.setItem(WKEY, JSON.stringify(wasted)); } catch {}
  items = items.filter(i => i.item !== x.item);
  store();
  show();
  showWasted();
}

const wastedNote = document.createElement("p");
$("rows").closest(".card").append(wastedNote);

function showWasted() {
  const total = wasted.reduce((s, w) => s + w.loss, 0);
  wastedNote.textContent = wasted.length
    ? `Discarded: ${wasted.map(w => `${w.item} x ${w.qty}`).join(", ")} | Total loss Rs ${total.toLocaleString("en-IN")}`
    : "";
}
showWasted();

// ---------- Confirm after saving, and allow decimals ----------
$("daily_sales").step = $("cost").step = "any";
const savedNote = document.createElement("p");
savedNote.style.cssText = "color:#14693a;font-weight:600";
$("form").append(savedNote);

$("form").addEventListener("submit", () => {
  const x = result.find(r => r.item === items[items.length - 1].item);
  savedNote.textContent = `Saved ${x.item}: ${x.stock} in stock, action "${x.action}". See it in the Shop tab or the table below.`;
});

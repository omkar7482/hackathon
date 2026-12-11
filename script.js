const $ = id => document.getElementById(id);
const KEY = "freshsave";
const HKEY = "freshsave-history";
const WKEY = "freshsave-wasted";
const WIN_PREFIX = "FRESHSAVE:";

const DEFAULT_STOCK = [
  {item: "Peas", stock: 100, daily_sales: 3, cost: 270, expiry: "2026-12-16"},
  {item: "Wild Rice", stock: 26, daily_sales: 1, cost: 900, expiry: "2026-12-17"},
  {item: "Grapes", stock: 59, daily_sales: 2, cost: 495, expiry: "2026-12-19"},
  {item: "Mozzarella Cheese", stock: 16, daily_sales: 2, cost: 648, expiry: "2026-12-21"},
  {item: "Black Coffee", stock: 40, daily_sales: 1, cost: 1350, expiry: "2026-12-12"},
  {item: "Pineapple", stock: 20, daily_sales: 3, cost: 315, expiry: "2026-12-13"},
  {item: "Milk", stock: 13, daily_sales: 2, cost: 81, expiry: "2026-12-20"},
  {item: "Buttermilk", stock: 28, daily_sales: 3, cost: 221, expiry: "2026-12-21"},
  {item: "Onion", stock: 34, daily_sales: 3, cost: 180, expiry: "2026-12-14"},
  {item: "Potato", stock: 26, daily_sales: 3, cost: 108, expiry: "2026-12-15"},
  {item: "Multigrain Bread", stock: 87, daily_sales: 2, cost: 288, expiry: "2026-12-20"},
  {item: "Halibut", stock: 47, daily_sales: 2, cost: 1800, expiry: "2026-12-16"},
  {item: "Parmesan Cheese", stock: 38, daily_sales: 1, cost: 1080, expiry: "2026-12-14"},
  {item: "Tomato", stock: 32, daily_sales: 3, cost: 225, expiry: "2026-12-20"},
  {item: "Papaya", stock: 97, daily_sales: 2, cost: 405, expiry: "2026-12-14"},
  {item: "Cabbage", stock: 94, daily_sales: 3, cost: 81, expiry: "2026-12-16"},
  {item: "Mackerel", stock: 76, daily_sales: 1, cost: 675, expiry: "2026-12-18"},
  {item: "Strawberries", stock: 58, daily_sales: 2, cost: 531, expiry: "2026-12-17"},
  {item: "Peach", stock: 47, daily_sales: 1, cost: 360, expiry: "2026-12-12"},
  {item: "Tuna", stock: 25, daily_sales: 1, cost: 1620, expiry: "2026-12-12"}
];

let items = [], result = [], orders = [], wasted = [], catalog = [];
let useServer = false;

function readWindowBackup() {
  try {
    if (window.name && window.name.startsWith(WIN_PREFIX)) {
      return JSON.parse(window.name.slice(WIN_PREFIX.length));
    }
  } catch {}
  return null;
}

function writeWindowBackup() {
  try {
    window.name = WIN_PREFIX + JSON.stringify({items, orders, wasted});
  } catch {}
}

function loadLocalArray(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return fallback;
}

const winBackup = readWindowBackup();
orders = loadLocalArray(HKEY, winBackup?.orders || []);
wasted = loadLocalArray(WKEY, winBackup?.wasted || []);

function updatePersistBadge() {
  const el = $("persistStatus");
  if (!el) return;
  if (useServer) {
    el.textContent = "Saved permanently to stock.csv";
    el.classList.remove("local");
  } else if (location.hostname && !["localhost", "127.0.0.1"].includes(location.hostname)) {
    el.textContent = "Saved in browser storage";
    el.classList.remove("local");
  } else {
    el.textContent = "Saved in browser (run server.py for disk sync)";
    el.classList.add("local");
  }
}

function saveLocal() {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    localStorage.setItem(HKEY, JSON.stringify(orders));
    localStorage.setItem(WKEY, JSON.stringify(wasted));
  } catch {}
  writeWindowBackup();
}

async function syncServer(endpoint, payload) {
  if (!useServer) return;
  try {
    await fetch(endpoint, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(payload)
    });
  } catch {}
}

function store(kind = "items") {
  saveLocal();
  if (kind === "orders") syncServer("/api/orders", {orders, items});
  else if (kind === "wasted") syncServer("/api/wasted", {wasted, items});
  else syncServer("/api/items", {items});
}

function make(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

function catalogMatch(name) {
  const key = (name || "").trim().toLowerCase();
  return catalog.find(c => c.item.toLowerCase() === key);
}

function normalizeItem(x) {
  const match = catalogMatch(x.item);
  let ds = Number(x.daily_sales);
  if (!Number.isFinite(ds) || ds < 0 || x.daily_sales === "" || x.daily_sales == null) {
    ds = match ? match.daily_sales : 1;
  }
  return {
    item: String(x.item || "").trim(),
    stock: Math.max(0, Number(x.stock) || 0),
    daily_sales: ds,
    cost: Math.max(0, Number(x.cost) || (match ? match.cost : 0)),
    expiry: String(x.expiry || "").trim()
  };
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
  lines.forEach(l => l.x.stock = Math.max(0, l.x.stock - l.qty));
  cart = [];
  store("orders");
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

function parseCSVRows(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const splitRow = line => {
    const out = [];
    let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') q = !q;
      else if (ch === "," && !q) { out.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitRow(lines[0]);
  return lines.slice(1).map(line => {
    const vals = splitRow(line);
    const obj = {};
    headers.forEach((h, i) => obj[h] = vals[i] ?? "");
    return obj;
  });
}

async function loadCSV() {
  const res = await fetch("stock.csv");
  if (!res.ok) throw new Error("stock.csv not found");
  const rows = parseCSVRows(await res.text());
  return rows.map(r => normalizeItem({
    item: r.item,
    stock: r.stock,
    daily_sales: r.daily_sales,
    cost: r.cost,
    expiry: r.expiry
  }));
}

async function loadCatalogCSV() {
  try {
    const res = await fetch("grocery.csv");
    if (!res.ok) return [];
    const rows = parseCSVRows(await res.text());
    const byName = new Map();
    rows.forEach(r => {
      const name = (r.Product_Name || "").trim();
      if (!name) return;
      const salesVol = Number(r.Sales_Volume) || 0;
      const ds = r.Daily_Sales ? Number(r.Daily_Sales) : Math.max(1, Math.round(salesVol / 30));
      const price = Number(String(r.Unit_Price || "0").replace(/[$,]/g, "")) || 0;
      const cost = Math.round(price * 90);
      const key = name.toLowerCase();
      if (!byName.has(key) || ds > byName.get(key).daily_sales) {
        byName.set(key, {
          item: name,
          daily_sales: ds,
          sales_volume: salesVol,
          cost,
          dataset_stock: Number(r.Stock_Quantity) || 0
        });
      }
    });
    return [...byName.values()].sort((a, b) => b.daily_sales - a.daily_sales || a.item.localeCompare(b.item));
  } catch {
    return [];
  }
}

function populateCatalogDatalist() {
  const list = $("catalogList");
  if (!list) return;
  const names = [...new Set([...catalog.map(c => c.item), ...items.map(i => i.item)])];
  list.replaceChildren(...names.map(name => {
    const opt = document.createElement("option");
    opt.value = name;
    return opt;
  }));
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

function fillFormForPurchase(name, suggestedQty, cost) {
  $("item").value = name;
  $("stock").value = suggestedQty;
  const match = catalogMatch(name) || items.find(i => i.item.toLowerCase() === name.toLowerCase());
  $("daily_sales").value = match ? match.daily_sales : 1;
  $("cost").value = cost || (match ? match.cost : "");
  const d = new Date();
  d.setDate(d.getDate() + 7);
  $("expiry").value = d.toISOString().slice(0, 10);
  $("form").scrollIntoView({behavior: "smooth", block: "center"});
  $("stock").focus();
}

function showAdvice() {
  const buyList = $("buyList");
  const avoidList = $("avoidList");
  if (!buyList || !avoidList) return;

  // 1) Do Not Purchase: items that won't sell in time (risk > 0), expired (days < 0), or stagnant (daily_sales <= 0)
  const avoid = result
    .filter(x => x.days < 0 || x.daily_sales <= 0 || x.risk > 0)
    .sort((a, b) => (a.days < 0) - (b.days < 0) || b.loss - a.loss);

  avoidList.replaceChildren(...avoid.map(x => {
    const card = make("div", "", "advice-item");
    const info = document.createElement("div");
    info.appendChild(make("b", x.item));
    let reason;
    if (x.days < 0) {
      reason = `Expired ${Math.abs(x.days)} day(s) ago (${x.stock} units left). Discard first; do not reorder yet.`;
    } else if (x.daily_sales <= 0) {
      reason = `0 sales/day in stock (${x.stock} units). Not selling, avoid purchasing.`;
    } else {
      reason = `Won't sell in time: ${x.risk} of ${x.stock} units remain unsold in ${x.days}d (${x.daily_sales}/day). Loss risk: Rs ${x.loss.toLocaleString("en-IN")}.`;
    }
    info.appendChild(make("small", reason));
    const badge = make("span", x.days < 0 ? "Expired" : "Skip buying", "badge remove");
    card.append(info, badge);
    return card;
  }));
  if (!avoid.length) avoidList.textContent = "All stocked items are selling out in time.";

  // 2) What to Purchase:
  // A) Existing items with zero waste risk that will sell out before expiry
  const restockItems = result
    .filter(x => x.days >= 0 && x.daily_sales > 0 && x.risk === 0)
    .map(x => {
      const supplyDays = x.stock / x.daily_sales;
      const targetDays = Math.min(7, Math.max(3, x.days));
      const recQty = Math.max(x.daily_sales * 2, Math.round(x.daily_sales * targetDays - x.stock));
      return {...x, supplyDays, recQty};
    })
    .sort((a, b) => a.supplyDays - b.supplyDays);

  const buyCards = restockItems.map(x => {
    const card = make("div", "", "advice-item");
    const info = document.createElement("div");
    const urgent = x.stock === 0 || x.supplyDays <= 3 || x.stock < 2 * x.daily_sales;
    info.appendChild(make("b", `${x.item} — Buy ~${x.recQty} units`));
    const msg = x.stock === 0
      ? `Out of stock! Sells ${x.daily_sales}/day.`
      : `Stock: ${x.stock} (${x.supplyDays.toFixed(1)}d supply at ${x.daily_sales}/day, ${x.days}d left). Sells out before expiry.`;
    info.appendChild(make("small", msg));
    const btn = make("button", urgent ? "Restock now" : "Plan buy");
    btn.type = "button";
    btn.onclick = () => fillFormForPurchase(x.item, x.stock + x.recQty, x.cost);
    card.append(info, btn);
    return card;
  });

  // B) Fast-selling items from grocery.csv not currently in stock
  const currentNames = new Set(items.map(i => i.item.toLowerCase()));
  const newOpportunities = catalog
    .filter(c => !currentNames.has(c.item.toLowerCase()) && c.daily_sales > 0)
    .slice(0, 6);

  newOpportunities.forEach(c => {
    const recQty = Math.round(c.daily_sales * 5);
    const card = make("div", "", "advice-item");
    const info = document.createElement("div");
    info.appendChild(make("b", `${c.item} — Suggested ~${recQty} units`));
    info.appendChild(make("small", `Dataset demand: ${c.daily_sales}/day (${c.sales_volume}/month), Rs ${c.cost}/unit. Not in current stock.`));
    const btn = make("button", "Stock item");
    btn.type = "button";
    btn.onclick = () => fillFormForPurchase(c.item, recQty, c.cost);
    card.append(info, btn);
    buyCards.push(card);
  });

  buyList.replaceChildren(...buyCards);
  if (!buyCards.length) buyList.textContent = "No items need purchasing right now.";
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

  const expiredCount = result.filter(x => x.days < 0).length;
  const bulkBtn = $("discardExpired");
  if (bulkBtn) {
    bulkBtn.hidden = expiredCount === 0;
    bulkBtn.textContent = `Discard all expired (${expiredCount})`;
  }

  $("rows").replaceChildren(...result.map(x => {
    const tr = document.createElement("tr");
    [x.item, x.stock, x.daily_sales, x.days, x.risk, x.loss.toLocaleString("en-IN")].forEach(v => cell(tr, v));
    const td = document.createElement("td"), tag = document.createElement("span");
    tag.className = "badge " + x.action.split(" ")[0].toLowerCase();
    tag.textContent = x.action;
    td.appendChild(tag);
    if (x.days <= 0) { // expired or expiring today: let the owner discard it
      const bin = make("button", "Discard", "bin");
      bin.type = "button";
      bin.title = x.days < 0 ? "Discard expired item" : "Discard item expiring today";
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

  showAdvice();
  populateCatalogDatalist();
}

// Auto-fill daily sales and cost when picking a product from the dataset
$("item").addEventListener("input", () => {
  const match = catalogMatch($("item").value);
  if (!match) return;
  if (!$("daily_sales").value) $("daily_sales").value = match.daily_sales;
  if (!$("cost").value) $("cost").value = match.cost;
});

// ---------- Confirm after saving ----------
const savedNote = document.createElement("p");
savedNote.style.cssText = "color:#14693a;font-weight:600;margin:10px 0 0";
$("form").append(savedNote);

$("form").onsubmit = e => {
  e.preventDefault();
  const name = $("item").value.trim();
  const existing = items.find(i => i.item.toLowerCase() === name.toLowerCase());
  const dsInput = $("daily_sales").value.trim();
  const x = normalizeItem({
    item: name,
    stock: +$("stock").value,
    daily_sales: dsInput === "" ? (existing ? existing.daily_sales : undefined) : +dsInput,
    cost: +$("cost").value,
    expiry: $("expiry").value
  });
  items = items.filter(i => i.item.toLowerCase() !== x.item.toLowerCase());
  items.push(x);
  store("items");
  e.target.reset();
  show();
  const calc = result.find(r => r.item === x.item);
  savedNote.textContent = `Saved ${x.item} permanently: ${x.stock} in stock, ${x.daily_sales}/day sales, action "${calc.action}".`;
};

let resetArmed = false;
let resetTimer = null;
$("clear").onclick = async () => {
  if (!resetArmed) {
    resetArmed = true;
    $("clear").textContent = "Click again to confirm reset";
    resetTimer = setTimeout(() => {
      resetArmed = false;
      $("clear").textContent = "Reset data";
    }, 4000);
    return;
  }
  clearTimeout(resetTimer);
  resetArmed = false;
  $("clear").textContent = "Reset data";
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(HKEY);
    localStorage.removeItem(WKEY);
  } catch {}
  window.name = "";
  if (useServer) {
    try {
      const res = await fetch("/api/reset", {method: "POST", body: "{}"});
      const data = await res.json();
      if (data.ok) {
        items = (data.items || []).map(normalizeItem);
        orders = [];
        wasted = [];
        cart = [];
        saveLocal();
        show();
        showWasted();
        savedNote.textContent = "Reset to default stock.";
        return;
      }
    } catch {}
  }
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

// ---------- Discard expired food and keep a record ----------
const wastedNote = document.createElement("div");
$("rows").closest(".card").append(wastedNote);

function discard(x) {
  wasted.push({
    item: x.item,
    qty: x.stock,
    loss: x.stock * x.cost,
    snapshot: {item: x.item, stock: x.stock, daily_sales: x.daily_sales, cost: x.cost, expiry: x.expiry}
  });
  items = items.filter(i => i.item.toLowerCase() !== x.item.toLowerCase());
  cart = cart.filter(c => c.name.toLowerCase() !== x.item.toLowerCase());
  store("wasted");
  show();
  showWasted();
}

$("discardExpired").onclick = () => {
  const expired = result.filter(x => x.days < 0);
  if (!expired.length) return;
  expired.forEach(x => {
    wasted.push({
      item: x.item,
      qty: x.stock,
      loss: x.stock * x.cost,
      snapshot: {item: x.item, stock: x.stock, daily_sales: x.daily_sales, cost: x.cost, expiry: x.expiry}
    });
  });
  const expiredNames = new Set(expired.map(x => x.item.toLowerCase()));
  items = items.filter(i => !expiredNames.has(i.item.toLowerCase()));
  cart = cart.filter(c => !expiredNames.has(c.name.toLowerCase()));
  store("wasted");
  show();
  showWasted();
};

function undoLastDiscard() {
  const last = wasted.pop();
  if (!last) return;
  if (last.snapshot) {
    items = items.filter(i => i.item.toLowerCase() !== last.snapshot.item.toLowerCase());
    items.push(normalizeItem(last.snapshot));
  }
  store("wasted");
  show();
  showWasted();
}

function showWasted() {
  if (!wasted.length) {
    wastedNote.className = "";
    wastedNote.replaceChildren();
    return;
  }
  const total = wasted.reduce((s, w) => s + w.loss, 0);
  wastedNote.className = "wasted-bar";
  const text = make("span", `Discarded: ${wasted.map(w => `${w.item} x ${w.qty}`).join(", ")} | Total loss Rs ${total.toLocaleString("en-IN")}`);
  const undoBtn = make("button", "Undo last", "undo-btn");
  undoBtn.type = "button";
  undoBtn.onclick = undoLastDiscard;
  wastedNote.replaceChildren(text, undoBtn);
}

(async () => {
  try {
    try {
      const res = await fetch("/api/state");
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok) {
          useServer = true;
          catalog = data.catalog || [];
          items = (data.items || []).map(normalizeItem);
          orders = Array.isArray(data.orders) ? data.orders : [];
          wasted = Array.isArray(data.wasted) ? data.wasted : [];
          saveLocal();
        }
      }
    } catch {}

    if (!useServer) {
      catalog = await loadCatalogCSV();
      const saved = loadLocalArray(KEY, null);
      if (saved !== null) {
        items = saved.map(normalizeItem);
      } else if (winBackup?.items) {
        items = winBackup.items.map(normalizeItem);
      } else {
        try {
          items = await loadCSV();
        } catch {
          items = DEFAULT_STOCK.map(normalizeItem);
        }
        saveLocal();
      }
    }

    updatePersistBadge();
    show();
    showWasted();
  } catch (err) {
    items = DEFAULT_STOCK.map(normalizeItem);
    updatePersistBadge();
    show();
    showWasted();
  }
})();

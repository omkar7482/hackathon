const $ = id => document.getElementById(id);
const KEY = "freshsave";
const HKEY = "freshsave-history";
let items = [], result = [], orders = [];
try { orders = JSON.parse(localStorage.getItem(HKEY)) || []; } catch { }

function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    localStorage.setItem(HKEY, JSON.stringify(orders));
  } catch { }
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
    Object.assign(qty, { type: "number", min: 1, max: x.stock, step: 1, value: 1 });
    const button = make("button", x.stock > 0 ? "Buy" : "Out of stock");
    button.disabled = qty.disabled = x.stock === 0;
    button.onclick = () => buy(x, Number(qty.value));
    const price = offerPrice(x);
    card.append(make("b", x.item));
    if (price < x.cost) {
      card.classList.add("deal");
      card.append(make("span", `${OFFER}% OFF`, "badge discount"), make("s", `Rs ${x.cost}`));
    }
    card.append(make("span", `Rs ${price} | ${x.stock} in stock`), qty, button);
    return card;
  }));
  if (!found.length) $("products").textContent = "No product found.";
}

function buy(x, qty) {
  if (!Number.isInteger(qty) || qty < 1 || qty > x.stock) {
    $("note").textContent = `Enter a quantity from 1 to ${x.stock}.`;
    return;
  }
  const price = offerPrice(x); // check the offer before stock changes
  const saved = (x.cost - price) * qty;
  x.stock -= qty;
  orders.unshift({ time: new Date().toLocaleString("en-IN"), item: x.item, qty, total: qty * price });
  store();
  show();
  $("note").textContent = `Bought ${qty} x ${x.item} for Rs ${qty * price}.` + (saved ? ` You saved Rs ${saved}!` : "");
}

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
    return { item: p.join(",").replace(/"/g, ""), stock: +stock, daily_sales: +daily_sales, cost: +cost, expiry };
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
  return { ...x, days, risk, loss: risk * x.cost, action };
}

function cell(row, text) {
  const td = document.createElement("td");
  td.textContent = text;
  row.appendChild(td);
}

function show() {
  showShop();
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
  const x = {
    item: $("item").value.trim(), stock: +$("stock").value,
    daily_sales: +$("daily_sales").value, cost: +$("cost").value, expiry: $("expiry").value
  };
  items = items.filter(i => i.item.toLowerCase() !== x.item.toLowerCase());
  items.push(x);
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { }
  e.target.reset();
  show();
};

$("clear").onclick = () => {
  try { localStorage.removeItem(KEY); localStorage.removeItem(HKEY); } catch { }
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
    try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { }
    items = saved || await loadCSV();
    show();
  } catch (err) {
    $("total").textContent = "Could not load stock.csv";
  }
})();

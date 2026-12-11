const $ = id => document.getElementById(id);
const KEY = "freshsave";
let items = [], result = [];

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
  const x = {item: $("item").value.trim(), stock: +$("stock").value,
    daily_sales: +$("daily_sales").value, cost: +$("cost").value, expiry: $("expiry").value};
  items = items.filter(i => i.item.toLowerCase() !== x.item.toLowerCase());
  items.push(x);
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch {}
  e.target.reset();
  show();
};

$("clear").onclick = () => {
  try { localStorage.removeItem(KEY); } catch {}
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

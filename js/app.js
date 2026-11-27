/* ==========================================================================
   app.js - connects the page to the formulas
   1. read the stock list (sample data or the user's CSV)
   2. run analyseStock() from calculations.js with the current settings
   3. draw the KPI cards, charts and the action list
   ========================================================================== */

const state = {
  items: [],            // the stock list as read from the CSV
  rows: [],             // the same list after analyseStock() has added its results
  source: "",
  settings: { serviceLevel: 95, variability: 0.30, reviewDays: 14, overstockDays: 120 },
  filter: { status: "All", abc: "All", search: "" },
  sort: { key: "priority", dir: 1 },
  open: null,           // SKU whose explanation row is showing
};

// How each status looks: colour + icon + label, so colour is never the only clue.
const STATUS_STYLE = {
  "Out of stock": { color: "var(--critical)", ink: "#ffffff", icon: "✕", meaning: "Customers can't buy it. Order now." },
  "Reorder now":  { color: "var(--warning)",  ink: "#0b0b0b", icon: "!", meaning: "At or below the reorder point. Order now." },
  "Overstock":    { color: "var(--serious)",  ink: "#ffffff", icon: "▲", meaning: "More stock than the overstock limit. Pause orders." },
  "Dead stock":   { color: "var(--neutral)",  ink: "#ffffff", icon: "–", meaning: "No sales. Consider clearance or returns." },
  "Healthy":      { color: "var(--good)",     ink: "#ffffff", icon: "✓", meaning: "Enough stock, not too much." },
};

// ---------- number formatting ----------
function money(v) {
  if (v >= 1e6) return "$" + (v / 1e6).toFixed(2) + "M";
  if (v >= 1e4) return "$" + Math.round(v / 1e3) + "k";
  return "$" + Math.round(v).toLocaleString("en-AU");
}
function fullMoney(v) { return "$" + Math.round(v).toLocaleString("en-AU"); }
function num(v, decimals) {
  return v.toLocaleString("en-AU", { minimumFractionDigits: decimals || 0, maximumFractionDigits: decimals || 0 });
}
function days(v) { return v === Infinity ? "No sales" : num(Math.round(v)); }
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
}
function badge(status) {
  const st = STATUS_STYLE[status];
  return '<span class="badge"><span class="dot" style="background:' + st.color + ";color:" + st.ink + '" aria-hidden="true">' +
    st.icon + "</span>" + status + "</span>";
}

// ---------- loading data ----------
function loadCsv(text, label) {
  const result = readStockCsv(text);
  const box = document.getElementById("message");
  if (!result.items.length) {
    box.className = "message error";
    box.textContent = result.errors.slice(0, 4).join(" ");
    return;
  }
  state.items = result.items;
  state.source = label;
  state.open = null;
  state.filter = { status: "All", abc: "All", search: "" };
  document.getElementById("search").value = "";
  document.getElementById("abc-filter").value = "All";
  if (result.errors.length) {
    box.className = "message warn";
    box.textContent = "Loaded " + result.items.length + " products. Skipped " + result.errors.length +
      " row(s) with problems: " + result.errors.slice(0, 3).join(" ");
  } else {
    box.className = "message";
    box.textContent = "";
  }
  render();
}

function readFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function () { loadCsv(String(reader.result), file.name); };
  reader.readAsText(file);
}

function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

// ---------- drawing ----------
function render() {
  state.rows = analyseStock(state.items, state.settings);
  const summary = summarise(state.rows);
  document.getElementById("source").innerHTML = "Showing: <b>" + escapeHtml(state.source) + "</b> · " + state.rows.length +
    " products · Your files stay in this browser and are never uploaded.";
  renderReadouts();
  renderKpis(summary);
  const counts = drawPareto(document.getElementById("pareto"), state.rows, fullMoney);
  renderAbcChips(counts);
  drawStatusBars(document.getElementById("status-chart"), summary, STATUS_STYLE, money);
  renderNextActions(summary);
  renderFilters(summary);
  renderTable();
}

function renderReadouts() {
  const s = state.settings;
  document.getElementById("service-out").innerHTML = "z-score <b>" + Z_SCORES[s.serviceLevel] + "</b>";
  document.getElementById("variability-out").innerHTML = "Daily sales swing by about <b>" + Math.round(s.variability * 100) + "%</b>";
  document.getElementById("review-out").innerHTML = "Stock is checked every <b>" + s.reviewDays + " days</b>";
  document.getElementById("overstock-out").innerHTML = "More than <b>" + s.overstockDays + " days</b> of stock is too much";
}

function renderKpis(sum) {
  const pctExcess = sum.stockValue ? Math.round(sum.excessValue / sum.stockValue * 100) : 0;
  const pctHealthy = sum.products ? Math.round(sum.healthy / sum.products * 100) : 0;
  // Each card gets a coloured strip on top that matches its meaning.
  const cards = [
    ["Stock on hand", money(sum.stockValue), sum.products + " products, valued at cost", "var(--tone-stock)"],
    ["Need ordering", sum.needOrder + (sum.needOrder === 1 ? " product" : " products"), money(sum.orderValue) + " of suggested orders", "var(--warning)"],
    ["Excess stock", money(sum.excessValue), pctExcess + "% of stock value is overstock or dead stock", "var(--serious)"],
    ["Healthy products", pctHealthy + "%", sum.healthy + " of " + sum.products + " need no action", "var(--good)"],
  ];
  document.getElementById("kpis").innerHTML = cards.map(function (c) {
    return '<div class="card kpi" style="--tone:' + c[3] + '"><div class="label">' + c[0] + '</div><div class="value">' + c[1] +
      '</div><div class="detail">' + c[2] + "</div></div>";
  }).join("");
}

function renderAbcChips(count) {
  const n = state.rows.length;
  const share = { A: 0, B: 0, C: 0 };
  state.rows.forEach(function (r) { share[r.abc] += r.annualValue; });
  const total = share.A + share.B + share.C || 1;
  document.getElementById("abc-chips").innerHTML = ["A", "B", "C"].map(function (c) {
    return '<span class="chip"><span class="class-tag class-' + c + '">Class ' + c + "</span>" + count[c] + " products (" + Math.round(count[c] / n * 100) +
      "%) · " + Math.round(share[c] / total * 100) + "% of value</span>";
  }).join("");
  document.getElementById("abc-note").textContent = count.A
    ? "Just " + Math.round(count.A / n * 100) + "% of products (" + count.A + ") make up about " + Math.round(share.A / total * 100) +
      "% of annual value. Check these class A items most often."
    : "";
}

// A short, plain-English to-do list built from the results.
function renderNextActions(sum) {
  const rows = state.rows;
  const plural = function (n, word) { return n + " " + word + (n === 1 ? "" : "s"); };
  const total = function (list, key) { return list.reduce(function (s, r) { return s + r[key]; }, 0); };
  const out = rows.filter(function (r) { return r.status === "Out of stock"; });
  const reorder = rows.filter(function (r) { return r.status === "Reorder now"; })
    .sort(function (a, b) { return b.suggestedOrder * b.unitCost - a.suggestedOrder * a.unitCost; });
  const over = rows.filter(function (r) { return r.status === "Overstock"; });
  const dead = rows.filter(function (r) { return r.status === "Dead stock"; });
  const items = [];
  if (out.length) items.push(["Out of stock", "<b>Order first:</b> " + out.map(function (r) { return escapeHtml(r.product); }).join(", ") +
    (out.length === 1 ? " is" : " are") + " out of stock, so customers can't buy " + (out.length === 1 ? "it" : "them") + "."]);
  if (reorder.length) items.push(["Reorder now", "<b>Reorder " + plural(reorder.length, "product") + "</b> at or below the reorder point. Biggest order: " +
    escapeHtml(reorder[0].product) + " (" + num(reorder[0].suggestedOrder) + " units). All suggested orders total " + money(sum.orderValue) + "."]);
  if (over.length) items.push(["Overstock", "<b>Pause orders for " + plural(over.length, "overstocked product") + "</b>. They hold " +
    money(total(over, "excessValue")) + " of excess stock."]);
  if (dead.length) items.push(["Dead stock", "<b>Clear " + plural(dead.length, "dead-stock line") + "</b> worth " + money(total(dead, "stockValue")) +
    " through a sale or a supplier return."]);
  if (!items.length) items.push(["Healthy", "<b>Nothing urgent.</b> Every product is within its targets."]);
  document.getElementById("next-actions").innerHTML = items.map(function (it) {
    const st = STATUS_STYLE[it[0]];
    return '<li><span class="dot" style="background:' + st.color + ";color:" + st.ink + '" aria-hidden="true">' + st.icon + "</span><span>" + it[1] + "</span></li>";
  }).join("");
}

function renderFilters(sum) {
  const box = document.getElementById("status-filters");
  const options = ["All"].concat(STATUSES);
  box.innerHTML = options.map(function (s) {
    const count = s === "All" ? sum.products : sum.byStatus[s].count;
    const dot = s === "All" ? "" : '<span class="dot" style="background:' + STATUS_STYLE[s].color + ";color:" + STATUS_STYLE[s].ink +
      '" aria-hidden="true">' + STATUS_STYLE[s].icon + "</span>";
    return '<button type="button" class="filter-chip' + (s === "All" ? " all" : "") + '" data-status="' + s + '" aria-pressed="' +
      (state.filter.status === s) + '">' + dot + s + " · " + count + "</button>";
  }).join("");
}

// Columns of the action list. "get" picks the value used for sorting.
const COLUMNS = [
  { key: "status", label: "Status", left: true, get: function (r) { return STATUSES.indexOf(r.status); } },
  { key: "sku", label: "SKU", left: true, get: function (r) { return r.sku; } },
  { key: "product", label: "Product", left: true, get: function (r) { return r.product.toLowerCase(); } },
  { key: "abc", label: "Class", get: function (r) { return r.abc; } },
  { key: "onHand", label: "On hand", get: function (r) { return r.onHand; } },
  { key: "avgDailySales", label: "Sells / day", get: function (r) { return r.avgDailySales; } },
  { key: "daysOfCover", label: "Days of cover", get: function (r) { return r.daysOfCover; } },
  { key: "reorderPoint", label: "Reorder at", get: function (r) { return r.reorderPoint; } },
  { key: "suggestedOrder", label: "Order qty", get: function (r) { return r.suggestedOrder; } },
  { key: "stockValue", label: "Stock value", get: function (r) { return r.stockValue; } },
];

function visibleRows() {
  const f = state.filter, q = f.search.trim().toLowerCase();
  let list = state.rows.filter(function (r) {
    return (f.status === "All" || r.status === f.status) &&
      (f.abc === "All" || r.abc === f.abc) &&
      (!q || (r.sku + " " + r.product + " " + r.category).toLowerCase().indexOf(q) !== -1);
  });
  if (state.sort.key === "priority") {
    // Most urgent first, then the biggest money impact
    list.sort(function (a, b) {
      return STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) ||
        (b.suggestedOrder * b.unitCost + b.excessValue) - (a.suggestedOrder * a.unitCost + a.excessValue) ||
        b.stockValue - a.stockValue;
    });
  } else {
    const col = COLUMNS.find(function (c) { return c.key === state.sort.key; });
    list.sort(function (a, b) {
      const x = col.get(a), y = col.get(b);
      return (x < y ? -1 : x > y ? 1 : 0) * state.sort.dir;
    });
  }
  return list;
}

function renderTable() {
  const table = document.getElementById("table");
  const list = visibleRows();
  let html = "<thead><tr>" + COLUMNS.map(function (c) {
    const sorted = state.sort.key === c.key ? (state.sort.dir === 1 ? "ascending" : "descending") : "none";
    return '<th scope="col" class="' + (c.left ? "l" : "") + '" data-key="' + c.key + '" aria-sort="' + sorted + '" tabindex="0">' + c.label + "</th>";
  }).join("") + "</tr></thead><tbody>";
  if (!list.length) {
    html += '<tr><td colspan="' + COLUMNS.length + '" class="empty">No products match these filters.</td></tr>';
  }
  list.forEach(function (r) {
    const open = state.open === r.sku;
    html += '<tr class="item' + (open ? " open" : "") + '" data-sku="' + escapeHtml(r.sku) + '" tabindex="0" aria-expanded="' + open + '">' +
      '<td class="l">' + badge(r.status) + "</td>" +
      '<td class="l sku">' + escapeHtml(r.sku) + "</td>" +
      '<td class="l">' + escapeHtml(r.product) + "</td>" +
      '<td><span class="class-tag class-' + r.abc + '">' + r.abc + "</span></td>" +
      "<td>" + num(r.onHand) + "</td>" +
      "<td>" + num(r.avgDailySales, 1) + "</td>" +
      "<td>" + days(r.daysOfCover) + "</td>" +
      "<td>" + (r.avgDailySales > 0 ? num(r.reorderPoint) : "–") + "</td>" +
      "<td>" + (r.suggestedOrder ? "<b>" + num(r.suggestedOrder) + "</b>" : '<span class="muted">–</span>') + "</td>" +
      "<td>" + fullMoney(r.stockValue) + "</td></tr>";
    if (open) html += '<tr class="explain-row"><td class="explain" colspan="' + COLUMNS.length + '">' + explain(r) + "</td></tr>";
  });
  table.innerHTML = html + "</tbody>";
}

// A plain-English walk-through of one product's numbers.
function explain(r) {
  const s = state.settings, name = "<b>" + escapeHtml(r.product) + "</b>";
  const classText = " It is a class <b>" + r.abc + "</b> product, ranked " + r.rank + " of " + state.rows.length + " by annual value (" +
    fullMoney(r.annualValue) + " a year at cost).";
  if (r.avgDailySales <= 0) {
    return name + " has no recorded sales. All <b>" + num(r.onHand) + " units (" + fullMoney(r.stockValue) +
      ")</b> are dead stock. A clearance sale or a return to the supplier would free up that cash." + classText;
  }
  const d = r.avgDailySales, L = r.leadTimeDays;
  let text = name + " sells about <b>" + num(d, 1) + " a day</b> and the supplier takes <b>" + L + " days</b> to deliver. " +
    "During those " + L + " days we expect to sell about <b>" + num(d * L) + "</b>. Safety stock adds about <b>" +
    num(r.safetyStock) + "</b> for busier days (" + s.serviceLevel + "% service level), so we reorder at <b>" + num(r.reorderPoint) + "</b>. ";
  if (r.status === "Out of stock") {
    text += "There are <b>none on hand</b>, so customers can't buy it. <b>Order " + num(r.suggestedOrder) + " now</b>: enough for " +
      L + " + " + s.reviewDays + " days of sales, plus safety stock.";
  } else if (r.status === "Reorder now") {
    text += "There are <b>" + num(r.onHand) + "</b> on hand, about " + days(r.daysOfCover) + " days of sales, which is at or below the reorder point. " +
      "<b>Order " + num(r.suggestedOrder) + " now</b>: enough for " + L + " + " + s.reviewDays + " days of sales, plus safety stock, minus what's on hand.";
  } else if (r.status === "Overstock") {
    text += "There are <b>" + num(r.onHand) + "</b> on hand, enough for <b>" + days(r.daysOfCover) + " days</b>, more than the " +
      s.overstockDays + "-day limit. About <b>" + num(r.excessValue / r.unitCost) + " units (" + fullMoney(r.excessValue) +
      ")</b> are excess. Pause orders, and consider a promotion.";
  } else {
    text += "There are <b>" + num(r.onHand) + "</b> on hand, about " + days(r.daysOfCover) + " days of sales and above the reorder point. No action needed.";
  }
  return text + classText;
}

function exportCsv() {
  const header = ["sku", "product", "category", "status", "abc_class", "on_hand", "avg_daily_sales", "lead_time_days",
    "days_of_cover", "safety_stock", "reorder_point", "suggested_order", "unit_cost", "order_value", "stock_value"];
  const quote = function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const lines = visibleRows().map(function (r) {
    return [r.sku, r.product, r.category, r.status, r.abc, r.onHand, r.avgDailySales, r.leadTimeDays,
      r.daysOfCover === Infinity ? "" : r.daysOfCover.toFixed(1), r.safetyStock.toFixed(1), r.reorderPoint, r.suggestedOrder,
      r.unitCost, (r.suggestedOrder * r.unitCost).toFixed(2), r.stockValue.toFixed(2)].map(quote).join(",");
  });
  download("inventory-action-list.csv", header.join(",") + "\n" + lines.join("\n") + "\n");
}

// ---------- events ----------
function setup() {
  const $ = function (id) { return document.getElementById(id); };

  $("btn-sample").addEventListener("click", function () { loadCsv(SAMPLE_CSV, "Harbour & Co. sample stock list"); });
  $("file").addEventListener("change", function (e) { readFile(e.target.files[0]); e.target.value = ""; });
  $("btn-template").addEventListener("click", function () { download("stock-list-template.csv", TEMPLATE_CSV); });
  $("btn-export").addEventListener("click", exportCsv);

  $("service").addEventListener("change", function (e) { state.settings.serviceLevel = Number(e.target.value); render(); });
  $("variability").addEventListener("input", function (e) { state.settings.variability = Number(e.target.value) / 100; render(); });
  $("review").addEventListener("change", function (e) { state.settings.reviewDays = Number(e.target.value); render(); });
  $("overstock").addEventListener("input", function (e) { state.settings.overstockDays = Number(e.target.value); render(); });

  $("status-filters").addEventListener("click", function (e) {
    const chip = e.target.closest("[data-status]");
    if (!chip) return;
    state.filter.status = chip.dataset.status;
    renderFilters(summarise(state.rows));
    renderTable();
  });
  $("abc-filter").addEventListener("change", function (e) { state.filter.abc = e.target.value; renderTable(); });
  $("search").addEventListener("input", function (e) { state.filter.search = e.target.value; renderTable(); });

  const table = $("table");
  function sortBy(th) {
    const key = th.dataset.key;
    if (state.sort.key === key) state.sort.dir = -state.sort.dir;
    else { state.sort.key = key; state.sort.dir = (key === "product" || key === "sku" || key === "status" || key === "abc") ? 1 : -1; }
    renderTable();
  }
  function toggle(tr) {
    state.open = state.open === tr.dataset.sku ? null : tr.dataset.sku;
    renderTable();
    const again = table.querySelector('tr[data-sku="' + CSS.escape(tr.dataset.sku) + '"]');
    if (again) again.focus();
  }
  table.addEventListener("click", function (e) {
    const th = e.target.closest("th[data-key]");
    if (th) return sortBy(th);
    const tr = e.target.closest("tr.item");
    if (tr) toggle(tr);
  });
  table.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const th = e.target.closest("th[data-key]"), tr = e.target.closest("tr.item");
    if (th || tr) { e.preventDefault(); th ? sortBy(th) : toggle(tr); }
  });

  // Drag a CSV file anywhere onto the page
  const drop = $("drop");
  let depth = 0;
  document.addEventListener("dragenter", function (e) { if (e.dataTransfer.types.indexOf("Files") !== -1) { depth++; drop.hidden = false; } });
  document.addEventListener("dragleave", function () { depth = Math.max(0, depth - 1); if (!depth) drop.hidden = true; });
  document.addEventListener("dragover", function (e) { e.preventDefault(); });
  document.addEventListener("drop", function (e) {
    e.preventDefault(); depth = 0; drop.hidden = true;
    if (e.dataTransfer.files.length) readFile(e.dataTransfer.files[0]);
  });

  // Redraw charts when the window width changes; follow the light/dark setting
  let lastWidth = innerWidth, timer;
  addEventListener("resize", function () {
    if (innerWidth === lastWidth) return;
    lastWidth = innerWidth; clearTimeout(timer); timer = setTimeout(render, 120);
  });

  drawBarcode();
  loadCsv(SAMPLE_CSV, "Harbour & Co. sample stock list");
}

// The decorative barcode in the header: bar widths read from a fixed pattern.
function drawBarcode() {
  const svg = document.getElementById("barcode");
  if (!svg) return;
  const pattern = "21121312123112132112311213211231212131";
  let x = 0;
  for (let i = 0; i < pattern.length; i++) {
    const w = Number(pattern[i]) * 2;
    if (i % 2 === 0) svgEl("rect", { x: x, y: 0, width: w, height: 44, fill: "currentColor" }, svg);
    x += w;
  }
  svg.setAttribute("viewBox", "0 0 " + x + " 44");
}

const themeParam = new URLSearchParams(location.search).get("theme");
if (themeParam === "light" || themeParam === "dark") document.documentElement.dataset.theme = themeParam;
setup();

/* ==========================================================================
   app.js - the only JavaScript in this project.
   Its job: load warehouse.db into the browser with sql.js (SQLite), then run
   SQL. Every number on the page comes from a SQL query - the queries are the
   strings below and the files in the sql/ folder.
   ========================================================================== */

const STEPS = [
  ["01", "Look at the stock", "01_look_at_the_stock.sql"],
  ["02", "Stock by category", "02_stock_by_category.sql"],
  ["03", "Days of cover", "03_days_of_cover.sql"],
  ["04", "Reorder point", "04_reorder_point.sql"],
  ["05", "Stock status", "05_stock_status.sql"],
  ["06", "What to order", "06_what_to_order.sql"],
  ["07", "Cash tied up", "07_cash_tied_up.sql"],
  ["08", "Bonus: ABC analysis", "08_bonus_abc_analysis.sql"],
];
const STATUS_COLOURS = {
  "Healthy": "var(--good)", "Reorder now": "var(--warning)", "Overstock": "var(--serious)",
  "Out of stock": "var(--critical)", "Dead stock": "var(--neutral)",
};

let db;                 // the SQLite database
let currentSql = "";    // the step's original SQL, for the Reset button

// Run SQL and get back rows as objects: [{ column: value, ... }]
function rows(sql) {
  const result = db.exec(sql)[0];
  if (!result) return [];
  return result.values.map(v => Object.fromEntries(result.columns.map((c, i) => [c, v[i]])));
}
const money = v => "$" + Math.round(v).toLocaleString("en-AU");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- KPI tiles: each one is a SQL query ----------
const KPI_QUERIES = [
  ["Stock value", "var(--good)",
   "SELECT ROUND(SUM(on_hand * unit_cost)) AS value,\n       COUNT(*) AS products\nFROM stock;",
   r => [money(r.value), r.products + " products, at cost"]],
  ["Need ordering", "var(--warning)",
   "SELECT COUNT(*) AS products,\n       ROUND(SUM(order_qty * unit_cost)) AS cost\nFROM stock_health\nWHERE order_qty > 0;",
   r => [r.products + " products", money(r.cost) + " to order"]],
  ["Cash tied up", "var(--serious)",
   "SELECT ROUND(SUM(excess_value)) AS value,\n       ROUND(100 * SUM(excess_value) / SUM(stock_value)) AS pct\nFROM stock_health;",
   r => [money(r.value), r.pct + "% of stock is excess"]],
  ["Healthy SKUs", "var(--good)",
   "SELECT SUM(status = 'Healthy') AS healthy,\n       COUNT(*) AS products\nFROM stock_health;",
   r => [Math.round(100 * r.healthy / r.products) + "%", r.healthy + " of " + r.products + " need no action"]],
];
function renderKpis() {
  document.getElementById("kpis").innerHTML = KPI_QUERIES.map(([label, tone, sql, show]) => {
    const [value, detail] = show(rows(sql)[0]);
    return `<div class="card kpi" style="--tone:${tone}"><div class="label">${label}</div><div class="value">${value}</div>` +
      `<div class="detail">${detail}</div><details><summary>See the SQL</summary><pre>${esc(sql)}</pre></details></div>`;
  }).join("");
}

// ---------- Warehouse floor: one aisle per category, one bin per SKU ----------
function renderFloor() {
  const bins = rows("SELECT sku, product, category, on_hand, days_of_cover, status FROM stock_health ORDER BY category, sku;");
  const aisles = {};
  bins.forEach(b => (aisles[b.category] = aisles[b.category] || []).push(b));
  document.getElementById("floor").innerHTML = Object.entries(aisles).map(([cat, list], i) =>
    `<div class="aisle"><div class="aisle-label">AISLE ${String.fromCharCode(65 + i)}<b>${esc(cat)}</b>${list.length} SKUs</div><div class="rack">` +
    list.map(b => `<button type="button" class="bin${b.status === "Healthy" ? "" : " alert"}" style="--st:${STATUS_COLOURS[b.status]}" data-sku="${esc(b.sku)}" ` +
      `data-tip="<b>${esc(b.product)}</b>${esc(b.status)}<br>${b.on_hand} on hand${b.days_of_cover != null ? " · " + b.days_of_cover + " days of cover" : ""}">` +
      `<span class="sku">${esc(b.sku)}</span><span class="qty">${b.on_hand} units</span></button>`).join("") +
    `</div></div>`).join("");
  document.getElementById("legend").innerHTML = Object.entries(STATUS_COLOURS)
    .map(([s, c]) => `<span><i class="sw" style="background:${c}"></i>${s}</span>`).join("");
}

// ---------- SQL lab ----------
function renderSteps() {
  document.getElementById("steps").innerHTML = STEPS.map(([n, title], i) =>
    `<button type="button" class="step" data-step="${i}"><b>${n}</b>${title}</button>`).join("");
}
async function loadStep(i) {
  const [n, , file] = STEPS[i];
  document.querySelectorAll(".step").forEach(b => b.setAttribute("aria-current", String(b.dataset.step == i)));
  currentSql = await (await fetch("sql/" + file)).text();
  setEditor(currentSql, file);
  run();
}
function setEditor(sql, name) {
  document.getElementById("editor").value = sql;
  document.getElementById("file-name").textContent = name;
}

// Run the highlighted SQL, or everything if nothing is highlighted.
function run() {
  const ed = document.getElementById("editor");
  const picked = ed.value.slice(ed.selectionStart, ed.selectionEnd).trim();
  const sql = picked || ed.value;
  const out = document.getElementById("results");
  try {
    const results = db.exec(sql);
    if (!results.length) { out.innerHTML = `<p class="ok">Done. That SQL didn't return any rows.</p>`; return; }
    out.innerHTML = results.map((r, i) =>
      `<div><div class="result-title">Result ${i + 1} of ${results.length} · ${r.values.length} row${r.values.length === 1 ? "" : "s"}</div>` +
      `<div class="table-wrap"><table><thead><tr>${r.columns.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>` +
      r.values.map(v => `<tr>${v.map((cell, j) => formatCell(r.columns[j], cell)).join("")}</tr>`).join("") +
      `</tbody></table></div></div>`).join("");
  } catch (e) {
    out.innerHTML = `<div class="error">SQL error: ${esc(e.message)}<br>Check the spelling of table and column names, and that each query ends with ;</div>`;
  }
}
function formatCell(column, value) {
  if (value === null) return `<td class="num">–</td>`;
  if (column === "status" && STATUS_COLOURS[value]) return `<td><span class="badge"><i style="background:${STATUS_COLOURS[value]}"></i>${esc(value)}</span></td>`;
  if (column === "sku") return `<td><span class="sku-chip">${esc(value)}</span></td>`;
  if (typeof value === "number") return `<td class="num">${value.toLocaleString("en-AU", { maximumFractionDigits: 2 })}</td>`;
  return `<td>${esc(value)}</td>`;
}

// ---------- events ----------
function setup() {
  document.getElementById("steps").addEventListener("click", e => {
    const b = e.target.closest("[data-step]");
    if (b) loadStep(Number(b.dataset.step));
  });
  document.getElementById("btn-run").addEventListener("click", run);
  document.getElementById("btn-reset").addEventListener("click", () => { document.getElementById("editor").value = currentSql; run(); });
  document.getElementById("editor").addEventListener("keydown", e => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
  });
  const floor = document.getElementById("floor"), tip = document.getElementById("tip");
  floor.addEventListener("click", e => {
    const bin = e.target.closest("[data-sku]");
    if (!bin) return;
    document.querySelectorAll(".step").forEach(b => b.setAttribute("aria-current", "false"));
    setEditor(`-- Look up one SKU\nSELECT *\nFROM stock_health\nWHERE sku = '${bin.dataset.sku}';`, "lookup.sql");
    run();
    document.getElementById("lab-h").scrollIntoView({ behavior: "smooth" });
  });
  floor.addEventListener("mousemove", e => {
    const bin = e.target.closest("[data-tip]");
    if (!bin) { tip.style.opacity = 0; return; }
    tip.innerHTML = bin.dataset.tip; tip.style.opacity = 1;
    tip.style.left = Math.min(e.clientX + 14, innerWidth - 250) + "px"; tip.style.top = (e.clientY + 14) + "px";
  });
  floor.addEventListener("mouseleave", () => { tip.style.opacity = 0; });
}

// ---------- start: load SQLite and the database ----------
(async function start() {
  try {
    const SQL = await initSqlJs({ locateFile: f => "vendor/" + f });
    const buffer = await (await fetch("warehouse.db")).arrayBuffer();
    db = new SQL.Database(new Uint8Array(buffer));
    renderKpis(); renderFloor(); renderSteps(); setup();
    loadStep(5);   // start on "What to order"
  } catch (e) {
    document.getElementById("kpis").innerHTML = `<div class="error">Couldn't load the database: ${esc(e.message)}</div>`;
  }
})();

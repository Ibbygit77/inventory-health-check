/* ==========================================================================
   csv.js - reading a stock list from a CSV file (e.g. saved from Excel)
   ========================================================================== */

// The columns the tool needs, and the name it uses for each inside the code.
const REQUIRED_COLUMNS = {
  sku: "sku",
  product: "product",
  category: "category",
  on_hand: "onHand",
  unit_cost: "unitCost",
  avg_daily_sales: "avgDailySales",
  lead_time_days: "leadTimeDays",
};
const NUMBER_COLUMNS = ["on_hand", "unit_cost", "avg_daily_sales", "lead_time_days"];

// Split CSV text into rows of cells. Handles commas inside "quoted text".
function parseCsvText(text) {
  const rows = [];
  let row = [], cell = "", inQuotes = false;
  text = text.replace(/^﻿/, "");               // remove the invisible mark Excel sometimes adds
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }   // "" inside quotes = one quote
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ""; }); });
}

// Turn "On Hand" or "on-hand" into "on_hand", so headers are forgiving.
function normaliseHeader(h) {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

// Read a stock list. Returns { items, errors }.
function readStockCsv(text) {
  const rows = parseCsvText(text);
  if (rows.length < 2) return { items: [], errors: ["The file needs a header row and at least one product."] };

  const headers = rows[0].map(normaliseHeader);
  const missing = Object.keys(REQUIRED_COLUMNS).filter(function (c) { return headers.indexOf(c) === -1; });
  if (missing.length) {
    return { items: [], errors: ["Missing column" + (missing.length > 1 ? "s" : "") + ": " + missing.join(", ") +
      ". Download the template to see the expected layout."] };
  }

  const items = [], errors = [];
  rows.slice(1).forEach(function (cells, i) {
    const line = i + 2;   // +2: skip the header, and spreadsheets count from 1
    const item = {};
    let ok = true;
    Object.keys(REQUIRED_COLUMNS).forEach(function (col) {
      let value = (cells[headers.indexOf(col)] || "").trim();
      if (NUMBER_COLUMNS.indexOf(col) !== -1) {
        const n = Number(value.replace(/[$,\s]/g, ""));
        if (value === "" || !isFinite(n) || n < 0) {
          ok = false;
          errors.push("Row " + line + ": " + col + " should be a number of 0 or more (found \"" + value + "\").");
        }
        value = n;
      }
      item[REQUIRED_COLUMNS[col]] = value;
    });
    if (ok) items.push(item);
  });
  return { items: items, errors: errors };
}

// A small example file people can fill in.
const TEMPLATE_CSV =
  "sku,product,category,on_hand,unit_cost,avg_daily_sales,lead_time_days\n" +
  "EL-001,Wireless Earbuds,Electronics,65,45,2.3,19\n" +
  "HM-001,Scented Candle,Home,42,4,6.7,15\n" +
  "ST-006,Sticky Notes,Stationery,180,1,9.5,7\n";

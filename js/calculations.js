/* ==========================================================================
   calculations.js - the business logic of the Inventory Health Check

   Every formula the tool uses lives in this one file. Each small function
   takes plain numbers and gives back a number (or a word), so you can try
   them yourself in the browser console (press F12, then "Console"):

       daysOfCover(120, 4)            ->  30
       safetyStock(4, 0.3, 21, 1.65)  ->  9.07
       reorderPoint(4, 21, 9.07)      ->  93.07
   ========================================================================== */

// Service level -> z-score.
// A 95% service level means we aim to have stock on 95 days out of 100.
// Higher service = fewer stock-outs, but more safety stock (more cash tied up).
const Z_SCORES = { 90: 1.28, 95: 1.65, 98: 2.05, 99: 2.33 };


// 1. DAYS OF COVER
//    How many days the stock on hand will last at the normal sales rate.
function daysOfCover(onHand, dailySales) {
  if (dailySales <= 0) return Infinity;   // never sells, so it never runs out
  return onHand / dailySales;
}


// 2. SAFETY STOCK
//    A buffer for busier-than-normal days while we wait for a delivery.
//    variability = how much daily sales usually swing (0.3 means about 30%).
//    Busy and quiet days partly cancel out over time, hence the square root.
function safetyStock(dailySales, variability, leadTimeDays, z) {
  const dailySwing = dailySales * variability;   // standard deviation of daily sales
  return z * dailySwing * Math.sqrt(leadTimeDays);
}


// 3. REORDER POINT
//    When stock falls to this level, place an order. It covers the normal
//    sales expected during the supplier's lead time, plus the safety stock.
function reorderPoint(dailySales, leadTimeDays, safety) {
  return dailySales * leadTimeDays + safety;
}


// 4. SUGGESTED ORDER QUANTITY
//    Enough to cover the lead time AND the days until the next stock review,
//    plus safety stock, minus what is already on the shelf.
function suggestedOrder(onHand, dailySales, leadTimeDays, reviewDays, safety) {
  const target = dailySales * (leadTimeDays + reviewDays) + safety;
  return Math.max(0, Math.ceil(target - onHand));
}


// 5. EXCESS STOCK
//    Units beyond what we need for the "overstock limit" (e.g. 120 days).
//    If a product has stopped selling, every unit on hand is excess.
function excessUnits(onHand, dailySales, overstockDays) {
  if (dailySales <= 0) return onHand;
  return Math.max(0, onHand - dailySales * overstockDays);
}


// 6. ANNUAL VALUE (at cost)
//    How much money flows through a product in a year. Used to rank
//    products for the ABC analysis.
function annualValue(dailySales, unitCost) {
  return dailySales * 365 * unitCost;
}


// 7. ABC CLASS
//    Rank products by annual value, biggest first. The products making up
//    the first 80% of value are A, the next 15% are B, the last 5% are C.
//    valueBefore = total annual value of all products ranked above this one.
function abcClass(valueBefore, totalValue) {
  const shareBefore = totalValue > 0 ? valueBefore / totalValue : 1;
  if (shareBefore < 0.80) return "A";
  if (shareBefore < 0.95) return "B";
  return "C";
}


// 8. STOCK STATUS
//    The first rule that matches wins.
function stockStatus(onHand, dailySales, reorderAt, cover, overstockDays) {
  if (dailySales <= 0) return onHand > 0 ? "Dead stock" : "Healthy";
  if (onHand <= 0) return "Out of stock";
  if (onHand <= reorderAt) return "Reorder now";
  if (cover > overstockDays) return "Overstock";
  return "Healthy";
}


// RUN EVERYTHING
// Applies the formulas above to every product in the stock list.
// items: [{ sku, product, category, onHand, unitCost, avgDailySales, leadTimeDays }]
// settings: { serviceLevel, variability, reviewDays, overstockDays }
function analyseStock(items, settings) {
  const z = Z_SCORES[settings.serviceLevel];

  const rows = items.map(function (item) {
    const safety = safetyStock(item.avgDailySales, settings.variability, item.leadTimeDays, z);
    // Stock is counted in whole units, so the reorder point is rounded up.
    const reorderAt = Math.ceil(reorderPoint(item.avgDailySales, item.leadTimeDays, safety));
    const cover = daysOfCover(item.onHand, item.avgDailySales);
    const status = stockStatus(item.onHand, item.avgDailySales, reorderAt, cover, settings.overstockDays);
    const needsOrder = status === "Reorder now" || status === "Out of stock";
    const excess = excessUnits(item.onHand, item.avgDailySales, settings.overstockDays);

    return Object.assign({}, item, {
      safetyStock: safety,
      reorderPoint: reorderAt,
      daysOfCover: cover,
      status: status,
      suggestedOrder: needsOrder
        ? suggestedOrder(item.onHand, item.avgDailySales, item.leadTimeDays, settings.reviewDays, safety)
        : 0,
      stockValue: item.onHand * item.unitCost,
      excessValue: (status === "Overstock" || status === "Dead stock") ? excess * item.unitCost : 0,
      annualValue: annualValue(item.avgDailySales, item.unitCost),
    });
  });

  // The ABC class needs the whole list, ranked by annual value.
  const totalValue = rows.reduce(function (sum, r) { return sum + r.annualValue; }, 0);
  let valueBefore = 0;
  rows.slice()
    .sort(function (a, b) { return b.annualValue - a.annualValue; })
    .forEach(function (r, i) {
      r.abc = abcClass(valueBefore, totalValue);
      r.rank = i + 1;
      valueBefore += r.annualValue;
      r.cumulativeShare = totalValue > 0 ? valueBefore / totalValue : 0;
    });

  return rows;
}


// TOTALS FOR THE KPI CARDS AND THE STATUS CHART
function summarise(rows) {
  const sum = function (list, key) { return list.reduce(function (s, r) { return s + r[key]; }, 0); };
  const byStatus = {};
  STATUSES.forEach(function (s) {
    const list = rows.filter(function (r) { return r.status === s; });
    byStatus[s] = { count: list.length, stockValue: sum(list, "stockValue") };
  });
  const toOrder = rows.filter(function (r) { return r.suggestedOrder > 0; });
  return {
    products: rows.length,
    stockValue: sum(rows, "stockValue"),
    needOrder: toOrder.length,
    orderValue: toOrder.reduce(function (s, r) { return s + r.suggestedOrder * r.unitCost; }, 0),
    excessValue: sum(rows, "excessValue"),
    healthy: byStatus["Healthy"].count,
    byStatus: byStatus,
  };
}

// Display order: most urgent first.
const STATUSES = ["Out of stock", "Reorder now", "Overstock", "Dead stock", "Healthy"];

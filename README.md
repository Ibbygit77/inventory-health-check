# Inventory Health Check

A simple **SQL project** that answers the questions a warehouse team asks every week: **what to reorder, how much to order, and where cash is tied up in too much stock.** The idea comes from my time working in warehouse operations.

**SQL · SQLite · 43 products · fictional sample data (Harbour & Co.)**

**[▶ Open the interactive Warehouse SQL Lab](https://ibbygit77.github.io/inventory-health-check/)**: every SKU on a colour-coded warehouse floor, and the SQL below runs right in your browser.

---

## At a glance

| Measure | Result |
|---|---|
| Products in stock | 43 |
| Stock value (at cost) | $552,684 |
| Need ordering now | 11 products, $110,245 in total |
| Cash tied up in excess stock | $55,232 (10% of stock value) |
| Healthy products | 23 of 43 (53%) |

### Stock health

| Status | Products | Stock value | |
|---|---:|---:|---|
| Healthy | 23 | $277,107 | `████████████████████` |
| Reorder now | 9 | $67,957 | `████████` |
| Overstock | 6 | $200,438 | `█████` |
| Dead stock | 3 | $7,182 | `███` |
| Out of stock | 2 | $0 | `██` |

### What to do next
1. **Order 11 products now.** Water Bottle and Picnic Rug are out of stock, so customers can't buy them. The biggest order is Smart Watch (420 units).
2. **Pause orders for 6 overstocked products.** Insulated Cooler alone has $34,020 of excess stock.
3. **Clear out 3 discontinued lines** (DVD Player, Wall Calendar 2025, Wired Earphones) worth $7,182, through a sale or a supplier return.

---

## The rules, in plain English

| Measure | Rule | Example |
|---|---|---|
| Stock value | On hand × unit cost | 372 units × $120 = $44,640 |
| Days of cover | On hand ÷ daily sales | 120 units ÷ 4 a day = 30 days |
| Reorder point | Daily sales × (lead time + 7 safety days) | 4 × (21 + 7) = 112 units |
| Order quantity | Daily sales × (lead time + 7 safety days + 14-day review) − on hand | 4 × (21 + 7 + 14) − 50 = 118 units |
| Overstock | More than 120 days of cover | |
| Excess stock | (On hand − daily sales × 120) × unit cost | |

- **Lead time:** how many days the supplier takes to deliver.
- **7 safety days:** a one-week buffer in case sales are busier than normal.
- **14-day review:** stock is checked every two weeks, so an order must last until the next check.

---

## Try it yourself (5 minutes, no coding setup)

1. Install **DB Browser for SQLite**. It's free: [sqlitebrowser.org/dl](https://sqlitebrowser.org/dl/)
2. On this page, click **Code → Download ZIP**, then unzip the folder.
3. In DB Browser, click **Open Database** and choose `warehouse.db`.
4. Go to the **Execute SQL** tab, click the folder icon, and open a file from the `sql` folder.
5. **Highlight one query** and press **Ctrl+Enter**. The results appear underneath.

**To check your own stock list:** save it from Excel as a CSV file with the same columns as [`data/stock.csv`](data/stock.csv). Then:
1. In **Execute SQL**, run `DELETE FROM stock;`
2. Go to **File → Import → Table from CSV file**, choose your file, name the table `stock`, and click **Yes** to import into the existing table.
3. Press **Ctrl+S** to save, and run the queries again.

---

## The SQL, step by step

Each step is one file in the [`sql`](sql) folder, with comments explaining every line.

### Step 1: What do we have, and what is it worth?
New SQL: `SELECT`, `COUNT`, `SUM`, `ROUND` · [01_look_at_the_stock.sql](sql/01_look_at_the_stock.sql)
```sql
SELECT ROUND(SUM(on_hand * unit_cost)) AS total_stock_value
FROM stock;
```

| total_stock_value |
|---:|
| 552,684 |

### Step 2: Which categories hold the most stock value?
New SQL: `GROUP BY`, `ORDER BY ... DESC` · [02_stock_by_category.sql](sql/02_stock_by_category.sql)
```sql
SELECT category,
       COUNT(*)                        AS products,
       SUM(on_hand)                    AS units_on_hand,
       ROUND(SUM(on_hand * unit_cost)) AS stock_value
FROM stock
GROUP BY category
ORDER BY stock_value DESC;
```

| category | products | units_on_hand | stock_value | |
|---|---:|---:|---:|---|
| Outdoor | 8 | 8,271 | 203,476 | `████████████████████` |
| Electronics | 10 | 4,501 | 154,084 | `███████████████` |
| Kitchen | 8 | 7,684 | 126,019 | `████████████` |
| Stationery | 9 | 4,847 | 40,562 | `████` |
| Home | 8 | 5,594 | 28,543 | `███` |

**What it tells us:** Outdoor and Electronics hold most of the money, so buying too much in these categories hurts cash flow the most.

### Step 3: How many days will each product last?
New SQL: calculated columns, `WHERE` · [03_days_of_cover.sql](sql/03_days_of_cover.sql)
```sql
SELECT product,
       on_hand,
       avg_daily_sales,
       ROUND(on_hand / avg_daily_sales, 1) AS days_of_cover
FROM stock
WHERE avg_daily_sales > 0
ORDER BY days_of_cover;
```

| product | on_hand | avg_daily_sales | days_of_cover |
|---|---:|---:|---:|
| Water Bottle | 0 | 8.2 | 0 |
| Picnic Rug | 0 | 2.8 | 0 |
| Ceramic Vase | 26 | 6.7 | 3.9 |
| Cast Iron Pan | 174 | 25.7 | 6.8 |
| French Press | 22 | 2.9 | 7.6 |
| Cushion Cover | 55 | 7.1 | 7.7 |

*First 6 of 40 rows.* **What it tells us:** two products have already run out, and four more will run out within about a week.

### Step 4: When should we reorder?
New SQL: `CAST(... AS INTEGER)` · [04_reorder_point.sql](sql/04_reorder_point.sql)
```sql
SELECT product,
       avg_daily_sales,
       lead_time_days,
       on_hand,
       CAST(ROUND(avg_daily_sales * (lead_time_days + 7)) AS INTEGER) AS reorder_point
FROM stock
WHERE avg_daily_sales > 0
ORDER BY product;
```
**Example:** Smart Watch sells 18 a day and takes 23 days to arrive, so its reorder point is 18 × (23 + 7) = **540**. There are only 372 on hand, so it's time to order.

### Step 5: Which products need action?
New SQL: `CASE WHEN ... THEN ... END` (like IF in Excel) · [05_stock_status.sql](sql/05_stock_status.sql)
```sql
SELECT product,
       on_hand,
       avg_daily_sales,
       CASE
           WHEN avg_daily_sales = 0 AND on_hand > 0 THEN 'Dead stock'
           WHEN on_hand = 0                         THEN 'Out of stock'
           WHEN on_hand <= ROUND(avg_daily_sales * (lead_time_days + 7)) THEN 'Reorder now'
           WHEN on_hand > avg_daily_sales * 120     THEN 'Overstock'
           ELSE 'Healthy'
       END AS status
FROM stock
ORDER BY status;
```
The database also has a saved query (a **view**) called `stock_health` that works out steps 3–5 for every product, so the next steps can simply use `FROM stock_health`. The totals for each status are in the **Stock health** table at the top of this page.

### Step 6: What should we order today, and how much?
New SQL: `WHERE ... IN (...)`, sorting by two columns · [06_what_to_order.sql](sql/06_what_to_order.sql)
```sql
SELECT status, sku, product, on_hand, reorder_point, order_qty,
       ROUND(order_qty * unit_cost) AS order_cost
FROM stock_health
WHERE status IN ('Out of stock', 'Reorder now')
ORDER BY status, order_cost DESC;
```

| status | product | on_hand | reorder_point | order_qty | order_cost | |
|---|---|---:|---:|---:|---:|---|
| Out of stock | Water Bottle | 0 | 189 | 303 | 1,818 | `█` |
| Out of stock | Picnic Rug | 0 | 106 | 146 | 1,752 | `█` |
| Reorder now | Smart Watch | 372 | 540 | 420 | 50,400 | `████████████████████` |
| Reorder now | Cast Iron Pan | 174 | 591 | 777 | 23,310 | `█████████` |
| Reorder now | Hiking Backpack | 311 | 604 | 549 | 21,960 | `█████████` |
| Reorder now | Sun Umbrella | 156 | 218 | 157 | 2,826 | `█` |
| Reorder now | Desk Planner | 152 | 279 | 356 | 2,136 | `█` |
| Reorder now | Desk Lamp | 70 | 122 | 133 | 2,128 | `█` |
| Reorder now | Ceramic Vase | 26 | 127 | 195 | 1,755 | `█` |
| Reorder now | French Press | 22 | 61 | 80 | 1,120 | `█` |
| Reorder now | Cushion Cover | 55 | 163 | 208 | 1,040 | `█` |

**Total: 11 products, $110,245.** Three best-sellers (Smart Watch, Cast Iron Pan and Hiking Backpack) make up 87% of the cost.

### Step 7: Where is cash tied up?
[07_cash_tied_up.sql](sql/07_cash_tied_up.sql)
```sql
SELECT status, product, on_hand, days_of_cover,
       ROUND(excess_value) AS excess_value
FROM stock_health
WHERE status IN ('Overstock', 'Dead stock')
ORDER BY excess_value DESC;
```

| status | product | on_hand | days_of_cover | excess_value | |
|---|---|---:|---:|---:|---|
| Overstock | Insulated Cooler | 4,464 | 153.4 | 34,020 | `████████████████████` |
| Dead stock | DVD Player | 170 | – | 5,950 | `████` |
| Overstock | Beach Towel | 1,925 | 185.1 | 5,416 | `███` |
| Overstock | Camping Chair | 417 | 189.5 | 3,366 | `██` |
| Overstock | Photo Frame | 3,738 | 159.7 | 2,790 | `██` |
| Overstock | Phone Charger | 840 | 182.6 | 1,728 | `█` |
| Dead stock | Wall Calendar 2025 | 312 | – | 936 | `█` |
| Overstock | Tea Infuser | 1,685 | 153.2 | 730 | `█` |
| Dead stock | Wired Earphones | 74 | – | 296 | `█` |

**Total: $55,232 tied up (10% of all stock).** Pausing orders or running a promotion would free up that cash.

### Step 8 (bonus): Which products matter most?
New SQL: `WITH`, window functions · [08_bonus_abc_analysis.sql](sql/08_bonus_abc_analysis.sql)

An **ABC analysis** ranks products by the money they move in a year. In this data, **11 products (26%) are class A** and move about 80% of the value; the top three are Smart Watch, Insulated Cooler and Coffee Grinder. This step uses more advanced SQL, so it's a good one to come back to later.

---

## Practice questions

Try these in DB Browser. Click to see an answer.

**1. Which products cost more than $30 per unit?**
<details markdown="1"><summary>Answer</summary>

```sql
SELECT product, unit_cost
FROM stock
WHERE unit_cost > 30
ORDER BY unit_cost DESC;
```
</details>

**2. Which 5 products sell the most units per day?**
<details markdown="1"><summary>Answer</summary>

```sql
SELECT product, avg_daily_sales
FROM stock
ORDER BY avg_daily_sales DESC
LIMIT 5;
```
</details>

**3. Which Electronics products need reordering?**
<details markdown="1"><summary>Answer</summary>

```sql
SELECT product, on_hand, reorder_point, order_qty
FROM stock_health
WHERE category = 'Electronics' AND status = 'Reorder now';
```
</details>

**4. What would the reorder points be with a 10-day buffer instead of 7?**
<details markdown="1"><summary>Answer</summary>

```sql
SELECT product,
       CAST(ROUND(avg_daily_sales * (lead_time_days + 10)) AS INTEGER) AS reorder_point
FROM stock
WHERE avg_daily_sales > 0;
```
</details>

**5. How much stock value is in each category, for healthy products only?**
<details markdown="1"><summary>Answer</summary>

```sql
SELECT category, ROUND(SUM(stock_value)) AS stock_value
FROM stock_health
WHERE status = 'Healthy'
GROUP BY category
ORDER BY stock_value DESC;
```
</details>

---

## What's in this project

| File | What it is |
|---|---|
| [`warehouse.db`](warehouse.db) | The ready-made database: open it in DB Browser for SQLite |
| [`sql/`](sql) | Steps 1–8, one business question per file, with comments on every line |
| [`database/build_database.sql`](database/build_database.sql) | How the database was made: the `stock` table, the `stock_health` view and the data |
| [`data/stock.csv`](data/stock.csv) | The stock list as a spreadsheet file (opens in Excel) |

## About the data
The sample stock list is for **Harbour & Co.**, the fictional retailer from my [Retail Sales Analysis](https://github.com/Ibbygit77/retail-sales-analysis) project. It uses the same products and unit costs; stock levels, sales rates and lead times are made up.

---
**Ibrahim Camara** · Bachelor of Commerce (Business Information Systems), Macquarie University · [LinkedIn](https://www.linkedin.com/in/ibrahim-camara-832177325/)

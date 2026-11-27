# Inventory Health Check

**[▶ Open the tool](https://ibbygit77.github.io/inventory-health-check/)**

Upload a stock list and instantly see **what to reorder, what's overstocked and which products matter most**, with every number explained in plain English.

![Inventory Health Check screenshot](screenshot.png)

## The business problem
Every warehouse and store balances two risks:
- **Running out**: customers can't buy, and sales are lost.
- **Overstocking**: cash sits on shelves, takes up space and risks becoming obsolete.

Inventory teams answer the same questions every week: *What do we need to order? How much? Where is cash tied up? Which products deserve the most attention?* This tool answers them from a simple stock list, using standard inventory formulas. The idea comes from my experience in warehouse operations, picking, packing and managing stock with RF scanners.

## What it does
- **KPI cards**: stock value, products to reorder, excess stock, share of healthy products
- **ABC analysis**: finds the small group of products that drives most of the value
- **Stock health**: every product classed as *Out of stock*, *Reorder now*, *Overstock*, *Dead stock* or *Healthy*
- **What to do next**: a short, plain-English to-do list
- **Action list**: sortable, filterable and searchable, with a suggested order quantity for each product. Click a product to see a step-by-step explanation of its numbers.
- **Settings** (service level, demand variability, review period, overstock limit): change them and every number updates
- **Upload your own CSV** (stays in your browser) and **download results** as a CSV

## The formulas
| Measure | Formula | What it tells you |
|---|---|---|
| Days of cover | On hand ÷ Sales per day | How long stock will last |
| Safety stock | z × (Sales per day × Variability) × √Lead time | Buffer for busier-than-normal days |
| Reorder point | Sales per day × Lead time + Safety stock | When to place an order |
| Order quantity | Sales per day × (Lead time + Review period) + Safety stock − On hand | How much to order |
| Excess stock | (On hand − Sales per day × Overstock limit) × Unit cost | Cash tied up in too much stock |
| ABC class | Rank by annual value (sales per day × 365 × unit cost): first 80% = A, next 15% = B, last 5% = C | Where to focus attention |

z comes from the service level: 90% → 1.28, 95% → 1.65, 98% → 2.05, 99% → 2.33.

Each formula is a small, commented function in [`js/calculations.js`](js/calculations.js), and the tool's **How it works** section shows the same logic written in **SQL**.

## Use your own data
Save a stock list from Excel as CSV with these columns (or download the template from the tool):

| Column | Example | Meaning |
|---|---|---|
| `sku` | EL-001 | Product code |
| `product` | Wireless Earbuds | Product name |
| `category` | Electronics | Product group |
| `on_hand` | 65 | Units in stock now |
| `unit_cost` | 45 | Cost per unit ($) |
| `avg_daily_sales` | 2.3 | Average units sold per day |
| `lead_time_days` | 19 | Days from order to delivery |

Column names are forgiving: `On Hand` works as well as `on_hand`. The file is read in your browser and is never uploaded.

## Project structure
| File | What it does |
|---|---|
| [`index.html`](index.html) | The page layout |
| [`css/style.css`](css/style.css) | Colours, layout, light and dark mode |
| [`js/calculations.js`](js/calculations.js) | **All the business formulas**, one function each |
| [`js/csv.js`](js/csv.js) | Reads and checks a CSV file |
| [`js/charts.js`](js/charts.js) | Draws the ABC and stock-health charts as SVG |
| [`js/app.js`](js/app.js) | Connects everything: settings, filters, table, explanations |
| [`tests/index.html`](tests/index.html) | 22 automatic checks of the formulas and CSV reader |
| [`tools/make_sample_data.py`](tools/make_sample_data.py) | Creates the sample stock list |

Plain HTML, CSS and JavaScript, with no frameworks, libraries or build step.

## Run it yourself
Download the repository and **double-click `index.html`**; it works offline. To run the tests, open [`tests/index.html`](https://ibbygit77.github.io/inventory-health-check/tests/) in a browser.

## About the sample data
The sample stock list is for **Harbour & Co.**, the fictional retailer from my [Retail Sales Analysis](https://github.com/Ibbygit77/retail-sales-analysis) project. It uses the same products and unit costs. Stock levels and lead times are generated with a fixed seed so the results are reproducible.

---
**Ibrahim Camara** · Bachelor of Commerce (Business Information Systems), Macquarie University · [LinkedIn](https://www.linkedin.com/in/ibrahim-camara-832177325/)

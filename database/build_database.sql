-- =====================================================================
-- build_database.sql - how warehouse.db was made
--
-- You do NOT need to run this: warehouse.db is already built.
-- It is here so you can see exactly what is inside the database.
-- =====================================================================

-- ---------------------------------------------------------------------
-- The stock table: one row per product in the warehouse (43 products)
-- ---------------------------------------------------------------------
CREATE TABLE stock (
    sku             TEXT PRIMARY KEY,  -- product code, e.g. 'EL-004'
    product         TEXT NOT NULL,     -- product name, e.g. 'Smart Watch'
    category        TEXT NOT NULL,     -- Electronics, Home, Kitchen, Outdoor, Stationery
    on_hand         INTEGER NOT NULL,  -- units on the shelf right now
    unit_cost       REAL NOT NULL,     -- what one unit costs us ($)
    avg_daily_sales REAL NOT NULL,     -- units sold on an average day
    lead_time_days  INTEGER NOT NULL   -- days from ordering to delivery
);

-- ---------------------------------------------------------------------
-- The stock_health view: a saved query that works out every number
-- for every product. Use it like a table:  SELECT * FROM stock_health;
--
-- The rules (the same ones explained step by step in the sql/ folder):
--   stock value    = on hand x unit cost
--   days of cover  = on hand / daily sales
--   reorder point  = daily sales x (lead time + 7 safety days)
--   order quantity = daily sales x (lead time + 7 safety days + 14-day review) - on hand
--   overstock      = more than 120 days of stock
-- ---------------------------------------------------------------------
CREATE VIEW stock_health AS
SELECT
    sku,
    product,
    category,
    on_hand,
    unit_cost,
    avg_daily_sales,
    lead_time_days,
    ROUND(on_hand * unit_cost, 2) AS stock_value,
    CASE WHEN avg_daily_sales > 0
         THEN ROUND(on_hand / avg_daily_sales, 1)
    END AS days_of_cover,
    CAST(ROUND(avg_daily_sales * (lead_time_days + 7)) AS INTEGER) AS reorder_point,
    CASE
        WHEN avg_daily_sales = 0 AND on_hand > 0 THEN 'Dead stock'
        WHEN on_hand = 0                         THEN 'Out of stock'
        WHEN on_hand <= ROUND(avg_daily_sales * (lead_time_days + 7)) THEN 'Reorder now'
        WHEN on_hand > avg_daily_sales * 120     THEN 'Overstock'
        ELSE 'Healthy'
    END AS status,
    CASE
        WHEN avg_daily_sales > 0 AND on_hand <= ROUND(avg_daily_sales * (lead_time_days + 7))
        THEN CAST(ROUND(avg_daily_sales * (lead_time_days + 7 + 14)) AS INTEGER) - on_hand
        ELSE 0
    END AS order_qty,
    CASE
        WHEN avg_daily_sales = 0           THEN ROUND(on_hand * unit_cost, 2)
        WHEN on_hand > avg_daily_sales * 120 THEN ROUND((on_hand - avg_daily_sales * 120) * unit_cost, 2)
        ELSE 0
    END AS excess_value
FROM stock;

-- ---------------------------------------------------------------------
-- The data (Harbour & Co. sample stock list - fictional)
-- ---------------------------------------------------------------------
INSERT INTO stock (sku, product, category, on_hand, unit_cost, avg_daily_sales, lead_time_days) VALUES
('EL-001', 'Wireless Earbuds', 'Electronics', 1033, 45, 9.6, 20),
('EL-002', 'Bluetooth Speaker', 'Electronics', 536, 38, 7.8, 22),
('EL-003', 'Phone Charger', 'Electronics', 840, 6, 4.6, 24),
('EL-004', 'Smart Watch', 'Electronics', 372, 120, 18.0, 23),
('EL-005', 'Laptop Stand', 'Electronics', 205, 18, 4.8, 22),
('EL-006', 'USB-C Hub', 'Electronics', 180, 22, 4.7, 22),
('EL-007', 'Webcam HD', 'Electronics', 486, 30, 4.7, 21),
('EL-008', 'Power Bank', 'Electronics', 605, 15, 5.5, 21),
('HM-001', 'Scented Candle', 'Home', 853, 4, 8.6, 13),
('HM-002', 'Throw Blanket', 'Home', 362, 20, 4.5, 17),
('HM-003', 'Ceramic Vase', 'Home', 26, 9, 6.7, 12),
('HM-004', 'Desk Lamp', 'Home', 70, 16, 5.8, 14),
('HM-005', 'Cushion Cover', 'Home', 55, 5, 7.1, 16),
('HM-006', 'Wall Clock', 'Home', 282, 12, 3.5, 11),
('HM-007', 'Photo Frame', 'Home', 3738, 3, 23.4, 11),
('HM-008', 'Storage Basket', 'Home', 208, 8, 7.9, 14),
('KT-001', 'Coffee Grinder', 'Kitchen', 2353, 28, 27.7, 17),
('KT-002', 'Chef Knife', 'Kitchen', 1388, 25, 22.3, 14),
('KT-003', 'Cutting Board', 'Kitchen', 1361, 7, 22.9, 14),
('KT-004', 'Water Bottle', 'Kitchen', 0, 6, 8.2, 16),
('KT-005', 'French Press', 'Kitchen', 22, 14, 2.9, 14),
('KT-006', 'Mixing Bowls', 'Kitchen', 701, 10, 7.5, 13),
('KT-007', 'Tea Infuser', 'Kitchen', 1685, 2, 11.0, 17),
('KT-008', 'Cast Iron Pan', 'Kitchen', 174, 30, 25.7, 16),
('OD-001', 'Picnic Rug', 'Outdoor', 0, 12, 2.8, 31),
('OD-002', 'Camping Chair', 'Outdoor', 417, 22, 2.2, 27),
('OD-003', 'Insulated Cooler', 'Outdoor', 4464, 35, 29.1, 31),
('OD-004', 'Beach Towel', 'Outdoor', 1925, 8, 10.4, 29),
('OD-005', 'Hiking Backpack', 'Outdoor', 311, 40, 18.3, 26),
('OD-006', 'Head Torch', 'Outdoor', 214, 9, 2.5, 25),
('OD-007', 'Sun Umbrella', 'Outdoor', 156, 18, 6.8, 25),
('OD-008', 'Drink Flask', 'Outdoor', 784, 7, 11.5, 26),
('ST-001', 'Notebook A5', 'Stationery', 459, 2, 8.9, 10),
('ST-002', 'Fountain Pen', 'Stationery', 1024, 15, 9.5, 4),
('ST-003', 'Desk Planner', 'Stationery', 152, 6, 16.4, 10),
('ST-004', 'Highlighter Set', 'Stationery', 453, 2, 6.3, 4),
('ST-005', 'Leather Folio', 'Stationery', 816, 20, 7.7, 9),
('ST-006', 'Sticky Notes', 'Stationery', 295, 1, 13.2, 10),
('ST-007', 'Pencil Case', 'Stationery', 907, 4, 8.8, 7),
('ST-008', 'Gel Pen Pack', 'Stationery', 429, 3, 9.1, 6),
('EL-009', 'DVD Player', 'Electronics', 170, 35, 0, 21),
('EL-010', 'Wired Earphones', 'Electronics', 74, 4, 0, 21),
('ST-009', 'Wall Calendar 2025', 'Stationery', 312, 3, 0, 7);

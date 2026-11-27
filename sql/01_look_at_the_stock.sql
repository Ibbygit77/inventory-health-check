-- =====================================================================
-- STEP 1: Look at the stock list
-- Business question: What do we have in the warehouse, and what is it worth?
--
-- New SQL in this step:
--   SELECT ... FROM ...   choose columns from a table
--   *                     means "all columns"
--   LIMIT 10              only show the first 10 rows
--   COUNT(*)              count the rows
--   SUM(...)              add numbers up
--   AS name               give a result column a clear name
--
-- How to run one query in DB Browser for SQLite:
--   highlight it with your mouse, then press Ctrl+Enter
-- =====================================================================


-- 1a. See the first 10 products in the stock table
SELECT *
FROM stock
LIMIT 10;


-- 1b. How many products do we stock?
SELECT COUNT(*) AS products
FROM stock;


-- 1c. What is all our stock worth?
--     For each product: units on hand x cost of one unit.
--     SUM adds that up for every product. ROUND removes the decimals.
SELECT ROUND(SUM(on_hand * unit_cost)) AS total_stock_value
FROM stock;


-- What the result tells us (sample data):
--   43 products, worth about $553,000 at cost.

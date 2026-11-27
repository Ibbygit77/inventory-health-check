-- =====================================================================
-- STEP 5: Give every product a status
-- Business question: Which products are fine, and which need action?
--
-- The rules, checked in this order (the first one that is true wins):
--   Dead stock    -> it doesn't sell, but we still have some
--   Out of stock  -> 0 units on hand
--   Reorder now   -> stock is at or below the reorder point (step 4)
--   Overstock     -> more than 120 days of stock (step 3)
--   Healthy       -> none of the above
--
-- New SQL in this step:
--   CASE WHEN ... THEN ... ELSE ... END
--   works like IF in Excel: it gives a different answer depending on the row
-- =====================================================================


-- 5a. Work out the status for every product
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


-- 5b. The shortcut: the database has a saved query (a VIEW) called
--     stock_health that already does steps 3, 4 and 5 for every product.
--     From now on we can simply SELECT from it.
--     Here we count how many products have each status:
SELECT status,
       COUNT(*)                AS products,
       ROUND(SUM(stock_value)) AS stock_value
FROM stock_health
GROUP BY status
ORDER BY products DESC;


-- What the result tells us (sample data):
--   23 products are healthy. 11 need ordering (9 low, 2 out of stock),
--   6 are overstocked and 3 have stopped selling.

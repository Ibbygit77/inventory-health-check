-- =====================================================================
-- STEP 7: Cash tied up in too much stock
-- Business question: Where is money sitting on shelves doing nothing?
--
-- The rule:  excess stock = units beyond 120 days of sales x unit cost
--            (if a product has stopped selling, ALL of it is excess)
--   Example: sells 2 a day, 400 on hand -> 120 days needs 240 units,
--            so 160 units are excess. At $10 each that's $1,600.
-- =====================================================================


-- 7a. Overstocked and dead products, biggest problem first
SELECT status,
       product,
       on_hand,
       days_of_cover,
       ROUND(excess_value) AS excess_value
FROM stock_health
WHERE status IN ('Overstock', 'Dead stock')
ORDER BY excess_value DESC;


-- 7b. The total cash tied up
SELECT ROUND(SUM(excess_value))                          AS cash_tied_up,
       ROUND(100 * SUM(excess_value) / SUM(stock_value), 1) AS percent_of_stock_value
FROM stock_health;


-- What the result tells us (sample data):
--   About $55,000 (10% of all stock) is excess. Pausing orders for these
--   products, or running a promotion, would free up that cash.

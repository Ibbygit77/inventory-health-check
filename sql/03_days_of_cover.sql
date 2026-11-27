-- =====================================================================
-- STEP 3: Days of cover
-- Business question: How many days will each product last?
--
-- The rule:  days of cover = units on hand / units sold per day
--   Example: 120 units on hand, selling 4 a day -> 120 / 4 = 30 days
--
-- New SQL in this step:
--   a calculated column   you can do maths inside SELECT
--   WHERE                 only keep rows that match a condition
--   ORDER BY (ascending)  smallest first, so the products that will run
--                         out soonest are at the top
-- =====================================================================


SELECT product,
       on_hand,
       avg_daily_sales,
       ROUND(on_hand / avg_daily_sales, 1) AS days_of_cover   -- 1 decimal place
FROM stock
WHERE avg_daily_sales > 0      -- skip products that don't sell (you can't divide by 0)
ORDER BY days_of_cover;


-- What the result tells us (sample data):
--   Two products have 0 days left (they are out of stock), and several
--   will run out within about a week. Those need attention first.

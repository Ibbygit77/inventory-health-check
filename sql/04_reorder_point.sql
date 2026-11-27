-- =====================================================================
-- STEP 4: Reorder point
-- Business question: At what stock level should we place a new order?
--
-- The rule:  reorder point = daily sales x (lead time + 7 safety days)
--   Lead time is how long the supplier takes to deliver. The 7 safety
--   days are a one-week buffer in case sales are busier than normal.
--   Example: sells 4 a day, 21-day lead time -> 4 x (21 + 7) = 112 units
--   If stock drops to 112 or lower, it's time to order.
--
-- New SQL in this step:
--   CAST(... AS INTEGER)  shows the answer as a whole number of units
-- =====================================================================


SELECT product,
       avg_daily_sales,
       lead_time_days,
       on_hand,
       CAST(ROUND(avg_daily_sales * (lead_time_days + 7)) AS INTEGER) AS reorder_point
FROM stock
WHERE avg_daily_sales > 0
ORDER BY product;


-- Try it: change 7 to 10 and run it again. A bigger buffer means a
-- higher reorder point: fewer stock-outs, but more cash tied up in stock.

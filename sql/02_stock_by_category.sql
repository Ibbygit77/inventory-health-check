-- =====================================================================
-- STEP 2: Stock by category
-- Business question: Which categories hold the most stock value?
--
-- New SQL in this step:
--   GROUP BY category     put the rows into one group per category,
--                         so COUNT and SUM work out a total for each group
--   ORDER BY ... DESC     sort the results, biggest first
-- =====================================================================


SELECT category,
       COUNT(*)                        AS products,       -- how many products in the category
       SUM(on_hand)                    AS units_on_hand,  -- total units on the shelves
       ROUND(SUM(on_hand * unit_cost)) AS stock_value     -- what those units are worth
FROM stock
GROUP BY category
ORDER BY stock_value DESC;


-- What the result tells us (sample data):
--   Outdoor and Electronics hold most of the money. These are the
--   categories where buying too much hurts cash flow the most.

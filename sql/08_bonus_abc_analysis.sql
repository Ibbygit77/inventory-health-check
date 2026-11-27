-- =====================================================================
-- STEP 8 (BONUS - come back to this later): ABC analysis
-- Business question: Which products matter most?
--
-- The idea: rank products by how much money they move in a year
-- (daily sales x 365 x unit cost). The products that make up the first
-- 80% of that value are class A, the next 15% are class B, the rest C.
-- Class A products deserve the most attention.
--
-- New SQL in this step (more advanced):
--   WITH name AS (...)        a temporary named query you can reuse below
--   SUM(...) OVER (...)       a "window function": a running total
-- =====================================================================


WITH yearly AS (
    -- money each product moves in a year, at cost
    SELECT sku, product, avg_daily_sales * 365 * unit_cost AS annual_value
    FROM stock
),
ranked AS (
    SELECT sku,
           product,
           annual_value,
           -- running total of everything ranked ABOVE this product
           SUM(annual_value) OVER (ORDER BY annual_value DESC) - annual_value AS value_before,
           SUM(annual_value) OVER ()                                          AS total_value
    FROM yearly
)
SELECT product,
       ROUND(annual_value) AS annual_value,
       CASE
           WHEN value_before < 0.80 * total_value THEN 'A'
           WHEN value_before < 0.95 * total_value THEN 'B'
           ELSE 'C'
       END AS abc_class
FROM ranked
ORDER BY annual_value DESC;


-- What the result tells us (sample data):
--   About a quarter of the products (11) are class A and move roughly
--   80% of the value. Check these most often.

-- =====================================================================
-- STEP 6: The order list
-- Business question: What should we order today, and how much?
--
-- The rule:  order quantity = daily sales x (lead time + 7 safety days
--                              + 14-day review period) - units on hand
--   The 14-day review period means we check stock every two weeks, so
--   the order has to last until the next check as well.
--
-- New SQL in this step:
--   WHERE status IN ('A', 'B')   keep rows that match any value in the list
--   ORDER BY two columns         sort by the first, then by the second
-- =====================================================================


-- 6a. Products to order, out-of-stock items first, then the biggest orders
SELECT status,
       sku,
       product,
       on_hand,
       reorder_point,
       order_qty,
       ROUND(order_qty * unit_cost) AS order_cost
FROM stock_health
WHERE status IN ('Out of stock', 'Reorder now')
ORDER BY status, order_cost DESC;


-- 6b. The total we need to spend
SELECT COUNT(*)                         AS products_to_order,
       ROUND(SUM(order_qty * unit_cost)) AS total_order_cost
FROM stock_health
WHERE order_qty > 0;


-- What the result tells us (sample data):
--   Order 11 products today. Picnic Rug and Water Bottle are completely
--   out of stock, so customers can't buy them until the order arrives.

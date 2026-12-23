/** The newest orders, each with its customer and its lines. */
export async function listOrders(db, limit) {
    const { rows: orders } = await db.query(
        `SELECT orders.id, orders.status, orders.created_at, customers.name AS customer
         FROM orders JOIN customers ON customers.id = orders.customer_id
         ORDER BY orders.created_at DESC
         LIMIT $1`,
        [limit]
    );
    for (const order of orders) {
        const { rows } = await db.query("SELECT product, quantity, price_cents FROM order_lines WHERE order_id = $1 ORDER BY id", [order.id]);
        order.lines = rows;
    }
    return orders;
}

/** Stores an order and its lines, both or neither, and returns the order. */
export async function createOrder(db, { customerId, lines }) {
    const { rows } = await db.query(
        `WITH created AS (
             INSERT INTO orders (customer_id) VALUES ($1) RETURNING id, status, created_at
         ), stored AS (
             INSERT INTO order_lines (order_id, product, quantity, price_cents)
             SELECT created.id, line.product, line.quantity, line.price_cents
             FROM created, jsonb_to_recordset($2::jsonb) AS line (product text, quantity integer, price_cents integer)
         )
         SELECT id, status, created_at FROM created`,
        [customerId, JSON.stringify(lines)]
    );
    return rows[0];
}

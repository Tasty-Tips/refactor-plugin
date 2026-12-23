/** The newest orders of the customers whose name contains a term. */
export async function searchOrders(db, term) {
    const { rows } = await db.query(
        `SELECT orders.id, orders.status, customers.name AS customer
         FROM orders JOIN customers ON customers.id = orders.customer_id
         WHERE customers.name ILIKE '%${term}%'
         ORDER BY orders.created_at DESC
         LIMIT 50`
    );
    return rows;
}

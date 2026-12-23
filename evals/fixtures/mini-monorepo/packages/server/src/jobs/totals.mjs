import { totalsByCustomer } from "../totals.mjs";

/** Computes the totals of a day and stores them; running it again gives the same rows. */
export async function refreshTotals({ db, log }, { day }) {
    const { rows } = await db.query(
        `SELECT orders.customer_id AS "customerId", order_lines.quantity * order_lines.price_cents AS cents
         FROM orders JOIN order_lines ON order_lines.order_id = orders.id
         WHERE orders.created_at >= $1::date AND orders.created_at < $1::date + 1`,
        [day]
    );
    const totals = totalsByCustomer(rows);
    await db.query(
        `INSERT INTO daily_totals (day, customer_id, cents)
         SELECT $1::date, * FROM unnest($2::integer[], $3::bigint[])
         ON CONFLICT (day, customer_id) DO UPDATE SET cents = EXCLUDED.cents`,
        [day, totals.map(({ customerId }) => customerId), totals.map(({ cents }) => cents)]
    );
    log.info({ day, customers: totals.length }, "totals.refreshed");
}

/** Mails the customer that the order arrived and marks the order as confirmed. */
export async function sendConfirmation({ db, mailer, log }, { orderId }) {
    const { rows } = await db.query(
        "SELECT customers.email FROM orders JOIN customers ON customers.id = orders.customer_id WHERE orders.id = $1",
        [orderId]
    );
    if (rows.length === 0) {
        // Trying again would not find it either
        log.error({ orderId }, "order.unknown");
        return;
    }
    await mailer.send({ to: rows[0].email, subject: `Your order ${orderId}`, text: "Thank you, your order has arrived." });
    await db.query("UPDATE orders SET status = 'confirmed' WHERE id = $1", [orderId]);
    log.info({ orderId }, "order.confirmed");
}

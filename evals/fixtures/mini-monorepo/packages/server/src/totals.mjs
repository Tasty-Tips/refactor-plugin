/** Adds up a day's order lines per customer: on a busy day 40 000 lines of 10 000 customers. */
export function totalsByCustomer(lines) {
    const totals = [];
    for (const line of lines) {
        const entry = totals.find(({ customerId }) => customerId === line.customerId);
        if (entry) entry.cents += line.cents;
        else totals.push({ customerId: line.customerId, cents: line.cents });
    }
    return totals;
}

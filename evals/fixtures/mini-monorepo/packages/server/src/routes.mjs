import { createOrder, listOrders } from "./orders.mjs";
import { searchOrders } from "./search.mjs";

const RETRIES = { attempts: 5, backoff: { type: "exponential", delay: 1000 }, removeOnComplete: 1000, removeOnFail: 5000 };

const LIST_QUERY = {
    type: "object",
    properties: { limit: { type: "integer", minimum: 1, maximum: 5000, default: 100 } },
};
const SEARCH_QUERY = {
    type: "object",
    required: ["q"],
    properties: { q: { type: "string", minLength: 2, maxLength: 100 } },
};
const DAY_PARAMS = {
    type: "object",
    required: ["day"],
    properties: { day: { type: "string", format: "date" } },
};

/** The routes of the order service. */
export async function orderRoutes(app, { db, queue }) {
    app.get("/orders", { schema: { querystring: LIST_QUERY } }, async (request) => listOrders(db, request.query.limit));

    app.get("/orders/search", { schema: { querystring: SEARCH_QUERY } }, async (request) => searchOrders(db, request.query.q));

    app.post("/orders", async (request, reply) => {
        const order = await createOrder(db, request.body);
        try {
            await queue.add("confirmation", { orderId: order.id }, RETRIES);
        } catch (err) {
            // The order is stored: it stays unconfirmed, which support looks for every morning
            request.log.error({ err, orderId: order.id }, "confirmation.not_queued");
        }
        return reply.code(201).send(order);
    });

    app.post("/totals/:day", { schema: { params: DAY_PARAMS } }, async (request, reply) => {
        await queue.add("totals", { day: request.params.day }, RETRIES);
        return reply.code(202).send();
    });
}

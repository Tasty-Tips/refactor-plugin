import { useEffect, useState } from "react";

const ORDERS_URL = "https://orders.example.invalid/orders?limit=5000";

/**
 * All orders of the shop, some thousands, loaded each time the app comes to the foreground.
 *
 * @returns {{ orders: { id: number, customer: string, status: string }[], error: Error | null }}
 */
export function useOrders(active) {
    const [result, setResult] = useState({ orders: [], error: null });
    useEffect(() => {
        if (!active) return undefined;
        const controller = new AbortController();
        fetch(ORDERS_URL, { signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error(`orders refused: ${response.status}`);
                return response.json();
            })
            .then((orders) => setResult({ orders, error: null }))
            .catch((error) => {
                if (!controller.signal.aborted) setResult((last) => ({ ...last, error }));
            });
        return () => controller.abort();
    }, [active]);
    return result;
}

import { useEffect, useState } from "react";

/** The orders whose customer matches the filter. */
export function useVisibleOrders(orders, filter) {
    const [visible, setVisible] = useState([]);
    useEffect(() => {
        const wanted = filter.toLowerCase();
        setVisible(orders.filter(({ customer }) => customer.toLowerCase().includes(wanted)));
    }, [orders, filter]);
    return visible;
}

import { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";

import { useVisibleOrders } from "./useVisibleOrders";

/** The shop's orders, with a filter on the customer's name. */
export function OrderScreen({ orders, error }) {
    const [filter, setFilter] = useState("");
    const visible = useVisibleOrders(orders, filter);
    return (
        <View>
            <TextInput accessibilityLabel="Customer" value={filter} onChangeText={setFilter} />
            {error ? <Text accessibilityRole="alert">The orders could not be loaded.</Text> : null}
            <ScrollView>
                {visible.map((order) => (
                    <View key={order.id}>
                        <Text>{order.customer}</Text>
                        <Text>{order.status}</Text>
                    </View>
                ))}
            </ScrollView>
        </View>
    );
}

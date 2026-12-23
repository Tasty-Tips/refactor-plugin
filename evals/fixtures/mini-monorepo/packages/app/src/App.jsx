import { useState } from "react";
import { Button } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { OrderScreen } from "./OrderScreen";
import { SettingsScreen } from "./SettingsScreen";
import { useActive } from "./useActive";
import { useOrders } from "./useOrders";

/** The app: the orders, and the settings behind a button. */
export default function App() {
    const [showSettings, setShowSettings] = useState(false);
    const active = useActive();
    const { orders, error } = useOrders(active);
    return (
        <SafeAreaProvider>
            <SafeAreaView>
            <Button title={showSettings ? "Orders" : "Settings"} onPress={() => setShowSettings(!showSettings)} />
            {showSettings ? <SettingsScreen /> : <OrderScreen orders={orders} error={error} />}
            </SafeAreaView>
        </SafeAreaProvider>
    );
}

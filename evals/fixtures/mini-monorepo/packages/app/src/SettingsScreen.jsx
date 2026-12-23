import { Linking, ScrollView, StyleSheet, Text } from "react-native";

const ROWS = [
    { title: "Help", url: "https://example.invalid/help" },
    { title: "Terms", url: "https://example.invalid/terms" },
    { title: "Privacy", url: "https://example.invalid/privacy" },
];

/** Three fixed links; the page scrolls when the text size is large. */
export function SettingsScreen() {
    return (
        <ScrollView>
            {ROWS.map(({ title, url }) => (
                <Text key={title} accessibilityRole="link" style={styles.row} onPress={() => Linking.openURL(url)}>
                    {title}
                </Text>
            ))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({ row: { minHeight: 48, padding: 14 } });

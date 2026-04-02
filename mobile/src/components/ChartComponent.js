import React from "react";
import { Dimensions, StyleSheet, Text, View } from "react-native";
import { PieChart } from "react-native-chart-kit";

import { useAppTheme } from "../context/ThemeContext";

const chartWidth = Dimensions.get("window").width - 56;

const chartConfig = {
  color: () => "#E3ECF6",
  labelColor: () => "#8EA3BD",
  propsForLabels: {
    fontSize: 11,
  },
};

export default function ChartComponent({ data }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

  if (!data || data.length === 0) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyText}>No chart data yet. Add expenses to see category breakdown.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Spend Distribution</Text>
      <PieChart
        data={data}
        width={chartWidth}
        height={220}
        chartConfig={chartConfig}
        accessor="population"
        backgroundColor="transparent"
        center={[10, 0]}
        absolute
        hasLegend
        paddingLeft="8"
      />
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  container: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderColor: colors.border,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  emptyState: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderColor: colors.border,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
  },
  emptyText: {
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    fontSize: 14,
  },
  title: {
    color: colors.textPrimary,
    fontWeight: "700",
    marginBottom: 10,
    backgroundColor: colors.cardSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
});

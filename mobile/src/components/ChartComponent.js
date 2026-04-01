import React from "react";
import { Dimensions, StyleSheet, Text, View } from "react-native";
import { PieChart } from "react-native-chart-kit";

import {
  BORDER_COLOR,
  CARD_BACKGROUND,
  CARD_BACKGROUND_SOFT,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "../utils/constants";

const chartWidth = Dimensions.get("window").width - 56;

const chartConfig = {
  color: () => "#E3ECF6",
  labelColor: () => "#8EA3BD",
  propsForLabels: {
    fontSize: 11,
  },
};

export default function ChartComponent({ data }) {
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

const styles = StyleSheet.create({
  container: {
    backgroundColor: CARD_BACKGROUND,
    borderRadius: 16,
    borderColor: BORDER_COLOR,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  emptyState: {
    backgroundColor: CARD_BACKGROUND,
    borderRadius: 16,
    borderColor: BORDER_COLOR,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
  },
  emptyText: {
    color: TEXT_SECONDARY,
    textAlign: "center",
    lineHeight: 20,
    fontSize: 14,
  },
  title: {
    color: TEXT_PRIMARY,
    fontWeight: "700",
    marginBottom: 10,
    backgroundColor: CARD_BACKGROUND_SOFT,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
});

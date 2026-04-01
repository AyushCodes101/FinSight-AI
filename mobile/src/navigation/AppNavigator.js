import React from "react";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import AddExpenseScreen from "../screens/AddExpenseScreen";
import DashboardScreen from "../screens/DashboardScreen";
import InsightsScreen from "../screens/InsightsScreen";
import ProfileScreen from "../screens/ProfileScreen";
import ReceiptScannerScreen from "../screens/ReceiptScannerScreen";
import {
  ACCENT,
  BORDER_COLOR,
  CARD_BACKGROUND,
  SCREEN_BACKGROUND,
  SCREEN_BACKGROUND_ALT,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "../utils/constants";

const Tab = createBottomTabNavigator();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: ACCENT,
    card: SCREEN_BACKGROUND_ALT,
    text: TEXT_PRIMARY,
    background: SCREEN_BACKGROUND,
    border: BORDER_COLOR,
  },
};

export default function AppNavigator() {
  const getTabIcon = (routeName, focused, size) => {
    const color = focused ? ACCENT : TEXT_SECONDARY;
    switch (routeName) {
      case "Dashboard":
        return <Ionicons name={focused ? "grid" : "grid-outline"} size={size} color={color} />;
      case "AddExpense":
        return <Ionicons name={focused ? "add-circle" : "add-circle-outline"} size={size} color={color} />;
      case "ReceiptOCR":
        return <Ionicons name={focused ? "receipt" : "receipt-outline"} size={size} color={color} />;
      case "Insights":
        return <Ionicons name={focused ? "sparkles" : "sparkles-outline"} size={size} color={color} />;
      case "Profile":
        return <Ionicons name={focused ? "person" : "person-outline"} size={size} color={color} />;
      default:
        return <Ionicons name="ellipse-outline" size={size} color={color} />;
    }
  };

  return (
    <NavigationContainer theme={navigationTheme}>
      <Tab.Navigator
        initialRouteName="Dashboard"
        screenOptions={({ route }) => ({
          headerStyle: { backgroundColor: SCREEN_BACKGROUND_ALT },
          headerShadowVisible: true,
          headerTitleStyle: { fontWeight: "700", color: TEXT_PRIMARY },
          headerTintColor: TEXT_PRIMARY,
          tabBarStyle: {
            backgroundColor: CARD_BACKGROUND,
            borderTopColor: BORDER_COLOR,
            borderTopWidth: 1,
            height: 66,
            paddingTop: 7,
            paddingBottom: 7,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: "700",
          },
          tabBarActiveTintColor: ACCENT,
          tabBarInactiveTintColor: TEXT_SECONDARY,
          sceneStyle: { backgroundColor: SCREEN_BACKGROUND },
          tabBarIcon: ({ focused, size }) => getTabIcon(route.name, focused, size),
        })}
      >
        <Tab.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{ title: "Dashboard" }}
        />
        <Tab.Screen
          name="AddExpense"
          component={AddExpenseScreen}
          options={{ title: "Add Expense", tabBarLabel: "Add" }}
        />
        <Tab.Screen
          name="ReceiptOCR"
          component={ReceiptScannerScreen}
          options={{ title: "Receipt Reader", tabBarLabel: "Receipt" }}
        />
        <Tab.Screen
          name="Insights"
          component={InsightsScreen}
          options={{ title: "AI Insights", tabBarLabel: "Insights" }}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileScreen}
          options={{ title: "Profile" }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

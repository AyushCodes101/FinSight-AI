import React from "react";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import AddExpenseScreen from "../screens/AddExpenseScreen";
import DashboardScreen from "../screens/DashboardScreen";
import InsightsScreen from "../screens/InsightsScreen";
import ProfileScreen from "../screens/ProfileScreen";
import { ACCENT, BORDER_COLOR, SCREEN_BACKGROUND, SCREEN_BACKGROUND_ALT, TEXT_PRIMARY } from "../utils/constants";

const Stack = createNativeStackNavigator();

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
  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        initialRouteName="Dashboard"
        screenOptions={{
          headerStyle: { backgroundColor: SCREEN_BACKGROUND_ALT },
          headerShadowVisible: true,
          animation: "slide_from_right",
          animationDuration: 220,
          headerTitleStyle: { fontWeight: "700", color: TEXT_PRIMARY },
          headerTintColor: TEXT_PRIMARY,
          contentStyle: { backgroundColor: SCREEN_BACKGROUND },
        }}
      >
        <Stack.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{ title: "Dashboard", animation: "fade_from_bottom" }}
        />
        <Stack.Screen
          name="AddExpense"
          component={AddExpenseScreen}
          options={{ title: "Add Expense", animation: "slide_from_bottom" }}
        />
        <Stack.Screen
          name="Insights"
          component={InsightsScreen}
          options={{ title: "AI Insights", animation: "fade_from_bottom" }}
        />
        <Stack.Screen
          name="Profile"
          component={ProfileScreen}
          options={{ animation: "slide_from_left" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

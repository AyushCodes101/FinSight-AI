import React from "react";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import AddExpenseScreen from "../screens/AddExpenseScreen";
import DashboardScreen from "../screens/DashboardScreen";
import InsightsScreen from "../screens/InsightsScreen";
import PlannerScreen from "../screens/PlannerScreen";
import ProfileScreen from "../screens/ProfileScreen";
import SettingsScreen from "../screens/SettingsScreen";
import ReceiptScannerScreen from "../screens/ReceiptScannerScreen";
import { useAppTheme } from "../context/ThemeContext";

const Tab = createBottomTabNavigator();

const ProfileStack = createNativeStackNavigator();

function ProfileStackScreen() {
  const { colors } = useAppTheme();
  return (
    <ProfileStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.backgroundAlt },
        headerShadowVisible: true,
        headerTitleStyle: { fontWeight: "700", color: colors.textPrimary },
        headerTintColor: colors.textPrimary,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <ProfileStack.Screen name="ProfileMain" component={ProfileScreen} options={{ title: "Profile" }} />
      <ProfileStack.Screen name="Settings" component={SettingsScreen} options={{ title: "Settings" }} />
    </ProfileStack.Navigator>
  );
}

export default function AppNavigator() {
  const { colors } = useAppTheme();

  const navigationTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      primary: colors.accent,
      card: colors.backgroundAlt,
      text: colors.textPrimary,
      background: colors.background,
      border: colors.border,
    },
  };

  const getTabIcon = (routeName, focused, size) => {
    const color = focused ? colors.accent : colors.textSecondary;
    switch (routeName) {
      case "Dashboard":
        return <Ionicons name={focused ? "grid" : "grid-outline"} size={size} color={color} />;
      case "AddExpense":
        return <Ionicons name={focused ? "add-circle" : "add-circle-outline"} size={size} color={color} />;
      case "ReceiptOCR":
        return <Ionicons name={focused ? "receipt" : "receipt-outline"} size={size} color={color} />;
      case "Planner":
        return <Ionicons name={focused ? "options" : "options-outline"} size={size} color={color} />;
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
          headerStyle: { backgroundColor: colors.backgroundAlt },
          headerShadowVisible: true,
          headerTitleStyle: { fontWeight: "700", color: colors.textPrimary },
          headerTintColor: colors.textPrimary,
          tabBarStyle: {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            height: 70,
            paddingTop: 7,
            paddingBottom: 9,
            marginHorizontal: 10,
            marginBottom: 8,
            borderRadius: 16,
            position: "absolute",
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: "700",
          },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textSecondary,
          sceneStyle: { backgroundColor: colors.background },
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
          name="Planner"
          component={PlannerScreen}
          options={{ title: "Planner Studio", tabBarLabel: "Planner" }}
        />
        <Tab.Screen
          name="ReceiptOCR"
          component={ReceiptScannerScreen}
          options={{
            title: "Receipt Reader",
            tabBarItemStyle: { display: "none" },
          }}
        />
        <Tab.Screen
          name="Insights"
          component={InsightsScreen}
          options={{ title: "AI Insights", tabBarLabel: "Insights" }}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileStackScreen}
          options={{ title: "Profile", headerShown: false }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

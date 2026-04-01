import React from "react";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import LoginScreen from "../screens/LoginScreen";
import SignupScreen from "../screens/SignupScreen";
import {
  ACCENT,
  BORDER_COLOR,
  SCREEN_BACKGROUND,
  SCREEN_BACKGROUND_ALT,
  TEXT_PRIMARY,
} from "../utils/constants";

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

export default function AuthNavigator() {
  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        initialRouteName="Login"
        screenOptions={{
          headerShown: false,
          animation: "fade_from_bottom",
          contentStyle: { backgroundColor: SCREEN_BACKGROUND },
        }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Signup" component={SignupScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

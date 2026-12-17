import React from "react";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useApp } from "../context/AppContext";
import { colors as c } from "../constants/theme";
import AuthNavigator from "./AuthNavigator";
import MainTabNavigator from "./MainTabNavigator";
import {
  DeviceDetailsScreen,
  DeviceImagesScreen,
  ReviewScreen,
} from "../screens/device/DeviceScreens";
import {
  AssessmentScreen,
  RepairabilityScreen,
} from "../screens/assessment/AssessmentScreens";
import PickupScreen from "../screens/collection/PickupScreen";
import { TrackingScreen } from "../screens/tracking/TrackingScreens";
import ChatbotScreen from "../screens/chatbot/ChatbotScreen";
import NotificationsScreen from "../screens/notifications/NotificationsScreen";
const Stack = createNativeStackNavigator();
const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: c.primary,
    background: c.background,
    card: c.surface,
    text: c.text,
    border: c.border,
  },
};
export default function AppNavigator() {
  const { user } = useApp();
  return (
    <NavigationContainer theme={theme}>
      {user ? (
        <Stack.Navigator
          key="authenticated"
          screenOptions={{ headerShown: false, animation: "slide_from_right" }}
        >
          <Stack.Screen name="Main" component={MainTabNavigator} />
          <Stack.Screen name="DeviceDetails" component={DeviceDetailsScreen} />
          <Stack.Screen name="DeviceImages" component={DeviceImagesScreen} />
          <Stack.Screen name="Review" component={ReviewScreen} />
          <Stack.Screen name="Assessment" component={AssessmentScreen} />
          <Stack.Screen name="Repairability" component={RepairabilityScreen} />
          <Stack.Screen name="Pickup" component={PickupScreen} />
          <Stack.Screen name="Tracking" component={TrackingScreen} />
          <Stack.Screen name="Chatbot" component={ChatbotScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
        </Stack.Navigator>
      ) : (
        <AuthNavigator />
      )}
    </NavigationContainer>
  );
}

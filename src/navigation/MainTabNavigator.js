import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Icon } from "../components/UI";
import { colors as c } from "../constants/theme";
import HomeScreen from "../screens/home/HomeScreen";
import { CategoryScreen } from "../screens/device/DeviceScreens";
import { HistoryScreen } from "../screens/tracking/TrackingScreens";
import ImpactScreen from "../screens/impact/ImpactScreen";
import ProfileScreen from "../screens/profile/ProfileScreen";
const Tab = createBottomTabNavigator();
const icons = {
  Home: ["home", "home-outline"],
  Submit: ["add-circle", "add-circle-outline"],
  Activity: ["layers", "layers-outline"],
  Impact: ["leaf", "leaf-outline"],
  Profile: ["person", "person-outline"],
};
export default function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: "#829087",
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "600", paddingBottom: 2 },
        tabBarIcon: ({ focused, color }) => (
          <Icon
            name={icons[route.name][focused ? 0 : 1]}
            color={color}
            size={23}
          />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Submit" component={CategoryScreen} />
      <Tab.Screen name="Activity" component={HistoryScreen} />
      <Tab.Screen name="Impact" component={ImpactScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

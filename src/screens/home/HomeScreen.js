import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import {
  Screen,
  Body,
  Caption,
  Title,
  Icon,
  IconButton,
  Button,
  Card,
  Section,
  EmptyState,
  s,
} from "../../components/UI";
import { colors as c } from "../../constants/theme";
import { useApp } from "../../context/AppContext";
import SubmissionCard from "../../components/SubmissionCard";
export default function HomeScreen({ navigation }) {
  const { user, submissions, notifications } = useApp();
  return (
    <Screen>
      <View style={s.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          onPress={() => navigation.navigate("Profile")}
          style={s.avatar}
        >
          <Text style={{ fontWeight: "700", color: c.primary }}>
            {user.name
              .split(" ")
              .map((x) => x[0])
              .slice(0, 2)
              .join("")}
          </Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Caption>Good to see you,</Caption>
          <Text style={s.heading}>
            {user.name.split(" ")[0]}{" "}
            <Text style={{ color: c.emerald }}>✦</Text>
          </Text>
        </View>
        <IconButton
          name="notifications-outline"
          label="Notifications"
          dot={notifications.some((n) => !n.read)}
          onPress={() => navigation.navigate("Notifications")}
        />
      </View>
      <View style={s.hero}>
        <View style={s.row}>
          <Caption style={{ color: "#C4E4CE", letterSpacing: 1.7 }}>
            A BETTER NEXT CHAPTER
          </Caption>
          <Icon name="leaf-outline" color="#B3D8BF" />
        </View>
        <Title style={[s.white, { fontSize: 32, lineHeight: 39 }]}>
          Unused tech.{"\n"}Untapped value.
        </Title>
        <Body style={{ color: "#D0E7D7" }}>
          Your old device can do more. Discover its value and keep it in the
          loop.
        </Body>
        <View style={styles.deviceScene}>
          <View style={styles.phone}>
            <View
              style={{
                width: 17,
                height: 4,
                borderRadius: 4,
                backgroundColor: "#A7BBA9",
                alignSelf: "center",
              }}
            />
            <Icon name="leaf-outline" size={42} color={c.primary} />
            <View
              style={{
                height: 3,
                width: 25,
                backgroundColor: "#A7BBA9",
                alignSelf: "center",
              }}
            />
          </View>
          <View style={{ gap: 8, flex: 1 }}>
            <Caption style={{ color: "#C4E4CE" }}>
              RECOVER. REPAIR. RECYCLE.
            </Caption>
            <Text style={{ color: "white", fontWeight: "600", fontSize: 17 }}>
              Small device.{"\n"}Big possibilities.
            </Text>
          </View>
        </View>
        <Button
          title="Get my device valued"
          icon="arrow-forward"
          variant="secondary"
          style={{ backgroundColor: c.mint, borderWidth: 0 }}
          onPress={() => navigation.navigate("Submit")}
        />
        <Caption style={{ color: "#BDE4C8" }}>
          Free to explore · Sample AI assessment
        </Caption>
      </View>
      <Section
        title="Your circular journey"
        action="View impact"
        onPress={() => navigation.navigate("Impact")}
      />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Card style={{ flex: 1 }}>
          <Icon name="phone-portrait-outline" />
          <Text style={styles.stat}>
            {submissions.length.toString().padStart(2, "0")}
          </Text>
          <Caption>Devices submitted</Caption>
        </Card>
        <Card style={{ flex: 1, backgroundColor: "#EEF5EA" }}>
          <Icon name="leaf-outline" />
          <Text style={styles.stat}>
            24.8 <Text style={{ fontSize: 13 }}>kg</Text>
          </Text>
          <Caption>CO₂ saved · demo</Caption>
        </Card>
      </View>
      <Section title="Make your next move" />
      <View style={{ flexDirection: "row", gap: 12 }}>
        {[
          {
            label: "Ask Eco Assistant",
            desc: "A little guidance",
            icon: "chatbubble-ellipses-outline",
            route: "Chatbot",
          },
          {
            label: "Track a device",
            desc: "Follow its journey",
            icon: "navigate-outline",
            route: "Activity",
          },
        ].map((a) => (
          <Pressable
            accessibilityRole="button"
            key={a.route}
            onPress={() => navigation.navigate(a.route)}
            style={{ flex: 1 }}
          >
            <Card style={{ height: 150, justifyContent: "space-between" }}>
              <Icon name={a.icon} />
              <View>
                <Text style={[s.label, { fontSize: 13 }]}>{a.label}</Text>
                <Caption>{a.desc} ↗</Caption>
              </View>
            </Card>
          </Pressable>
        ))}
      </View>
      <Section
        title="Recent submissions"
        action="See all"
        onPress={() => navigation.navigate("Activity")}
      />
      {submissions.length ? (
        submissions
          .slice(0, 2)
          .map((item) => (
            <SubmissionCard
              key={item.id}
              item={item}
              onPress={() => navigation.navigate("Tracking", { id: item.id })}
            />
          ))
      ) : (
        <EmptyState
          title="Your journey starts here"
          description="Submit your first device and give it a new purpose."
          action="Submit a device"
          onPress={() => navigation.navigate("Submit")}
        />
      )}
      <Card style={{ backgroundColor: c.cream, borderColor: "#EAE2CF" }}>
        <Caption style={{ letterSpacing: 1.5, color: c.warning }}>
          THE MINDFUL MINUTE
        </Caption>
        <Text style={s.heading}>Before you let it go.</Text>
        <Body>
          Back up your memories, sign out of your accounts, and remove your SIM
          card before recycling.
        </Body>
        <Button
          title="How to prepare your device"
          variant="ghost"
          onPress={() =>
            navigation.navigate("Chatbot", {
              question: "How do I protect my data?",
            })
          }
        />
      </Card>
      <Caption style={{ textAlign: "center" }}>
        Made for a more circular Pakistan.
      </Caption>
    </Screen>
  );
}
const styles = StyleSheet.create({
  stat: {
    fontSize: 28,
    fontWeight: "700",
    color: c.primary,
    letterSpacing: -1,
  },
  deviceScene: {
    flexDirection: "row",
    alignItems: "center",
    gap: 25,
    paddingVertical: 4,
  },
  phone: {
    width: 75,
    height: 112,
    borderRadius: 16,
    borderWidth: 5,
    borderColor: "#8FAB95",
    backgroundColor: "#E4F0DB",
    padding: 5,
    alignItems: "center",
    justifyContent: "space-between",
    transform: [{ rotate: "-10deg" }],
  },
});

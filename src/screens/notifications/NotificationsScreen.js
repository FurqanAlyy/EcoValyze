import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import {
  Screen,
  Header,
  Caption,
  Card,
  Button,
  Chip,
  Icon,
  EmptyState,
  s,
} from "../../components/UI";
import { colors as c } from "../../constants/theme";
import { useApp } from "../../context/AppContext";
export default function NotificationsScreen({ navigation }) {
  const { notifications, setNotifications } = useApp();
  const [filter, setFilter] = useState("All");
  const items = notifications.filter((n) => filter === "All" || !n.read);
  function mark(id) {
    setNotifications((previous) =>
      previous.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  }
  return (
    <Screen>
      <Header title="Your updates" navigation={navigation} />
      <View style={s.row}>
        <View style={s.wrap}>
          {["All", "Unread"].map((f) => (
            <Chip
              key={f}
              title={f}
              selected={f === filter}
              onPress={() => setFilter(f)}
            />
          ))}
        </View>
      </View>
      <Button
        title="Mark all as read"
        variant="ghost"
        disabled={!notifications.some((n) => !n.read)}
        onPress={() =>
          setNotifications((previous) =>
            previous.map((n) => ({ ...n, read: true })),
          )
        }
      />
      {items.length ? (
        items.map((n) => (
          <Card
            key={n.id}
            style={{ backgroundColor: n.read ? c.surface : "#F0F7EF" }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${n.read ? "Read" : "Unread"}: ${n.title}`}
              onPress={() => {
                mark(n.id);
                navigation.navigate("Tracking", { id: n.submissionId });
              }}
            >
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={s.iconTile}>
                  <Icon name={n.icon} />
                </View>
                <View style={{ flex: 1, gap: 7 }}>
                  <Text style={s.label}>{n.title}</Text>
                  <Caption>{n.body}</Caption>
                  <Caption>{n.date} · Demo update</Caption>
                </View>
                {!n.read && (
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: c.emerald,
                      marginTop: 5,
                    }}
                  />
                )}
              </View>
            </Pressable>
            <Button
              title={n.read ? "Mark unread" : "Mark as read"}
              variant="ghost"
              style={{
                alignSelf: "flex-end",
                minHeight: 44,
                paddingVertical: 5,
              }}
              onPress={() =>
                setNotifications((previous) =>
                  previous.map((item) =>
                    item.id === n.id ? { ...item, read: !item.read } : item,
                  ),
                )
              }
            />
          </Card>
        ))
      ) : (
        <EmptyState
          icon="notifications-off-outline"
          title="You're all caught up"
          description={
            filter === "Unread"
              ? "No unread updates. Your next chapter is on its way."
              : "Assessment, collection and sample payment updates will appear here."
          }
        />
      )}
    </Screen>
  );
}

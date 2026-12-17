import React, { useState } from "react";
import { View, Text, ScrollView } from "react-native";
import {
  Screen,
  Header,
  Title,
  Body,
  Caption,
  Card,
  Button,
  Badge,
  Chip,
  Timeline,
  DeviceArt,
  EmptyState,
  DemoNote,
  s,
} from "../../components/UI";
import { useApp } from "../../context/AppContext";
import SubmissionCard from "../../components/SubmissionCard";
import { pkr, dateLabel } from "../../utils/validation";
export function HistoryScreen({ navigation }) {
  const { submissions } = useApp();
  const [filter, setFilter] = useState("All");
  const items = submissions.filter(
    (item) => filter === "All" || item.status === filter,
  );
  return (
    <Screen>
      <Header title="Your activity" subtitle="Every device has a journey." />
      <Title>Good things{"\n"}in motion.</Title>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {["All", "Assessed", "Scheduled", "Completed", "Declined"].map((f) => (
          <Chip
            key={f}
            title={f}
            selected={filter === f}
            onPress={() => setFilter(f)}
          />
        ))}
      </ScrollView>
      <Caption>
        {items.length} {items.length === 1 ? "submission" : "submissions"} ·
        Local session data
      </Caption>
      {items.length ? (
        items.map((item) => (
          <SubmissionCard
            key={item.id}
            item={item}
            onPress={() => navigation.navigate("Tracking", { id: item.id })}
          />
        ))
      ) : (
        <EmptyState
          title={filter === "All" ? "A fresh start" : "Nothing here yet"}
          description={
            filter === "All"
              ? "Your submitted devices will appear here."
              : "No devices match this status."
          }
          action={filter === "All" ? "Submit a device" : "Show all submissions"}
          onPress={() =>
            filter === "All" ? navigation.navigate("Submit") : setFilter("All")
          }
        />
      )}
    </Screen>
  );
}
export function TrackingScreen({ navigation, route }) {
  const { submissions } = useApp();
  const item = submissions.find((s) => s.id === route.params?.id);
  if (!item)
    return (
      <Screen>
        <Header title="Tracking" navigation={navigation} />
        <EmptyState
          title="Submission unavailable"
          description="This submission may belong to another local session."
          action="View activity"
          onPress={() => navigation.navigate("Main", { screen: "Activity" })}
        />
      </Screen>
    );
  return (
    <Screen>
      <Header title="Your device’s journey" navigation={navigation} />
      <Card>
        <View style={s.row}>
          <DeviceArt
            category={item.category}
            uri={item.images[0]?.uri}
            size={70}
          />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={s.heading}>
              {item.brand} {item.model}
            </Text>
            <Caption>
              {item.category} · {item.storage}
            </Caption>
            <Badge tone={item.status === "Declined" ? "neutral" : "green"}>
              {item.status}
            </Badge>
          </View>
        </View>
        <Caption selectable>Submission {item.id}</Caption>
        <Caption>Submitted {dateLabel(item.date)}</Caption>
      </Card>
      <DemoNote text="Demo tracking · Events are local examples. No courier or payment service is connected." />
      {item.status === "Declined" ? (
        <Card>
          <Text style={s.heading}>Offer declined</Text>
          <Body>
            No collection will be arranged. You can revisit your options
            whenever you're ready.
          </Body>
        </Card>
      ) : (
        <Card>
          <Text style={s.heading}>From your hands to a new life</Text>
          <Timeline stage={item.stage} />
        </Card>
      )}
      {item.pickup && (
        <Card>
          <Text style={s.heading}>Collection details</Text>
          <Body>{item.pickup.address}</Body>
          <Text style={s.label}>{dateLabel(item.pickup.date)}</Text>
          <Caption>{item.pickup.time} · Preferred local time</Caption>
          {item.pickup.preference && <Badge>{item.pickup.preference}</Badge>}
        </Card>
      )}
      <Card>
        <Text style={s.heading}>Payment overview</Text>
        <View style={s.row}>
          <Body>Estimated value</Body>
          <Text style={s.label}>{pkr(item.value)}</Text>
        </View>
        <View style={s.row}>
          <Body>Payout status</Body>
          <Badge tone="neutral">{item.payment}</Badge>
        </View>
        <Caption>
          Physical verification:{" "}
          {item.stage >= 3 ? "Completed (demo)" : "Pending"}
        </Caption>
        {item.transaction && (
          <Caption selectable>
            Transaction reference: {item.transaction}
          </Caption>
        )}
        <Caption>No real funds are transferred in this prototype.</Caption>
      </Card>
      <Button
        title="View demo assessment"
        variant="secondary"
        onPress={() => navigation.navigate("Assessment", { id: item.id })}
      />
      {item.stage < 2 && (
        <Button
          title={
            item.pickup ? "Change demo collection" : "Review offer & collection"
          }
          onPress={() => navigation.navigate("Pickup", { id: item.id })}
        />
      )}
      <Button
        title="Ask Eco Assistant"
        variant="ghost"
        onPress={() => navigation.navigate("Chatbot")}
      />
    </Screen>
  );
}

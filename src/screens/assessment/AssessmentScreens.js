import React, { useState } from "react";
import { View, Text } from "react-native";
import {
  Screen,
  Header,
  Title,
  Body,
  Caption,
  Card,
  Badge,
  Button,
  Icon,
  DeviceArt,
  DemoNote,
  Chip,
  EmptyState,
  s,
} from "../../components/UI";
import { colors as c } from "../../constants/theme";
import { useApp } from "../../context/AppContext";
import { assessmentFor } from "../../services/mockSubmissionService";
import { pkr } from "../../utils/validation";
export function AssessmentScreen({ navigation, route }) {
  const { submissions } = useApp();
  const item = submissions.find((s) => s.id === route.params?.id);
  if (!item)
    return (
      <Screen>
        <Header title="Assessment" navigation={navigation} />
        <EmptyState
          title="Submission unavailable"
          description="Return to Activity to choose a device."
          action="View activity"
          onPress={() => navigation.navigate("Main", { screen: "Activity" })}
        />
      </Screen>
    );
  const result = assessmentFor(item);
  return (
    <Screen>
      <Header title="Your device, reimagined" navigation={navigation} />
      {route.params?.submitted && <Badge>✓ Submission created locally</Badge>}
      <DemoNote text="Sample assessment · No photo analysis was performed. Identification echoes your details; scores and damage are illustrative." />
      <Card>
        <View style={s.row}>
          <DeviceArt
            category={item.category}
            uri={item.images[0]?.uri}
            size={74}
          />
          <View style={{ flex: 1, gap: 8 }}>
            <Badge>DEMO IDENTIFICATION</Badge>
            <Text style={s.heading}>
              {item.brand} {item.model}
            </Text>
            <Caption>
              {item.storage} · {item.category}
            </Caption>
          </View>
        </View>
        <View style={s.divider} />
        <View style={s.row}>
          <Body>Identification confidence</Body>
          <Text style={s.label}>{result.confidence}%</Text>
        </View>
        <View
          accessibilityLabel={`Demo confidence ${result.confidence} percent`}
          style={{ height: 6, backgroundColor: c.pale, borderRadius: 4 }}
        >
          <View
            style={{
              height: 6,
              width: `${result.confidence}%`,
              backgroundColor: c.emerald,
              borderRadius: 4,
            }}
          />
        </View>
      </Card>
      <View style={s.hero}>
        <Caption style={{ color: "#C4E4CE", letterSpacing: 1.3 }}>
          ESTIMATED RECOVERY VALUE · DEMO
        </Caption>
        <Title style={[s.white, { fontSize: 38 }]}>{pkr(result.value)}</Title>
        <Body style={{ color: "#CDE5D4" }}>
          There’s still value in what’s inside.
        </Body>
        <Caption style={{ color: "#C4E4CE" }}>
          Illustrative material-based estimate. A real offer would require
          physical verification.
        </Caption>
      </View>
      <Card>
        <Text style={s.heading}>Where the value comes from</Text>
        {result.breakdown.map((row) => (
          <View key={row.label} style={s.row}>
            <Body style={{ flex: 1, fontSize: 14 }}>{row.label}</Body>
            <Text style={s.label}>{pkr(row.value)}</Text>
          </View>
        ))}
        <View style={s.divider} />
        <View style={s.row}>
          <Text style={s.label}>Estimated total</Text>
          <Text style={s.label}>{pkr(result.value)}</Text>
        </View>
      </Card>
      <Card>
        <View style={s.row}>
          <Text style={s.heading}>Condition overview</Text>
          <Icon name="scan-outline" />
        </View>
        <Badge tone="amber">{result.condition}</Badge>
        {result.damage.map((damage) => (
          <View key={damage} style={{ flexDirection: "row", gap: 10 }}>
            <Icon
              name="ellipse"
              size={6}
              color={c.warning}
              style={{ marginTop: 8 }}
            />
            <Body style={{ flex: 1 }}>{damage}</Body>
          </View>
        ))}
        <Caption>
          Example findings only. These are not detected from your photos.
        </Caption>
      </Card>
      <Button
        title="Explore repairability"
        icon="arrow-forward"
        onPress={() => navigation.navigate("Repairability", { id: item.id })}
      />
      <Button
        title="View submission tracking"
        variant="ghost"
        onPress={() => navigation.navigate("Tracking", { id: item.id })}
      />
    </Screen>
  );
}
export function RepairabilityScreen({ navigation, route }) {
  const { submissions } = useApp();
  const item = submissions.find((s) => s.id === route.params?.id);
  const [choice, setChoice] = useState("Refurbish");
  if (!item)
    return (
      <Screen>
        <Header title="Repairability" navigation={navigation} />
        <EmptyState
          title="Device unavailable"
          description="Choose a submission from Activity."
        />
      </Screen>
    );
  return (
    <Screen>
      <Header title="A thoughtful next step" navigation={navigation} />
      <Title>More life.{"\n"}Less landfill.</Title>
      <DemoNote text="Demo recommendations · A technician must inspect the device before confirming repairability or repair costs." />
      <Card style={{ alignItems: "center", paddingVertical: 28 }}>
        <View
          accessibilityLabel="Sample repairability score 72 out of 100"
          style={{
            width: 144,
            height: 144,
            borderRadius: 72,
            borderWidth: 11,
            borderColor: c.mint,
            borderTopColor: c.emerald,
            borderRightColor: c.emerald,
            borderBottomColor: c.emerald,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 42, color: c.primary, fontWeight: "700" }}>
            72
          </Text>
          <Caption>OUT OF 100</Caption>
        </View>
        <Text style={s.heading}>Promising repair potential</Text>
        <Body style={{ textAlign: "center" }}>
          This example device could have another chapter before recycling.
        </Body>
      </Card>
      {[
        {
          title: "Repair",
          icon: "construct-outline",
          body: "A screen or battery replacement may extend its useful life. Request a technician’s inspection and cost estimate.",
        },
        {
          title: "Refurbish",
          icon: "refresh-outline",
          body: "A good candidate for component testing, careful restoration and reuse. Our suggested demo pathway.",
        },
        {
          title: "Recycle",
          icon: "leaf-outline",
          body: "If repair is not practical, recover useful materials through a qualified recycling partner.",
        },
      ].map((option) => (
        <Card
          key={option.title}
          style={{
            borderColor: choice === option.title ? c.primary : c.border,
          }}
        >
          <View style={s.row}>
            <Icon name={option.icon} />
            <Chip
              title={option.title}
              selected={choice === option.title}
              onPress={() => setChoice(option.title)}
            />
          </View>
          <Body>{option.body}</Body>
        </Card>
      ))}
      <Body>
        You decide. Your preference is saved with the demo pickup; you can also
        keep your device and seek a repair.
      </Body>
      <Button
        title={`Continue with ${choice.toLowerCase()}`}
        icon="arrow-forward"
        onPress={() =>
          navigation.navigate("Pickup", { id: item.id, preference: choice })
        }
      />
      <Button
        title="Decide later · view tracking"
        variant="ghost"
        onPress={() => navigation.navigate("Tracking", { id: item.id })}
      />
    </Screen>
  );
}

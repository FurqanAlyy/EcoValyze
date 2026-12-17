import React, { useState } from "react";
import { View, Text } from "react-native";
import {
  Screen,
  Header,
  Title,
  Body,
  Caption,
  Card,
  Icon,
  DemoNote,
  Chip,
  Button,
  s,
} from "../../components/UI";
import { colors as c } from "../../constants/theme";
import { mockImpact as impact } from "../../data/mockData";
export default function ImpactScreen({ navigation }) {
  const [period, setPeriod] = useState("6 months");
  const months =
    period === "3 months" ? impact.monthly.slice(3) : impact.monthly;
  return (
    <Screen>
      <Header
        title="Your positive footprint"
        subtitle="Small actions add up."
      />
      <DemoNote text="Estimated / demo data · These fixed sample statistics are not calculated from your devices or verified environmental measurements." />
      <View style={s.hero}>
        <Icon name="earth-outline" size={42} color="#C4E4CE" />
        <Caption style={{ color: "#C4E4CE", letterSpacing: 1.5 }}>
          A LIGHTER FOOTPRINT
        </Caption>
        <Title style={[s.white, { fontSize: 46 }]}>
          {impact.co2} <Text style={{ fontSize: 22 }}>kg</Text>
        </Title>
        <Text style={{ color: "white", fontWeight: "600", fontSize: 17 }}>
          Estimated CO₂ emissions avoided
        </Text>
        <Body style={{ color: "#CDE5D4" }}>
          A glimpse of what keeping electronics in circulation could make
          possible.
        </Body>
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Card style={{ flex: 1 }}>
          <Icon name="water-outline" />
          <Title style={{ fontSize: 29 }}>
            {impact.water} <Text style={{ fontSize: 15 }}>L</Text>
          </Title>
          <Text style={s.label}>Water conserved</Text>
          <Caption>Estimated · demo</Caption>
        </Card>
        <Card style={{ flex: 1 }}>
          <Icon name="shield-checkmark-outline" />
          <Title style={{ fontSize: 29 }}>
            {impact.hazardous} <Text style={{ fontSize: 15 }}>kg</Text>
          </Title>
          <Text style={s.label}>Hazardous material diverted</Text>
          <Caption>Estimated · demo</Caption>
        </Card>
      </View>
      <Card>
        <Text style={s.heading}>A little more, every month</Text>
        <Caption>Illustrative CO₂ savings · kg</Caption>
        <View style={s.wrap}>
          {["3 months", "6 months"].map((p) => (
            <Chip
              key={p}
              title={p}
              selected={period === p}
              onPress={() => setPeriod(p)}
            />
          ))}
        </View>
        <View
          style={{
            height: 170,
            flexDirection: "row",
            gap: 12,
            alignItems: "flex-end",
            paddingTop: 12,
          }}
        >
          {months.map((month, index) => (
            <View
              key={month.label}
              accessibilityLabel={`${month.label}: ${month.value} kilograms, demo`}
              style={{ flex: 1, alignItems: "center", gap: 8 }}
            >
              <Caption>{month.value}</Caption>
              <View
                style={{
                  width: "100%",
                  maxWidth: 42,
                  height: month.value * 12,
                  borderRadius: 8,
                  backgroundColor:
                    index === months.length - 1 ? c.primary : "#C8DECB",
                }}
              />
              <Caption>{month.label}</Caption>
            </View>
          ))}
        </View>
      </Card>
      <Card style={{ backgroundColor: c.cream }}>
        <Icon name="heart-outline" />
        <Text style={s.heading}>Part of something bigger.</Text>
        <Body>
          This example journey gives {impact.devices} devices a chance at
          another life. Repair, reuse and thoughtful recycling all have a place.
        </Body>
        <Caption>
          Illustrative contribution summary. Real impact calculations will
          require material weights and validated conversion factors.
        </Caption>
        <Button
          title="Give another device a new start"
          variant="secondary"
          onPress={() => navigation.navigate("Submit")}
        />
      </Card>
    </Screen>
  );
}

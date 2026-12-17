import React from "react";
import { Pressable, View, Text } from "react-native";
import { Card, DeviceArt, Caption, Badge, Icon, s } from "./UI";
import { pkr, dateLabel } from "../utils/validation";
export default function SubmissionCard({ item, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.brand} ${item.model}, ${item.status}, ${pkr(item.value)}`}
      onPress={onPress}
    >
      <Card>
        <View style={s.row}>
          <DeviceArt category={item.category} uri={item.images[0]?.uri} />
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={s.label}>
              {item.brand} {item.model}
            </Text>
            <Caption>
              {item.storage} · {dateLabel(item.date)}
            </Caption>
          </View>
          <Icon name="chevron-forward" size={18} />
        </View>
        <View style={s.divider} />
        <View style={s.row}>
          <Badge tone={item.status === "Declined" ? "neutral" : "green"}>
            {item.status}
          </Badge>
          <Text style={s.label}>{pkr(item.value)}</Text>
        </View>
        <Caption>Payment: {item.payment} · Sample valuation</Caption>
      </Card>
    </Pressable>
  );
}

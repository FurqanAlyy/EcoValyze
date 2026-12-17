import React, { useState } from "react";
import { View, Text } from "react-native";
import {
  Screen,
  Header,
  Title,
  Body,
  Caption,
  Card,
  Button,
  Field,
  Chip,
  DemoNote,
  Icon,
  Dialog,
  EmptyState,
  s,
} from "../../components/UI";
import { useApp } from "../../context/AppContext";
import { colors as c } from "../../constants/theme";
import { pkr, dateLabel, validatePickup } from "../../utils/validation";
export default function PickupScreen({ navigation, route }) {
  const { submissions, schedule, decline } = useApp();
  const item = submissions.find((s) => s.id === route.params?.id);
  const [accepted, setAccepted] = useState(false);
  const [address, setAddress] = useState(item?.pickup?.address || "");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [reject, setReject] = useState(false);
  const dates = Array.from({ length: 7 }, (_, index) => {
    const d = new Date();
    d.setDate(d.getDate() + index + 1);
    d.setHours(12, 0, 0, 0);
    return d.toISOString();
  });
  if (!item)
    return (
      <Screen>
        <Header title="Collection" navigation={navigation} />
        <EmptyState
          title="Device unavailable"
          description="Choose another submission from Activity."
        />
      </Screen>
    );
  if (item.stage >= 2)
    return (
      <Screen>
        <Header title="Collection" navigation={navigation} />
        <EmptyState
          icon="checkmark-circle-outline"
          title="This journey is already underway"
          description="Collected or completed devices cannot be scheduled again. View tracking for the current verification and payout status."
          action="View tracking"
          onPress={() => navigation.replace("Tracking", { id: item.id })}
        />
      </Screen>
    );
  if (done)
    return (
      <Screen>
        <Header title="Collection saved" />
        <View
          style={[
            s.iconTile,
            {
              width: 80,
              height: 80,
              borderRadius: 40,
              alignSelf: "center",
              marginTop: 24,
            },
          ]}
        >
          <Icon name="checkmark" size={40} />
        </View>
        <Title style={{ textAlign: "center" }}>
          One step closer to{"\n"}a better tomorrow.
        </Title>
        <Body style={{ textAlign: "center" }}>
          Your demo collection preference is saved. No real pickup has been
          booked.
        </Body>
        <Card>
          <Text style={s.heading}>
            {item.brand} {item.model}
          </Text>
          <Body>{address}</Body>
          <Text style={s.label}>
            {dateLabel(date)} · {time}
          </Text>
          <Caption>Pathway: {route.params?.preference || "Recycle"}</Caption>
        </Card>
        <Button
          title="Track my submission"
          onPress={() => navigation.replace("Tracking", { id: item.id })}
        />
        <Button
          title="Back to home"
          variant="ghost"
          onPress={() => {
            navigation.popToTop();
            navigation.navigate("Main", { screen: "Home" });
          }}
        />
      </Screen>
    );
  function confirm() {
    const e = validatePickup(address, date, time);
    setError(e);
    if (!e) {
      schedule(item.id, {
        address: address.trim(),
        date,
        time,
        preference: route.params?.preference || "Recycle",
      });
      setDone(true);
    }
  }
  return (
    <Screen>
      <Header title="Plan your collection" navigation={navigation} />
      <DemoNote text="Interactive demo · No courier booking, real payment or binding offer." />
      <View style={s.hero}>
        <Caption style={{ color: "#C4E4CE" }}>YOUR ESTIMATED OFFER</Caption>
        <Title style={[s.white, { fontSize: 36 }]}>{pkr(item.value)}</Title>
        <Body style={{ color: "#D0E7D7" }}>
          {item.brand} {item.model}
        </Body>
        <Caption style={{ color: "#C4E4CE" }}>
          Final value would depend on physical verification.
        </Caption>
      </View>
      {!accepted ? (
        <>
          <Title>A little space at home.{"\n"}A lot of possibility.</Title>
          <Body>
            Accept the sample offer to choose a collection window, or decline
            and keep exploring your options.
          </Body>
          <Button
            title="Accept demo offer"
            icon="checkmark"
            onPress={() => setAccepted(true)}
          />
          <Button
            title="Decline offer"
            variant="secondary"
            onPress={() => setReject(true)}
          />
        </>
      ) : (
        <>
          <Text style={s.heading}>Where should we collect?</Text>
          <Field
            label="Complete pickup address"
            placeholder="House / street, area, city"
            multiline
            value={address}
            onChangeText={setAddress}
            maxLength={300}
          />
          <Text style={s.heading}>Choose a day</Text>
          <View style={s.wrap}>
            {dates.map((d) => (
              <Chip
                key={d}
                title={new Date(d).toLocaleDateString("en-GB", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
                selected={date === d}
                onPress={() => setDate(d)}
              />
            ))}
          </View>
          <Text style={s.heading}>Preferred time</Text>
          <View style={s.wrap}>
            {["10 AM – 1 PM", "1 PM – 4 PM", "4 PM – 7 PM"].map((t) => (
              <Chip
                key={t}
                title={t}
                selected={time === t}
                onPress={() => setTime(t)}
              />
            ))}
          </View>
          <Caption>
            Collection windows use your local time. Availability is
            illustrative.
          </Caption>
          {error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          <Button
            title="Confirm demo collection"
            icon="calendar-outline"
            onPress={confirm}
          />
          <Button
            title="Reconsider offer"
            variant="ghost"
            onPress={() => setAccepted(false)}
          />
        </>
      )}
      <Dialog
        visible={reject}
        title="Decline this offer?"
        description="Your device will stay in Activity with a declined status. You can review the sample offer again later."
        confirm="Decline offer"
        onClose={() => setReject(false)}
        onConfirm={() => {
          decline(item.id);
          setReject(false);
          navigation.replace("Tracking", { id: item.id });
        }}
      />
    </Screen>
  );
}

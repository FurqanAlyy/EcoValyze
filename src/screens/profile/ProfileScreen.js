import React, { useState } from "react";
import { View, Text, Switch } from "react-native";
import {
  Screen,
  Header,
  Title,
  Body,
  Caption,
  Card,
  Button,
  Field,
  Icon,
  Dialog,
  DemoNote,
  s,
} from "../../components/UI";
import { colors as c } from "../../constants/theme";
import { useApp } from "../../context/AppContext";
import { validEmail, validPhone } from "../../utils/validation";
export default function ProfileScreen({ navigation }) {
  const { user, updateProfile, logout } = useApp();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState(user);
  const [errors, setErrors] = useState({});
  const [confirm, setConfirm] = useState(false);
  const [tips, setTips] = useState(true);
  const [saved, setSaved] = useState(false);
  function save() {
    const e = {};
    if (values.name.trim().length < 2) e.name = "Enter your full name.";
    if (!validEmail(values.email)) e.email = "Enter a valid email address.";
    if (!validPhone(values.phone))
      e.phone = "Enter a valid Pakistani mobile number.";
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      updateProfile({
        ...values,
        name: values.name.trim(),
        phone: values.phone.trim(),
        city: values.city.trim(),
      });
      setEditing(false);
      setSaved(true);
    } catch (error) {
      setErrors({ email: error.message });
    }
  }
  return (
    <Screen>
      <Header title="Your space" subtitle="A more mindful everyday." />
      <View style={{ alignItems: "center", gap: 12, paddingVertical: 12 }}>
        <View style={[s.avatar, { width: 88, height: 88, borderRadius: 44 }]}>
          <Text style={{ fontSize: 30, fontWeight: "700", color: c.primary }}>
            {user.name
              .split(" ")
              .map((x) => x[0])
              .slice(0, 2)
              .join("")}
          </Text>
        </View>
        <Title style={{ fontSize: 26 }}>{user.name}</Title>
        <Caption>
          {user.city || "Pakistan"} · Circular living starts with you
        </Caption>
      </View>
      {saved && !editing && (
        <DemoNote text="Profile updated for this local session." />
      )}
      {editing ? (
        <Card>
          <Text style={s.heading}>Edit profile</Text>
          {[
            { key: "name", label: "Full name" },
            {
              key: "email",
              label: "Email address",
              keyboardType: "email-address",
              autoCapitalize: "none",
            },
            { key: "phone", label: "Phone number", keyboardType: "phone-pad" },
            { key: "city", label: "City (optional)" },
          ].map(({ key, ...props }) => (
            <Field
              key={key}
              {...props}
              value={values[key]}
              onChangeText={(v) => setValues({ ...values, [key]: v })}
              error={errors[key]}
              maxLength={100}
            />
          ))}
          <Button title="Save changes" onPress={save} />
          <Button
            title="Cancel"
            variant="ghost"
            onPress={() => {
              setEditing(false);
              setErrors({});
            }}
          />
        </Card>
      ) : (
        <Card>
          <Text style={s.heading}>Personal details</Text>
          {[
            { icon: "person-outline", label: "Full name", value: user.name },
            { icon: "mail-outline", label: "Email", value: user.email },
            { icon: "call-outline", label: "Phone", value: user.phone },
          ].map((row) => (
            <View
              key={row.label}
              style={{
                flexDirection: "row",
                gap: 14,
                alignItems: "center",
                paddingVertical: 6,
              }}
            >
              <Icon name={row.icon} color={c.muted} />
              <View style={{ flex: 1, gap: 3 }}>
                <Caption>{row.label}</Caption>
                <Text style={s.label}>{row.value}</Text>
              </View>
            </View>
          ))}
          <Button
            title="Edit profile"
            icon="create-outline"
            variant="secondary"
            onPress={() => {
              setValues(user);
              setEditing(true);
              setSaved(false);
            }}
          />
        </Card>
      )}
      <Card>
        <Text style={s.heading}>Account preferences</Text>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Recycling tips</Text>
            <Caption>Show a tip below · local preference</Caption>
          </View>
          <Switch
            accessibilityLabel="Show recycling tips"
            value={tips}
            onValueChange={setTips}
            trackColor={{ false: c.border, true: "#A7DAB5" }}
            thumbColor={tips ? c.primary : "#FFFFFF"}
          />
        </View>
        {tips && (
          <Body>
            Keep chargers and accessories together so a future recycler can
            assess them alongside your device.
          </Body>
        )}
        <Button
          title="Notifications"
          variant="ghost"
          icon="notifications-outline"
          onPress={() => navigation.navigate("Notifications")}
        />
      </Card>
      <DemoNote text="Frontend demo · Profile, accounts and submissions stay in session memory and reset when the app restarts." />
      <Button
        title="Sign out"
        variant="secondary"
        icon="log-out-outline"
        onPress={() => setConfirm(true)}
      />
      <Caption style={{ textAlign: "center" }}>
        EcoValyze 1.0 · Built for a circular tomorrow
      </Caption>
      <Dialog
        visible={confirm}
        title="Sign out?"
        description="Your local submissions remain available if you sign back in during this app session."
        confirm="Sign out"
        onClose={() => setConfirm(false)}
        onConfirm={logout}
      />
    </Screen>
  );
}

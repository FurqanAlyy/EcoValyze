import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors as c, typography as t } from "../constants/theme";
export const Icon = ({ name, size = 22, color = c.primary, ...props }) => (
  <Ionicons name={name} size={size} color={color} {...props} />
);
export function Screen({ children, style, scroll = true }) {
  return (
    <SafeAreaView style={s.safe} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={s.safe}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={[s.page, style]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[s.page, { flex: 1 }, style]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export const Title = ({ children, style }) => (
  <Text accessibilityRole="header" style={[s.title, style]}>
    {children}
  </Text>
);
export const Body = ({ children, style }) => (
  <Text style={[s.body, style]}>{children}</Text>
);
export const Caption = ({ children, style }) => (
  <Text style={[s.caption, style]}>{children}</Text>
);
export function Header({ title, subtitle, navigation, right }) {
  return (
    <View style={s.header}>
      {navigation && (
        <IconButton
          name="arrow-back"
          label="Go back"
          onPress={() => navigation.goBack()}
        />
      )}
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={s.heading}>
          {title}
        </Text>
        {subtitle && <Caption>{subtitle}</Caption>}
      </View>
      {right}
    </View>
  );
}
export function IconButton({ name, label, onPress, dot = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [s.iconButton, pressed && { opacity: 0.6 }]}
    >
      <Icon name={name} />
      {dot && <View style={s.dot} />}
    </Pressable>
  );
}
export function Button({
  title,
  onPress,
  variant = "primary",
  icon,
  disabled = false,
  loading = false,
  style,
}) {
  const secondary = variant !== "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        variant === "ghost" && {
          backgroundColor: "transparent",
          borderWidth: 0,
        },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.8, transform: [{ scale: 0.99 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={secondary ? c.primary : "white"} />
      ) : (
        <>
          {icon && (
            <Icon
              name={icon}
              color={secondary ? c.primary : "white"}
              size={20}
            />
          )}
          <Text style={[s.buttonText, secondary && { color: c.primary }]}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}
export function Field({ label, error, password = false, style, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={[{ gap: 7 }, style]}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.inputWrap, error && { borderColor: c.error }]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor="#89938C"
          style={[
            s.input,
            props.multiline && { minHeight: 100, textAlignVertical: "top" },
          ]}
          secureTextEntry={password && !visible}
          autoCapitalize={password ? "none" : "sentences"}
          {...props}
        />
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? "Hide password" : "Show password"}
            onPress={() => setVisible(!visible)}
            style={s.eye}
          >
            <Icon
              name={visible ? "eye-off-outline" : "eye-outline"}
              size={21}
              color={c.muted}
            />
          </Pressable>
        )}
      </View>
      {error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
    </View>
  );
}
export const Card = ({ children, style }) => (
  <View style={[s.card, style]}>{children}</View>
);
export function Badge({ children, tone = "green" }) {
  return (
    <View
      style={[
        s.badge,
        {
          backgroundColor:
            tone === "neutral" ? c.pale : tone === "amber" ? c.cream : c.mint,
        },
      ]}
    >
      <Text
        style={[
          s.badgeText,
          { color: tone === "amber" ? c.warning : c.primary },
        ]}
      >
        {children}
      </Text>
    </View>
  );
}
export function DemoNote({
  text = "Demo preview · No AI model, real offer or payment is connected.",
}) {
  return (
    <View style={s.note}>
      <Icon name="information-circle-outline" size={19} />
      <Caption style={{ flex: 1, color: c.primary }}>{text}</Caption>
    </View>
  );
}
export function EmptyState({
  icon = "leaf-outline",
  title,
  description,
  action,
  onPress,
}) {
  return (
    <Card style={{ alignItems: "center", paddingVertical: 32, gap: 12 }}>
      <View style={s.iconTile}>
        <Icon name={icon} size={30} />
      </View>
      <Text style={s.heading}>{title}</Text>
      <Body style={{ textAlign: "center" }}>{description}</Body>
      {action && <Button title={action} onPress={onPress} />}
    </Card>
  );
}
export function Section({ title, action, onPress }) {
  return (
    <View style={s.row}>
      <Text accessibilityRole="header" style={s.heading}>
        {title}
      </Text>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          hitSlop={12}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Text style={{ color: c.primary, fontWeight: "700", fontSize: 13 }}>
            {action} →
          </Text>
        </Pressable>
      )}
    </View>
  );
}
export function Chip({ title, selected, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        s.chip,
        selected && { backgroundColor: c.primary, borderColor: c.primary },
      ]}
    >
      <Text
        style={{
          color: selected ? "white" : c.muted,
          fontWeight: "600",
          fontSize: 13,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Dialog({
  visible,
  title,
  description,
  confirm = "Confirm",
  onConfirm,
  onClose,
}) {
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={s.overlay}>
        <Card style={{ width: "100%", maxWidth: 440, gap: 18 }}>
          <Title style={{ fontSize: 24 }}>{title}</Title>
          <Body>{description}</Body>
          <Button title={confirm} onPress={onConfirm} />
          <Button title="Cancel" variant="ghost" onPress={onClose} />
        </Card>
      </View>
    </Modal>
  );
}
export function DeviceArt({ category = "Smartphone", uri, size = 60 }) {
  return uri ? (
    <Image
      source={{ uri }}
      accessibilityLabel="Submitted device photo"
      style={{ width: size, height: size, borderRadius: 16 }}
    />
  ) : (
    <View style={[s.iconTile, { width: size, height: size }]}>
      <Icon
        name={
          category === "Laptop"
            ? "laptop-outline"
            : category === "Tablet"
              ? "tablet-portrait-outline"
              : "phone-portrait-outline"
        }
        size={size * 0.5}
      />
    </View>
  );
}
export function Timeline({ stage }) {
  const steps = [
    ["Assessment ready", "Demo identification and valuation"],
    ["Collection scheduled", "Preferred date saved locally"],
    ["Device collected", "Awaiting collection partner"],
    ["Physical verification", "Condition and final offer review"],
    ["Payment complete", "Payout to your selected account"],
  ];
  return (
    <View>
      {steps.map(([title, detail], index) => (
        <View
          key={title}
          style={{ flexDirection: "row", gap: 14, minHeight: 76 }}
        >
          <View style={{ alignItems: "center", width: 28 }}>
            <View
              style={[
                s.timelineDot,
                { backgroundColor: index <= stage ? c.primary : c.pale },
              ]}
            >
              <Icon
                name={
                  index < stage
                    ? "checkmark"
                    : index === stage
                      ? "ellipse"
                      : "ellipse-outline"
                }
                color={index <= stage ? "white" : c.muted}
                size={14}
              />
            </View>
            {index < 4 && (
              <View
                style={{
                  width: 2,
                  flex: 1,
                  backgroundColor: index < stage ? c.primary : c.border,
                  marginVertical: 4,
                }}
              />
            )}
          </View>
          <View style={{ flex: 1, paddingBottom: 20 }}>
            <Text
              style={[s.label, { color: index <= stage ? c.text : c.muted }]}
            >
              {title}
            </Text>
            <Caption>{detail}</Caption>
          </View>
        </View>
      ))}
    </View>
  );
}
export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  page: {
    padding: 24,
    gap: 20,
    paddingBottom: 36,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  title: { ...t.title, color: c.text },
  heading: { ...t.heading, color: c.text },
  body: { ...t.body, color: c.muted },
  caption: { ...t.caption, color: c.muted },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  button: {
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: c.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  secondary: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
  },
  buttonText: { fontSize: 15, fontWeight: "700", color: "white" },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    right: 11,
    top: 10,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: c.emerald,
    borderWidth: 1,
    borderColor: "white",
  },
  label: { fontSize: 14, fontWeight: "600", color: c.text },
  inputWrap: {
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 14,
    backgroundColor: c.surface,
    flexDirection: "row",
    alignItems: "center",
  },
  input: { flex: 1, minHeight: 54, padding: 15, color: c.text, fontSize: 15 },
  eye: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  error: { color: c.error, fontSize: 12, lineHeight: 18 },
  card: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 22,
    padding: 20,
    gap: 12,
    shadowColor: c.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.025,
    shadowRadius: 10,
    elevation: 1,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  badgeText: { fontSize: 11, fontWeight: "700" },
  note: {
    flexDirection: "row",
    gap: 9,
    backgroundColor: c.pale,
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  iconTile: {
    width: 54,
    height: 54,
    borderRadius: 17,
    backgroundColor: c.pale,
    alignItems: "center",
    justifyContent: "center",
  },
  chip: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    justifyContent: "center",
    backgroundColor: c.surface,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(23,34,27,.45)",
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: { height: 1, backgroundColor: c.border },
  hero: {
    backgroundColor: c.primary,
    borderRadius: 26,
    padding: 24,
    gap: 18,
    overflow: "hidden",
  },
  white: { color: "white" },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: c.mint,
    alignItems: "center",
    justifyContent: "center",
  },
});

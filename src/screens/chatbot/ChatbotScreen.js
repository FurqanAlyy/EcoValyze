import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Header, Icon, Caption, Chip, DemoNote, s } from "../../components/UI";
import { colors as c } from "../../constants/theme";
import { useApp } from "../../context/AppContext";
import { assistantReply } from "../../services/mockSubmissionService";
export default function ChatbotScreen({ navigation, route }) {
  const { messages, setMessages } = useApp();
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const scroll = useRef();
  const timer = useRef();
  const busy = useRef(false);
  function send(text = input) {
    const clean = text.trim();
    if (!clean || busy.current) return;
    busy.current = true;
    setMessages((previous) => [
      ...previous,
      { id: `u-${Date.now()}`, role: "user", text: clean },
    ]);
    setInput("");
    setTyping(true);
    timer.current = setTimeout(() => {
      setMessages((previous) => [
        ...previous,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: assistantReply(clean),
        },
      ]);
      setTyping(false);
      busy.current = false;
    }, 650);
  }
  useEffect(() => {
    if (route.params?.question) send(route.params.question);
    return () => clearTimeout(timer.current);
  }, []);
  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={{ padding: 20, gap: 12 }}>
          <Header
            title="Eco Assistant"
            subtitle="Your thoughtful recycling guide"
            navigation={navigation}
          />
          <DemoNote text="Demo assistant · Predefined responses, not live AI." />
        </View>
        <ScrollView
          ref={scroll}
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingBottom: 20,
            gap: 16,
          }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() =>
            scroll.current?.scrollToEnd({ animated: true })
          }
        >
          <Caption style={{ textAlign: "center" }}>
            A SMALL CONVERSATION. A BETTER CHOICE.
          </Caption>
          {messages.map((message) => (
            <View
              key={message.id}
              style={[
                styles.bubble,
                message.role === "user" ? styles.user : styles.assistant,
              ]}
            >
              {message.role === "assistant" && (
                <View
                  style={{
                    flexDirection: "row",
                    gap: 6,
                    alignItems: "center",
                    marginBottom: 5,
                  }}
                >
                  <Icon name="leaf" size={14} />
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: c.primary,
                    }}
                  >
                    ECO ASSISTANT
                  </Text>
                </View>
              )}
              <Text
                selectable
                style={{
                  fontSize: 15,
                  lineHeight: 23,
                  color: message.role === "user" ? "white" : c.text,
                }}
              >
                {message.text}
              </Text>
            </View>
          ))}
          {typing && (
            <View
              accessibilityLabel="Assistant is typing"
              style={[
                styles.bubble,
                styles.assistant,
                { flexDirection: "row", gap: 10 },
              ]}
            >
              <ActivityIndicator size="small" color={c.primary} />
              <Caption>Preparing a demo response…</Caption>
            </View>
          )}
        </ScrollView>
        <View
          style={{
            padding: 16,
            gap: 12,
            borderTopWidth: 1,
            borderColor: c.border,
            backgroundColor: c.surface,
          }}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {[
              "How do I protect my data?",
              "How does pickup work?",
              "How is value estimated?",
            ].map((question) => (
              <Chip
                key={question}
                title={question}
                onPress={() => send(question)}
              />
            ))}
          </ScrollView>
          <View
            style={{ flexDirection: "row", gap: 10, alignItems: "flex-end" }}
          >
            <TextInput
              accessibilityLabel="Message Eco Assistant"
              placeholder="Ask about your device…"
              placeholderTextColor={c.muted}
              multiline
              maxLength={600}
              value={input}
              onChangeText={setInput}
              style={{
                flex: 1,
                backgroundColor: c.background,
                borderWidth: 1,
                borderColor: c.border,
                borderRadius: 16,
                padding: 14,
                fontSize: 15,
                maxHeight: 110,
                minHeight: 52,
                color: c.text,
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              disabled={!input.trim() || typing}
              accessibilityState={{ disabled: !input.trim() || typing }}
              onPress={() => send()}
              style={{
                width: 52,
                height: 52,
                borderRadius: 16,
                backgroundColor: c.primary,
                alignItems: "center",
                justifyContent: "center",
                opacity: !input.trim() || typing ? 0.5 : 1,
              }}
            >
              <Icon name="arrow-up" color="white" />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  bubble: { maxWidth: "90%", padding: 16, borderRadius: 19 },
  user: {
    alignSelf: "flex-end",
    backgroundColor: c.primary,
    borderBottomRightRadius: 5,
  },
  assistant: {
    alignSelf: "flex-start",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderBottomLeftRadius: 5,
  },
});

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { getAssistantInfo } from '@/api/assistant';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CallButton } from '@/components/CallButton';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { Icon } from '@/components/Icon';
import { RowGroup } from '@/components/ListRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { useScreenData } from '@/hooks/useScreenData';
import { colors, controlSizes, minTouchTarget, pressedOpacity, radius, spacing } from '@/theme';
import { messages as texts } from '@/utils/messages';
import { looksSensitive, maxQuestionLength } from '@/utils/sensitive';

import { useChat, type ChatMessage } from './AssistantProvider';

/** The count appears when this many characters are left. */
const countFrom = 50;

/** With an `id` in the address, the chat is about that submission. */
export function AssistantScreen({ aboveTabBar = false }: { aboveTabBar?: boolean }) {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const fetchInfo = useCallback(() => getAssistantInfo(id), [id]);
  const { content, load } = useScreenData(fetchInfo);
  const { messages, ask, retry } = useChat(id);
  const [draft, setDraft] = useState('');
  const [isSensitive, setIsSensitive] = useState(false);

  if (content.status === 'error') {
    return <ConnectionError onRetry={load} aboveTabBar={aboveTabBar} />;
  }
  const info = content.status === 'ready' ? content.data : null;
  const isWaiting = messages.some(({ status }) => status === 'waiting');
  const last = messages[messages.length - 1];
  const suggested =
    info?.suggestions.filter((item) => !messages.some(({ question }) => question === item)) ?? [];

  function send() {
    const question = draft.trim();
    if (!question || isWaiting || !info) return;
    // The text stays in the field, so that the user can correct it.
    if (looksSensitive(question)) return setIsSensitive(true);
    setDraft('');
    ask(question);
  }

  return (
    <FormScreen
      header={<ScreenHeader onBack={() => router.back()} />}
      gap={20}
      aboveTabBar={aboveTabBar}
      endKey={last && `${last.id} ${last.status}`}
      footer={
        <>
          {isSensitive ? <FieldMessage tone="error" text={texts.sensitiveText} /> : null}
          <View style={styles.inputRow}>
            <View style={styles.input}>
              <TextField
                label="Your question"
                value={draft}
                onChangeText={(value) => {
                  setDraft(value);
                  setIsSensitive(false);
                }}
                placeholder="Ask about a device or pickup"
                maxLength={maxQuestionLength}
                returnKeyType="send"
                submitBehavior="submit"
                onSubmitEditing={send}
              />
            </View>
            <SendButton onPress={send} disabled={isWaiting || !info} />
          </View>
          {draft.length >= maxQuestionLength - countFrom ? (
            <AppText variant="caption" color="textSecondary" tabular>
              {draft.length} of {maxQuestionLength} characters
            </AppText>
          ) : null}
        </>
      }
    >
      <View style={styles.title}>
        <AppText variant="title" weight="semibold" accessibilityRole="header">
          Assistant
        </AppText>
        <AppText variant="caption" color="textSecondary">
          Automated answers on price, repair, pickup, recycling
        </AppText>
        {info?.device ? (
          <AppText variant="caption" color="textSecondary">
            About your {info.device.name}, {info.device.reference}
          </AppText>
        ) : null}
      </View>
      {messages.length > 0 ? (
        <View style={styles.chat}>
          {messages.map((message) => (
            <Exchange
              key={message.id}
              message={message}
              supportPhone={info?.supportPhone}
              onRetry={isWaiting ? undefined : () => retry(message)}
            />
          ))}
        </View>
      ) : null}
      {!info ? (
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading the assistant" />
      ) : suggested.length > 0 ? (
        <View style={styles.suggestions}>
          <AppText variant="caption" color="textSecondary">
            Suggested questions
          </AppText>
          <RowGroup borderTop>
            {suggested.map((question) => (
              <Pressable
                key={question}
                onPress={() => ask(question)}
                disabled={isWaiting}
                accessibilityRole="button"
                accessibilityState={{ disabled: isWaiting }}
                style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
              >
                <AppText style={styles.suggestionText}>{question}</AppText>
                <Icon name="chevronRight" size={20} color="textSecondary" />
              </Pressable>
            ))}
          </RowGroup>
        </View>
      ) : null}
    </FormScreen>
  );
}

type ExchangeProps = { message: ChatMessage; supportPhone?: string; onRetry?: () => void };

/** A question with its answer, or with what happened to it. */
function Exchange({ message, supportPhone, onRetry }: ExchangeProps) {
  return (
    <>
      <View style={styles.question}>
        <AppText accessibilityLabel={`You: ${message.question}`}>{message.question}</AppText>
      </View>
      <View accessibilityLiveRegion="polite" style={styles.answer}>
        {message.status === 'waiting' ? (
          <View style={styles.waiting}>
            <ActivityIndicator color={colors.text} />
            <AppText color="textSecondary">Finding an answer</AppText>
          </View>
        ) : message.status === 'failed' ? (
          <>
            <FieldMessage tone="error" text="We could not get an answer." />
            {onRetry ? <Button label="Try again" variant="link" onPress={onRetry} /> : null}
          </>
        ) : (
          <>
            <AppText>{message.answer.text}</AppText>
            {!message.answer.reliable && supportPhone ? (
              <CallButton label="Call support" phone={supportPhone} variant="link" />
            ) : null}
          </>
        )}
      </View>
    </>
  );
}

function SendButton({ onPress, disabled }: { onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Send"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.send,
        disabled && styles.sendDisabled,
        pressed && styles.pressed,
      ]}
    >
      <Icon name="send" color={disabled ? 'textSecondary' : 'onPrimary'} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { gap: spacing.xs },
  chat: { gap: spacing.l },
  question: {
    alignSelf: 'flex-end',
    maxWidth: 280,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.photo,
    backgroundColor: colors.surface,
  },
  answer: { maxWidth: 340 },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  suggestions: { gap: spacing.xs, marginTop: 'auto' },
  suggestion: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.m,
  },
  suggestionText: { flex: 1 },
  pressed: { opacity: pressedOpacity },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s },
  input: { flex: 1 },
  send: {
    width: controlSizes.consumer.input,
    height: controlSizes.consumer.input,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    backgroundColor: colors.primary,
  },
  sendDisabled: { backgroundColor: colors.border },
});

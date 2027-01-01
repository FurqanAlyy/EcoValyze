import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { chooseModel, getModels } from '@/api/assessments';
import { useAuth } from '@/auth/AuthProvider';
import {
  useAssessmentChange,
  useManualReview,
  type OfferConfirmation,
} from '@/hooks/useAssessmentChange';
import { useRequest } from '@/hooks/useRequest';
import { colors } from '@/theme';
import type { DeviceModel, Submission } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import { countPhotos, getModel, getModelName } from '@/utils/submissions';

import { AppText } from './AppText';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { FieldMessage } from './FieldMessage';
import { RowGroup, SelectRow } from './ListRow';
import { TextField } from './TextField';

type ModelSheetProps = {
  submission: Submission;
  onClose: () => void;
  onChosen: (submission: Submission) => void;
};

/** Show it only while it is open, so that each time starts with an empty search. */
export function ModelSheet({ submission, onClose, onChosen }: ModelSheetProps) {
  const { logOut } = useAuth();
  const { run } = useRequest();
  const choice = useAssessmentChange();
  const review = useManualReview(submission.id);
  const [models, setModels] = useState<DeviceModel[] | 'loading' | 'error'>('loading');
  const [query, setQuery] = useState('');
  const { category } = submission.device;
  const busy = choice.loading || review.loading;

  const load = useCallback(() => {
    run(
      () => getModels(category),
      async (result) => {
        if (result.ok) setModels(result.data);
        else if (result.error === 'invalidSession') await logOut();
        else setModels('error');
      },
    );
  }, [run, category, logOut]);
  useEffect(load, [load]);

  const current = getModel(submission);

  function choose(model: DeviceModel) {
    if (busy) return;
    review.clearError();
    if (model.id === current?.id) onClose();
    else choice.send((options) => chooseModel(submission.id, model.id, options), onChosen);
  }

  function renderModels() {
    if (models === 'loading') {
      return <ActivityIndicator color={colors.text} accessibilityLabel="Loading models" />;
    }
    if (models === 'error') {
      return (
        <View>
          <FieldMessage tone="error" text={messages.noConnection} />
          <Button
            label="Try again"
            variant="link"
            onPress={() => {
              setModels('loading');
              load();
            }}
          />
        </View>
      );
    }
    const found = searchModels(models, query);
    if (found.length === 0) {
      return (
        <AppText color="textSecondary" style={styles.noResults}>
          No models match. Check the spelling or send it for manual review.
        </AppText>
      );
    }
    return (
      <RowGroup borderBottom>
        {found.map((model) => (
          <SelectRow
            key={model.id}
            label={getModelName(model)}
            selected={model.id === current?.id}
            onPress={() => choose(model)}
            minHeight={52}
          />
        ))}
      </RowGroup>
    );
  }

  const error = choice.error ?? review.error;
  if (choice.confirmation) {
    return (
      <CancelOfferSheet
        title="Change the model?"
        confirmLabel="Change model"
        confirmation={choice.confirmation}
        loading={choice.loading}
      />
    );
  }
  if (review.confirmation) {
    return (
      <CancelOfferSheet
        title="Send for manual review?"
        confirmLabel="Send for manual review"
        confirmation={review.confirmation}
        loading={review.loading}
      />
    );
  }
  return (
    <BottomSheet
      visible
      title="Choose a model"
      closeLabel="Close model list"
      onClose={() => {
        if (!busy) onClose();
      }}
      height={660}
      top={
        <TextField
          label="Search models"
          value={query}
          onChangeText={setQuery}
          placeholder="Brand or model"
          icon="search"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
      }
      actions={
        <View>
          {error ? <FieldMessage tone="error" text={error} /> : null}
          <AppText variant="caption" color="textSecondary" style={styles.kept}>
            Your {countPhotos(submission)} are kept.
          </AppText>
          <Button
            label="Send for manual review"
            variant="text"
            onPress={() => {
              choice.clearError();
              review.request();
            }}
            loading={review.loading}
            disabled={choice.loading}
          />
        </View>
      }
    >
      {renderModels()}
    </BottomSheet>
  );
}

type CancelOfferSheetProps = {
  title: string;
  confirmLabel: string;
  confirmation: OfferConfirmation;
  loading: boolean;
};

function CancelOfferSheet({ title, confirmLabel, confirmation, loading }: CancelOfferSheetProps) {
  const { amount, confirm, cancel } = confirmation;
  return (
    <BottomSheet
      visible
      title={title}
      onClose={() => {
        if (!loading) cancel();
      }}
      actions={
        <>
          <Button label={confirmLabel} onPress={confirm} loading={loading} />
          <Button label="Keep offer" variant="text" onPress={cancel} disabled={loading} />
        </>
      }
    >
      <AppText color="textSecondary">This cancels your offer of {formatPkr(amount)}.</AppText>
    </BottomSheet>
  );
}

/** Every word must appear in the brand or model, in any order. */
function searchModels(models: DeviceModel[], query: string): DeviceModel[] {
  const words = query.trim().toLowerCase().split(/\s+/);
  return models.filter((model) => {
    const name = getModelName(model).toLowerCase();
    return words.every((word) => name.includes(word));
  });
}

const styles = StyleSheet.create({
  noResults: { marginVertical: 16 },
  kept: { textAlign: 'center' },
});

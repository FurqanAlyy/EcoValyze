import { View } from 'react-native';

import { BottomSheet } from './BottomSheet';
import { RowGroup, SelectRow } from './ListRow';

type ChoiceSheetProps = {
  title: string;
  /** Such as "Close area list". */
  closeLabel: string;
  choices: readonly string[];
  value: string;
  onChoose: (value: string) => void;
  onClose: () => void;
  /** For lists that are longer than the screen. */
  height?: number;
};

export function ChoiceSheet({
  title,
  closeLabel,
  choices,
  value,
  onChoose,
  onClose,
  height,
}: ChoiceSheetProps) {
  return (
    <BottomSheet visible title={title} closeLabel={closeLabel} onClose={onClose} height={height}>
      <View accessibilityRole="radiogroup" accessibilityLabel={title}>
        <RowGroup borderBottom>
          {choices.map((choice) => (
            <SelectRow
              key={choice}
              label={choice}
              selected={choice === value}
              onPress={() => onChoose(choice)}
              minHeight={52}
            />
          ))}
        </RowGroup>
      </View>
    </BottomSheet>
  );
}

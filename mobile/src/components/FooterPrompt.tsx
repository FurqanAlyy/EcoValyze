import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Button } from './Button';

type FooterPromptProps = { text: string; linkLabel: string; onPress: () => void };

/** A short question with a link, such as "Have an account? Log in". */
export function FooterPrompt({ text, linkLabel, onPress }: FooterPromptProps) {
  return (
    <View style={styles.row}>
      <AppText color="textSecondary">{text}</AppText>
      <Button label={linkLabel} onPress={onPress} variant="link" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 6,
  },
});

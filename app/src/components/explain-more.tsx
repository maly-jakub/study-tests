import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { explainAnswer } from '@/lib/api';
import { saveMoreExplanation } from '@/lib/storage';
import type { Question } from '@/lib/types';

/**
 * "Explain more" under a wrong answer. Asks the AI for a fuller explanation
 * the first time, then keeps it on the phone so it opens instantly after that.
 */
export function ExplainMore({
  testId,
  questionIndex,
  question,
  pickedIndex,
}: {
  testId: string;
  questionIndex: number;
  question: Question;
  /** The option the student picked, or -1 if they didn't answer. */
  pickedIndex: number;
}) {
  const colors = useTheme();
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const saved = question.moreExplanations?.[pickedIndex];
    if (saved) {
      setText(saved);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const explanation = await explainAnswer(question, pickedIndex);
      setText(explanation);
      await saveMoreExplanation(testId, questionIndex, pickedIndex, explanation);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  };

  if (text) {
    return (
      <View style={[styles.more, { borderTopColor: colors.border }]}>
        <AppText variant="label" color={colors.primary}>
          More about this
        </AppText>
        <AppText>{text}</AppText>
      </View>
    );
  }

  return (
    <View style={styles.actions}>
      {error && <AppText color={colors.danger}>{error}</AppText>}
      <Button
        title={error ? 'Try again' : 'Explain more'}
        variant="secondary"
        loading={loading}
        onPress={load}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: Spacing.sm, marginTop: Spacing.sm },
  more: { gap: Spacing.xs, marginTop: Spacing.sm, paddingTop: Spacing.sm, borderTopWidth: 1 },
});

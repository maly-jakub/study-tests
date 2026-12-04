import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getTest } from '@/lib/storage';
import type { SavedTest } from '@/lib/types';

function verdict(ratio: number) {
  if (ratio === 1) return 'Perfect score!';
  if (ratio >= 0.8) return 'Great job. You know this well.';
  if (ratio >= 0.5) return 'Good start. Review the ones below.';
  return 'Keep going. Read through the answers below.';
}

export default function ResultsScreen() {
  const colors = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [test, setTest] = useState<SavedTest | null>(null);

  useEffect(() => {
    getTest(id).then((t) => setTest(t ?? null));
  }, [id]);

  if (!test || test.attempts.length === 0) return <Screen>{null}</Screen>;

  const attempt = test.attempts[test.attempts.length - 1];
  const total = test.questions.length;
  const ratio = attempt.score / total;
  const wrong = test.questions
    .map((q, i) => ({ q, i, picked: attempt.answers[i] }))
    .filter(({ q, picked }) => picked !== q.correctIndex);

  return (
    <Screen
      footer={
        <View style={styles.buttons}>
          <Button
            title="Home"
            variant="secondary"
            style={styles.flex}
            onPress={() => router.dismissTo('/')}
          />
          <Button
            title="Retake"
            style={styles.flex}
            onPress={() => router.replace({ pathname: '/test/[id]', params: { id: test.id } })}
          />
        </View>
      }>
      <View style={styles.score}>
        <AppText variant="muted">{test.title}</AppText>
        <AppText style={[styles.big, { color: colors.primary }]}>
          {attempt.score}/{total}
        </AppText>
        <AppText variant="heading" style={styles.center}>
          {verdict(ratio)}
        </AppText>
      </View>

      {wrong.length > 0 && <AppText variant="label">Review your mistakes</AppText>}
      {wrong.map(({ q, i, picked }) => (
        <Card key={i} style={styles.review}>
          <AppText variant="muted">Question {i + 1}</AppText>
          <AppText variant="heading">{q.question}</AppText>
          <AppText color={colors.danger}>✗ You said: {q.options[picked]}</AppText>
          <AppText color={colors.success}>✓ Correct: {q.options[q.correctIndex]}</AppText>
          <AppText variant="muted">{q.explanation}</AppText>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  buttons: { flexDirection: 'row', gap: Spacing.sm },
  score: { alignItems: 'center', gap: Spacing.xs, paddingVertical: Spacing.lg },
  center: { textAlign: 'center' },
  big: { fontSize: 56, fontWeight: '800', lineHeight: 64 },
  review: { gap: Spacing.sm },
});

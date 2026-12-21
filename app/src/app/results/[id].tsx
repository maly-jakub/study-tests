import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ExplainMore } from '@/components/explain-more';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  attemptQuestionIndexes,
  formatDuration,
  lastAttempt,
  UNANSWERED,
  wrongQuestionIndexes,
} from '@/lib/scoring';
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

  const attempt = test ? lastAttempt(test) : undefined;
  if (!test || !attempt) return <Screen>{null}</Screen>;

  const mode = attempt.mode ?? 'practice';
  const asked = attemptQuestionIndexes(test, attempt);
  const total = asked.length;
  const ratio = attempt.score / total;
  const wrong = wrongQuestionIndexes(test, attempt);
  const timedOut =
    attempt.timeLimitSec !== undefined &&
    attempt.durationSec !== undefined &&
    attempt.durationSec >= attempt.timeLimitSec;

  const go = (next: 'mistakes' | 'retake') =>
    router.replace({
      pathname: '/take/[id]',
      params: { id: test.id, mode: next === 'mistakes' ? 'mistakes' : mode },
    });
  const done = () => router.dismissTo({ pathname: '/tests/[id]', params: { id: test.id } });

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          {wrong.length > 0 && (
            <Button title={`Practice my mistakes (${wrong.length})`} onPress={() => go('mistakes')} />
          )}
          <View style={styles.buttons}>
            <Button title="Done" variant="secondary" style={styles.flex} onPress={done} />
            {mode !== 'mistakes' && (
              <Button
                title="Retake"
                variant={wrong.length > 0 ? 'secondary' : 'primary'}
                style={styles.flex}
                onPress={() => go('retake')}
              />
            )}
          </View>
        </View>
      }>
      <View style={styles.score}>
        <AppText variant="muted">
          {test.title}
          {mode === 'exam' ? ' · Exam' : mode === 'mistakes' ? ' · Mistakes only' : ''}
        </AppText>
        <AppText style={[styles.big, { color: colors.primary }]}>
          {attempt.score}/{total}
        </AppText>
        <AppText variant="heading" style={styles.center}>
          {verdict(ratio)}
        </AppText>
        {mode === 'exam' && attempt.durationSec !== undefined && attempt.timeLimitSec !== undefined && (
          <AppText variant="muted">
            {timedOut
              ? `Time ran out (${formatDuration(attempt.timeLimitSec)})`
              : `Finished in ${formatDuration(attempt.durationSec)} of ${formatDuration(attempt.timeLimitSec)}`}
          </AppText>
        )}
      </View>

      {wrong.length > 0 && <AppText variant="label">Review your mistakes</AppText>}
      {wrong.map((q) => {
        const question = test.questions[q];
        const picked = attempt.answers[asked.indexOf(q)];
        return (
          <Card key={q} style={styles.review}>
            <AppText variant="muted">Question {q + 1}</AppText>
            <AppText variant="heading">{question.question}</AppText>
            <AppText color={colors.danger}>
              ✗ {picked === UNANSWERED || picked === undefined ? 'No answer' : `You said: ${question.options[picked]}`}
            </AppText>
            <AppText color={colors.success}>✓ Correct: {question.options[question.correctIndex]}</AppText>
            <AppText variant="muted">{question.explanation}</AppText>
            <ExplainMore
              testId={test.id}
              questionIndex={q}
              question={question}
              pickedIndex={picked === undefined ? UNANSWERED : picked}
            />
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { gap: Spacing.sm },
  buttons: { flexDirection: 'row', gap: Spacing.sm },
  score: { alignItems: 'center', gap: Spacing.xs, paddingVertical: Spacing.lg },
  center: { textAlign: 'center' },
  big: { fontSize: 56, fontWeight: '800', lineHeight: 64 },
  review: { gap: Spacing.sm },
});

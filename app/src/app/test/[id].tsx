import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppText, Button, Card, ProgressBar, Screen } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addAttempt, getTest } from '@/lib/storage';
import type { SavedTest } from '@/lib/types';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function TestScreen() {
  const colors = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [test, setTest] = useState<SavedTest | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);

  useEffect(() => {
    getTest(id).then((t) => setTest(t ?? null));
  }, [id]);

  if (!test) return <Screen>{null}</Screen>;

  const question = test.questions[index];
  const picked = answers[index];
  const answered = picked !== undefined;
  const isLast = index === test.questions.length - 1;
  const gotItRight = picked === question.correctIndex;

  const next = async () => {
    if (!isLast) {
      setIndex(index + 1);
      return;
    }
    await addAttempt(test.id, answers);
    router.replace({ pathname: '/results/[id]', params: { id: test.id } });
  };

  return (
    <Screen
      footer={
        <Button
          title={!answered ? 'Pick an answer' : isLast ? 'See results' : 'Next question'}
          onPress={next}
          disabled={!answered}
        />
      }>
      <Stack.Screen options={{ title: test.title }} />

      <View style={styles.progressRow}>
        <View style={styles.flex}>
          <ProgressBar progress={(index + (answered ? 1 : 0)) / test.questions.length} />
        </View>
        <AppText variant="muted">
          {index + 1}/{test.questions.length}
        </AppText>
      </View>

      <AppText variant="heading" style={styles.question}>
        {question.question}
      </AppText>

      <View style={styles.options}>
        {question.options.map((option, i) => {
          const isCorrect = i === question.correctIndex;
          const isPicked = i === picked;
          let border = colors.border;
          let background = colors.background;
          let mark = '';
          if (answered && isCorrect) {
            border = colors.success;
            background = colors.successSoft;
            mark = '✓';
          } else if (answered && isPicked) {
            border = colors.danger;
            background = colors.dangerSoft;
            mark = '✗';
          }
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityState={{ disabled: answered, selected: isPicked }}
              disabled={answered}
              onPress={() => setAnswers((current) => Object.assign([...current], { [index]: i }))}
              style={({ pressed }) => [
                styles.option,
                { borderColor: border, backgroundColor: background },
                pressed && { backgroundColor: colors.surface },
                answered && !isCorrect && !isPicked && { opacity: 0.55 },
              ]}>
              <View style={[styles.letter, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.letterText, { color: colors.textSecondary }]}>{LETTERS[i]}</Text>
              </View>
              <AppText style={styles.flex}>{option}</AppText>
              {mark ? (
                <Text style={[styles.mark, { color: isCorrect ? colors.success : colors.danger }]}>{mark}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {answered && (
        <Card style={{ backgroundColor: gotItRight ? colors.successSoft : colors.surface }}>
          <AppText variant="label" color={gotItRight ? colors.success : colors.danger}>
            {gotItRight ? 'Correct' : 'Not quite'}
          </AppText>
          <AppText style={styles.explanation}>{question.explanation}</AppText>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  question: { marginTop: Spacing.sm, marginBottom: Spacing.xs },
  options: { gap: Spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 56,
    borderWidth: 1.5,
    borderRadius: Radius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  letter: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterText: { fontSize: 14, fontWeight: '700' },
  mark: { fontSize: 20, fontWeight: '700' },
  explanation: { marginTop: Spacing.xs },
});

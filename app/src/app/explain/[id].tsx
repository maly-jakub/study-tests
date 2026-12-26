import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, StyleSheet, TextInput, View } from 'react-native';

import { AppText, Button, Card, ProgressBar, Screen } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { gradeAnswer, makeOpenQuestions } from '@/lib/api';
import { MAX_ANSWER_LENGTH, pickOwnWordsQuestions } from '@/lib/own-words';
import { getTest, saveOpenQuestions } from '@/lib/storage';
import type { Grade, Question } from '@/lib/types';

/** How one question went. "shown" = the student asked to see the answer. */
type Outcome = Grade['verdict'] | 'shown';

const OUTCOME_TITLES: Record<Outcome, string> = {
  correct: 'You got it',
  partly: 'Almost there',
  wrong: 'Not yet',
  shown: 'The answer',
};

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong. Try again.';

export default function ExplainScreen() {
  const colors = useTheme();
  const headerHeight = useHeaderHeight();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [title, setTitle] = useState('');
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<{ outcome: Outcome; feedback?: string; modelAnswer: string } | null>(null);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Choose the questions, and have the AI open up the ones it hasn't yet.
  const prepare = useCallback(async () => {
    setError(null);
    try {
      const test = await getTest(id);
      if (!test) throw new Error('This test is no longer on your phone.');
      setTitle(test.title);
      const picked = pickOwnWordsQuestions(test.questions);
      const missing = picked.filter((i) => !test.questions[i].openQuestion);
      const open: Record<number, string> = {};
      if (missing.length > 0) {
        const made = await makeOpenQuestions(missing.map((i) => test.questions[i]));
        missing.forEach((questionIndex, i) => (open[questionIndex] = made[i]));
        await saveOpenQuestions(id, open);
      }
      setQuestions(
        picked.map((i) => ({
          ...test.questions[i],
          openQuestion: open[i] ?? test.questions[i].openQuestion,
        })),
      );
    } catch (e) {
      setError(errorText(e));
    }
  }, [id]);

  useEffect(() => {
    prepare();
  }, [prepare]);

  if (!questions) {
    return (
      <Screen
        scroll={false}
        footer={error ? <Button title="Try again" onPress={prepare} /> : undefined}>
        <Stack.Screen options={{ title }} />
        <View style={styles.loading}>
          {error ? (
            <AppText color={colors.danger} style={styles.center}>
              {error}
            </AppText>
          ) : (
            <>
              <ActivityIndicator size="large" color={colors.primary} />
              <AppText variant="heading" style={styles.center}>
                Getting your questions ready…
              </AppText>
            </>
          )}
        </View>
      </Screen>
    );
  }

  const restart = () => {
    setQuestions(null);
    setStep(0);
    setOutcomes([]);
    prepare();
  };

  if (step === questions.length) {
    const good = outcomes.filter((o) => o === 'correct').length;
    return (
      <Screen
        footer={
          <View style={styles.row}>
            <Button
              title="Done"
              variant="secondary"
              style={styles.flex}
              onPress={() => router.dismissTo({ pathname: '/tests/[id]', params: { id } })}
            />
            <Button title="Another round" style={styles.flex} onPress={restart} />
          </View>
        }>
        <Stack.Screen options={{ title }} />
        <View style={styles.score}>
          <AppText style={[styles.big, { color: colors.primary }]}>
            {good}/{questions.length}
          </AppText>
          <AppText variant="heading" style={styles.center}>
            {good === questions.length ? 'You explained everything well!' : 'explained well'}
          </AppText>
        </View>
        {questions.map((q, i) => (
          <Card key={i} style={styles.summary}>
            <AppText variant="label" color={outcomeColor(outcomes[i], colors)}>
              {outcomes[i] === 'shown' ? 'Answer shown' : OUTCOME_TITLES[outcomes[i]]}
            </AppText>
            <AppText>{q.openQuestion}</AppText>
          </Card>
        ))}
      </Screen>
    );
  }

  const question = questions[step];
  const isLast = step === questions.length - 1;

  const finishQuestion = (outcome: Outcome, modelAnswer: string, feedback?: string) => {
    setResult({ outcome, modelAnswer, feedback });
    setOutcomes((current) => [...current, outcome]);
  };

  const check = async () => {
    setChecking(true);
    setError(null);
    try {
      const grade = await gradeAnswer(question, answer.trim());
      finishQuestion(grade.verdict, grade.modelAnswer, grade.feedback);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setChecking(false);
    }
  };

  // The test already has the answer, so this doesn't need the AI.
  const showAnswer = () => {
    setError(null);
    finishQuestion('shown', `${question.options[question.correctIndex]}\n\n${question.explanation}`);
  };

  const next = () => {
    setStep(step + 1);
    setAnswer('');
    setResult(null);
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
      <Screen
        footer={
          result ? (
            <Button title={isLast ? 'See how it went' : 'Next question'} onPress={next} />
          ) : (
            <View style={styles.row}>
              <Button
                title="Show answer"
                variant="secondary"
                style={styles.flex}
                disabled={checking}
                onPress={showAnswer}
              />
              <Button
                title="Check"
                style={styles.flex}
                disabled={answer.trim() === ''}
                loading={checking}
                onPress={check}
              />
            </View>
          )
        }>
        <Stack.Screen options={{ title }} />

        <View style={styles.progressRow}>
          <View style={styles.flex}>
            <ProgressBar progress={(step + (result ? 1 : 0)) / questions.length} />
          </View>
          <AppText variant="muted">
            {step + 1}/{questions.length}
          </AppText>
        </View>

        <AppText variant="heading" style={styles.question}>
          {question.openQuestion}
        </AppText>

        <TextInput
          accessibilityLabel="Your answer"
          multiline
          editable={!checking && !result}
          maxLength={MAX_ANSWER_LENGTH}
          onChangeText={setAnswer}
          placeholder="Explain it like you would to a friend…"
          placeholderTextColor={colors.textSecondary}
          style={[
            styles.input,
            { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
          ]}
          textAlignVertical="top"
          value={answer}
        />

        {error && (
          <Card style={{ backgroundColor: colors.dangerSoft, borderColor: colors.danger }}>
            <AppText color={colors.danger}>{error}</AppText>
          </Card>
        )}

        {result && (
          <Card
            style={[
              styles.result,
              result.outcome === 'correct' && { backgroundColor: colors.successSoft },
            ]}>
            <AppText variant="label" color={outcomeColor(result.outcome, colors)}>
              {OUTCOME_TITLES[result.outcome]}
            </AppText>
            {result.feedback && <AppText>{result.feedback}</AppText>}
            {result.feedback && (
              <AppText variant="label" style={styles.modelLabel}>
                A good answer
              </AppText>
            )}
            <AppText>{result.modelAnswer}</AppText>
          </Card>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function outcomeColor(outcome: Outcome, colors: ReturnType<typeof useTheme>) {
  if (outcome === 'correct') return colors.success;
  if (outcome === 'partly') return colors.primary;
  if (outcome === 'wrong') return colors.danger;
  return colors.textSecondary;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: Spacing.sm },
  center: { textAlign: 'center' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.lg },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  question: { marginTop: Spacing.sm },
  input: {
    minHeight: 140,
    borderWidth: 1.5,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: 16,
    lineHeight: 23,
  },
  result: { gap: Spacing.xs },
  modelLabel: { marginTop: Spacing.sm },
  score: { alignItems: 'center', gap: Spacing.xs, paddingVertical: Spacing.lg },
  big: { fontSize: 56, fontWeight: '800', lineHeight: 64 },
  summary: { gap: Spacing.xs },
});

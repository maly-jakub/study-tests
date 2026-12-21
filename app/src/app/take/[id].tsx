import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ExplainMore } from '@/components/explain-more';
import { AppText, Button, Card, ProgressBar, Screen } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { examTimeLimitSec, formatDuration, mistakesToPractice, UNANSWERED } from '@/lib/scoring';
import { addAttempt, getTest } from '@/lib/storage';
import type { Mode, SavedTest } from '@/lib/types';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function TakeTestScreen() {
  const colors = useTheme();
  const params = useLocalSearchParams<{ id: string; mode?: Mode }>();
  const mode: Mode = params.mode === 'exam' || params.mode === 'mistakes' ? params.mode : 'practice';
  const isExam = mode === 'exam';

  const [test, setTest] = useState<SavedTest | null>(null);
  // Which of the test's questions are asked this time, in order.
  const [asked, setAsked] = useState<number[]>([]);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  // In practice, an answer is final once picked; in an exam you can change it until you move on.
  const [locked, setLocked] = useState<boolean[]>([]);
  const startedAt = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  const finishing = useRef(false);

  useEffect(() => {
    getTest(params.id).then((t) => {
      if (!t) return;
      setTest(t);
      setAsked(mode === 'mistakes' ? mistakesToPractice(t) : t.questions.map((_, i) => i));
      startedAt.current = Date.now();
    });
  }, [params.id, mode]);

  const timeLimitSec = isExam && test ? examTimeLimitSec(asked.length) : undefined;

  const finish = useCallback(
    async (finalAnswers: number[]) => {
      if (!test || finishing.current) return;
      finishing.current = true;
      await addAttempt(test.id, {
        mode,
        answers: asked.map((_, i) => finalAnswers[i] ?? UNANSWERED),
        questionIndexes: mode === 'mistakes' ? asked : undefined,
        durationSec: Math.round((Date.now() - startedAt.current) / 1000),
        timeLimitSec,
      });
      router.replace({ pathname: '/results/[id]', params: { id: test.id } });
    },
    [test, mode, asked, timeLimitSec],
  );

  // Exam clock: tick every second and hand in automatically when time is up.
  const remainingSec =
    timeLimitSec === undefined ? undefined : timeLimitSec - (now - startedAt.current) / 1000;
  useEffect(() => {
    if (!isExam || !test) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isExam, test]);
  useEffect(() => {
    if (remainingSec !== undefined && remainingSec <= 0) finish(answers);
  }, [remainingSec, answers, finish]);

  if (!test) return <Screen>{null}</Screen>;

  if (asked.length === 0) {
    return (
      <Screen footer={<Button title="Back" onPress={() => router.back()} />}>
        <Stack.Screen options={{ title: test.title }} />
        <Card>
          <AppText variant="heading">No mistakes to practice</AppText>
          <AppText variant="muted">You got everything right last time.</AppText>
        </Card>
      </Screen>
    );
  }

  const question = test.questions[asked[step]];
  const picked = answers[step];
  const hasPick = picked !== undefined;
  const showFeedback = !isExam && hasPick;
  const isLast = step === asked.length - 1;
  const gotItRight = picked === question.correctIndex;

  const pick = (option: number) => {
    if (locked[step]) return;
    setAnswers((current) => Object.assign([...current], { [step]: option }));
    if (!isExam) setLocked((current) => Object.assign([...current], { [step]: true }));
  };

  const next = () => {
    if (isLast) {
      finish(answers);
      return;
    }
    setStep(step + 1);
  };

  const nextTitle = !hasPick
    ? isExam
      ? isLast
        ? 'Hand in without answering'
        : 'Skip question'
      : 'Pick an answer'
    : isLast
      ? isExam
        ? 'Hand in'
        : 'See results'
      : 'Next question';

  const lowTime = remainingSec !== undefined && remainingSec < 60;

  return (
    <Screen
      footer={
        <View style={styles.footerRow}>
          {isExam && step > 0 && (
            <Button
              title="Back"
              variant="secondary"
              style={styles.backButton}
              onPress={() => setStep(step - 1)}
            />
          )}
          <Button
            title={nextTitle}
            onPress={next}
            disabled={!isExam && !hasPick}
            style={styles.flex}
          />
        </View>
      }>
      <Stack.Screen options={{ title: test.title }} />

      {mode !== 'practice' && (
        <View style={styles.modeRow}>
          <View style={[styles.modeBadge, { backgroundColor: colors.primarySoft }]}>
            <AppText variant="label" color={colors.primary}>
              {isExam ? 'Exam' : 'Mistakes only'}
            </AppText>
          </View>
          {remainingSec !== undefined && (
            <AppText
              style={[styles.clock, { color: lowTime ? colors.danger : colors.text }]}>
              {formatDuration(remainingSec)} left
            </AppText>
          )}
        </View>
      )}

      <View style={styles.progressRow}>
        <View style={styles.flex}>
          <ProgressBar progress={(step + (hasPick ? 1 : 0)) / asked.length} />
        </View>
        <AppText variant="muted">
          {step + 1}/{asked.length}
        </AppText>
      </View>

      {question.kind === 'understanding' && (
        <View style={[styles.kindBadge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppText variant="label" color={colors.textSecondary}>
            Understanding
          </AppText>
        </View>
      )}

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
          if (showFeedback && isCorrect) {
            border = colors.success;
            background = colors.successSoft;
            mark = '✓';
          } else if (showFeedback && isPicked) {
            border = colors.danger;
            background = colors.dangerSoft;
            mark = '✗';
          } else if (isExam && isPicked) {
            border = colors.primary;
            background = colors.primarySoft;
          }
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityState={{ disabled: locked[step], selected: isPicked }}
              disabled={locked[step]}
              onPress={() => pick(i)}
              style={({ pressed }) => [
                styles.option,
                { borderColor: border, backgroundColor: background },
                pressed && { backgroundColor: colors.surface },
                showFeedback && !isCorrect && !isPicked && { opacity: 0.55 },
              ]}>
              <View
                style={[
                  styles.letter,
                  isExam && isPicked
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text
                  style={[
                    styles.letterText,
                    { color: isExam && isPicked ? colors.onPrimary : colors.textSecondary },
                  ]}>
                  {LETTERS[i]}
                </Text>
              </View>
              <AppText style={styles.flex}>{option}</AppText>
              {mark ? (
                <Text style={[styles.mark, { color: isCorrect ? colors.success : colors.danger }]}>
                  {mark}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {showFeedback && (
        <Card style={{ backgroundColor: gotItRight ? colors.successSoft : colors.surface }}>
          <AppText variant="label" color={gotItRight ? colors.success : colors.danger}>
            {gotItRight ? 'Correct' : 'Not quite'}
          </AppText>
          <AppText style={styles.explanation}>{question.explanation}</AppText>
          {!gotItRight && (
            <ExplainMore
              key={step}
              testId={test.id}
              questionIndex={asked[step]}
              question={question}
              pickedIndex={picked}
            />
          )}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footerRow: { flexDirection: 'row', gap: Spacing.sm },
  backButton: { paddingHorizontal: Spacing.lg },
  modeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modeBadge: { borderRadius: Radius.sm, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs },
  clock: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  kindBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    marginTop: Spacing.sm,
    marginBottom: -Spacing.xs,
  },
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

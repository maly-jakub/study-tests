import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ScoreChart } from '@/components/score-chart';
import { AppText, Button, Card, Screen, StatRow, StatTile } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  bestScore,
  examTimeLimitSec,
  formatDuration,
  fullAttempts,
  lastAttempt,
  mistakesToPractice,
} from '@/lib/scoring';
import { deleteTest, getTest } from '@/lib/storage';
import type { Focus, Mode, SavedTest } from '@/lib/types';

const FOCUS_NAMES: Record<Focus, string> = {
  facts: 'facts',
  understanding: 'understanding',
  mix: 'facts + understanding',
};

const MODE_NAMES: Record<Mode, string> = {
  practice: 'Practice',
  exam: 'Exam',
  mistakes: 'Mistakes',
};

export default function TestOverviewScreen() {
  const colors = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [test, setTest] = useState<SavedTest | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  // Reload when coming back from a finished test.
  useFocusEffect(
    useCallback(() => {
      getTest(id).then((t) => {
        setTest(t ?? null);
        setSelected(null);
      });
    }, [id]),
  );

  if (!test) return <Screen>{null}</Screen>;

  const total = test.questions.length;
  const full = fullAttempts(test).slice(-10);
  const best = bestScore(test);
  const latest = lastAttempt(test);
  const mistakes = mistakesToPractice(test);
  const shown = selected ?? full.length - 1;
  const shownAttempt = full[shown];

  const start = (mode: Mode) =>
    router.push({ pathname: '/take/[id]', params: { id: test.id, mode } });

  const confirmDelete = () => {
    const remove = () => deleteTest(test.id).then(() => router.dismissTo('/'));
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete "${test.title}"?`)) remove();
      return;
    }
    Alert.alert('Delete test?', `"${test.title}" will be removed from this phone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: remove },
    ]);
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <Button title="Start practice" onPress={() => start('practice')} />
          <View style={styles.row}>
            <Button
              title={`Exam · ${formatDuration(examTimeLimitSec(total))}`}
              variant="secondary"
              style={styles.flex}
              onPress={() => start('exam')}
            />
            {mistakes.length > 0 && (
              <Button
                title={`Mistakes (${mistakes.length})`}
                variant="secondary"
                style={styles.flex}
                onPress={() => start('mistakes')}
              />
            )}
          </View>
        </View>
      }>
      <Stack.Screen options={{ title: '' }} />
      <View style={styles.header}>
        <AppText variant="title">{test.title}</AppText>
        <AppText variant="muted">
          {total} questions · {test.difficulty}
          {test.focus ? ` · ${FOCUS_NAMES[test.focus]}` : ''} · made {formatDate(test.createdAt)}
        </AppText>
      </View>

      <StatRow>
        <StatTile label="Best score" value={best === null ? '–' : `${best}/${total}`} />
        <StatTile
          label="Last score"
          value={latest ? `${latest.score}/${latest.answers.length}` : '–'}
        />
        <StatTile label="Attempts" value={String(test.attempts.length)} />
      </StatRow>

      {full.length > 0 ? (
        <Card style={styles.chartCard}>
          <AppText variant="label">Your scores</AppText>
          <ScoreChart
            points={full.map((a) => ({ score: a.score, total }))}
            selected={shown}
            onSelect={setSelected}
          />
          {shownAttempt && (
            <AppText variant="muted">
              Attempt {shown + 1} · {MODE_NAMES[shownAttempt.mode ?? 'practice']} ·{' '}
              {Math.round((shownAttempt.score / total) * 100)}% · {formatDate(shownAttempt.date)}
              {shownAttempt.durationSec !== undefined
                ? ` · ${formatDuration(shownAttempt.durationSec)}`
                : ''}
            </AppText>
          )}
        </Card>
      ) : (
        <Card>
          <AppText variant="muted" style={styles.center}>
            Take the test to see your scores here. Practice shows the answer after each question;
            Exam is timed (1 minute per question) and shows results at the end.
          </AppText>
        </Card>
      )}

      <Card
        style={styles.explain}
        onPress={() => router.push({ pathname: '/explain/[id]', params: { id: test.id } })}>
        <AppText variant="heading">Explain in your own words</AppText>
        <AppText variant="muted">
          Write the answers yourself. The AI checks if you understood and tells you what&apos;s
          missing.
        </AppText>
      </Card>

      <Pressable accessibilityRole="button" onPress={confirmDelete} style={styles.delete} hitSlop={8}>
        <AppText variant="muted" color={colors.danger}>
          Delete this test
        </AppText>
      </Pressable>
    </Screen>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const styles = StyleSheet.create({
  header: { gap: Spacing.xs, marginBottom: Spacing.xs },
  footer: { gap: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1, paddingHorizontal: Spacing.sm },
  chartCard: { gap: Spacing.md },
  center: { textAlign: 'center' },
  explain: { gap: Spacing.xs },
  delete: { alignSelf: 'center', padding: Spacing.sm, marginTop: Spacing.sm },
});

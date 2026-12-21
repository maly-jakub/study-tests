import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen, Segmented } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CancelledError, createTest } from '@/lib/api';
import { MAX_FILES, pickImages, pickPdfs, type PickedFile } from '@/lib/files';
import { saveTest } from '@/lib/storage';
import type { Difficulty, Focus } from '@/lib/types';

const QUESTION_COUNTS = [5, 10, 15, 20];

const FOCUS_HINTS: Record<Focus, string> = {
  facts: 'Definitions, names, dates and numbers from your material.',
  understanding: 'Why and how things happen, what changes if…, and using ideas in new situations.',
  mix: 'About half facts, half understanding.',
};

// What the loading screen says, by seconds waited. It's a rough guide: the
// server doesn't report progress, but this tells people it hasn't frozen.
const STEPS: { after: number; text: string }[] = [
  { after: 0, text: 'Uploading your material…' },
  { after: 4, text: 'Reading your notes…' },
  { after: 15, text: 'Writing questions…' },
  { after: 40, text: 'Checking the answers…' },
  { after: 70, text: 'Almost there…' },
];

export default function NewTestScreen() {
  const colors = useTheme();
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [questionCount, setQuestionCount] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [focus, setFocus] = useState<Focus>('mix');
  const [busy, setBusy] = useState<'picking' | 'making' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const remaining = MAX_FILES - files.length;
  const cancelRef = useRef<AbortController | null>(null);
  const [waited, setWaited] = useState(0);

  useEffect(() => {
    if (busy !== 'making') return;
    const started = Date.now();
    setWaited(0);
    const timer = setInterval(() => setWaited(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  const add = async (pick: () => Promise<PickedFile[]>) => {
    setError(null);
    setBusy('picking');
    try {
      const picked = await pick();
      setFiles((current) => [...current, ...picked].slice(0, MAX_FILES));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add that file.');
    } finally {
      setBusy(null);
    }
  };

  const make = async () => {
    setError(null);
    setBusy('making');
    const cancel = new AbortController();
    cancelRef.current = cancel;
    try {
      const quiz = await createTest(files, { questionCount, difficulty, focus }, cancel.signal);
      const test = await saveTest(quiz, { difficulty, focus });
      router.replace({ pathname: '/tests/[id]', params: { id: test.id } });
    } catch (e) {
      if (!(e instanceof CancelledError)) {
        setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      }
      setBusy(null);
    }
  };

  if (busy === 'making') {
    const current = STEPS.filter((s) => waited >= s.after).pop() ?? STEPS[0];
    return (
      <Screen
        scroll={false}
        footer={
          <Button title="Cancel" variant="secondary" onPress={() => cancelRef.current?.abort()} />
        }>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <AppText variant="heading" style={styles.center}>
            {current.text}
          </AppText>
          <AppText variant="muted" style={styles.center}>
            Making {questionCount} questions from {files.length}{' '}
            {files.length === 1 ? 'file' : 'files'}. This usually takes under a minute.
          </AppText>
          <AppText variant="muted" style={styles.timer}>
            {waited}s
          </AppText>
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <Button
          title={files.length === 0 ? 'Add your material first' : 'Make my test'}
          onPress={make}
          disabled={files.length === 0 || busy !== null}
        />
      }>
      <View style={styles.sectionHeader}>
        <AppText variant="label">Your material</AppText>
        <AppText variant="muted">
          {files.length} / {MAX_FILES}
        </AppText>
      </View>

      <View style={styles.addRow}>
        {Platform.OS !== 'web' && (
          <Button
            title="Camera"
            variant="secondary"
            style={styles.flex}
            disabled={remaining === 0 || busy !== null}
            onPress={() => add(() => pickImages('camera', remaining))}
          />
        )}
        <Button
          title="Photos"
          variant="secondary"
          style={styles.flex}
          disabled={remaining === 0 || busy !== null}
          onPress={() => add(() => pickImages('library', remaining))}
        />
        <Button
          title="PDF"
          variant="secondary"
          style={styles.flex}
          disabled={remaining === 0 || busy !== null}
          onPress={() => add(() => pickPdfs(remaining))}
        />
      </View>

      {files.length === 0 ? (
        <Card>
          <AppText variant="muted" style={styles.center}>
            Add photos of your notes or textbook, or a PDF. The test will only ask about what's in
            them.
          </AppText>
        </Card>
      ) : (
        <View style={styles.grid}>
          {files.map((file) => (
            <View key={file.id} style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {file.kind === 'image' ? (
                <Image source={{ uri: file.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              ) : (
                <View style={styles.pdf}>
                  <AppText variant="heading" color={colors.danger}>
                    PDF
                  </AppText>
                  <AppText variant="muted" numberOfLines={2} style={styles.center}>
                    {file.name}
                  </AppText>
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${file.name}`}
                hitSlop={8}
                onPress={() => setFiles((current) => current.filter((f) => f.id !== file.id))}
                style={[styles.remove, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <AppText variant="muted" color={colors.text}>
                  ✕
                </AppText>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <AppText variant="label" style={styles.sectionGap}>
        Questions
      </AppText>
      <Segmented
        label="Number of questions"
        options={QUESTION_COUNTS.map((n) => ({ value: n, label: String(n) }))}
        value={questionCount}
        onChange={setQuestionCount}
      />

      <AppText variant="label" style={styles.sectionGap}>
        Question type
      </AppText>
      <Segmented
        label="Question type"
        options={[
          { value: 'facts', label: 'Facts' },
          { value: 'understanding', label: 'Understanding' },
          { value: 'mix', label: 'Mix' },
        ]}
        value={focus}
        onChange={setFocus}
      />
      <AppText variant="muted">{FOCUS_HINTS[focus]}</AppText>

      <AppText variant="label" style={styles.sectionGap}>
        Difficulty
      </AppText>
      <Segmented
        label="Difficulty"
        options={[
          { value: 'easy', label: 'Easy' },
          { value: 'medium', label: 'Medium' },
          { value: 'hard', label: 'Hard' },
        ]}
        value={difficulty}
        onChange={setDifficulty}
      />

      {error && (
        <Card style={{ backgroundColor: colors.dangerSoft, borderColor: colors.danger }}>
          <AppText color={colors.danger}>{error}</AppText>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.lg },
  center: { textAlign: 'center' },
  timer: { fontVariant: ['tabular-nums'] },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionGap: { marginTop: Spacing.sm },
  addRow: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1, paddingHorizontal: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  tile: {
    width: '31.5%',
    aspectRatio: 3 / 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  pdf: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.sm, gap: Spacing.xs },
  remove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

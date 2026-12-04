import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { bestScore, deleteTest, listTests } from '@/lib/storage';
import type { SavedTest } from '@/lib/types';

export default function HomeScreen() {
  const colors = useTheme();
  const [tests, setTests] = useState<SavedTest[] | null>(null);

  const reload = useCallback(() => {
    listTests().then(setTests);
  }, []);

  // Reload every time we come back here, e.g. after finishing a test.
  useFocusEffect(reload);

  const confirmDelete = (test: SavedTest) => {
    const remove = () => deleteTest(test.id).then(reload);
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
    <Screen footer={<Button title="＋  New test" onPress={() => router.push('/new')} />}>
      {tests === null ? null : tests.length === 0 ? (
        <View style={styles.empty}>
          <AppText variant="heading" style={styles.center}>
            No tests yet
          </AppText>
          <AppText variant="muted" style={styles.center}>
            Take photos of your notes or add a PDF, and you'll get a practice test made from exactly
            that material.
          </AppText>
        </View>
      ) : (
        <>
          <AppText variant="label">Your tests</AppText>
          {tests.map((test) => {
            const best = bestScore(test);
            const total = test.questions.length;
            return (
              <Card
                key={test.id}
                onPress={() => router.push({ pathname: '/test/[id]', params: { id: test.id } })}
                onLongPress={() => confirmDelete(test)}>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <AppText variant="heading" numberOfLines={2}>
                      {test.title}
                    </AppText>
                    <AppText variant="muted">
                      {total} questions · {test.difficulty} · {formatDate(test.createdAt)}
                    </AppText>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: best === null ? colors.background : colors.primarySoft },
                    ]}>
                    <AppText variant="muted" color={best === null ? colors.textSecondary : colors.primary}>
                      {best === null ? 'New' : `Best ${best}/${total}`}
                    </AppText>
                  </View>
                </View>
              </Card>
            );
          })}
          <AppText variant="muted" style={styles.center}>
            Tap a test to take it again. {Platform.OS === 'web' ? 'Long-click' : 'Long-press'} to delete.
          </AppText>
        </>
      )}
    </Screen>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const styles = StyleSheet.create({
  empty: { flex: 1, justifyContent: 'center', gap: Spacing.sm, paddingVertical: Spacing.xl * 2, paddingHorizontal: Spacing.md },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1, gap: Spacing.xs },
  badge: { borderRadius: Radius.sm, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs },
});

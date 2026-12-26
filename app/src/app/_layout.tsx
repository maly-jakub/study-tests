import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

export default function RootLayout() {
  const scheme = useColorScheme();
  const colors = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.background,
          text: colors.text,
          border: colors.border,
        },
      }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="index" options={{ title: 'Study Tests' }} />
        <Stack.Screen name="new" options={{ title: 'New test' }} />
        <Stack.Screen name="tests/[id]" options={{ title: '' }} />
        <Stack.Screen name="take/[id]" options={{ title: '' }} />
        <Stack.Screen name="explain/[id]" options={{ title: '' }} />
        <Stack.Screen name="results/[id]" options={{ title: 'Results', headerBackVisible: false, headerLeft: () => null, gestureEnabled: false }} />
      </Stack>
    </ThemeProvider>
  );
}

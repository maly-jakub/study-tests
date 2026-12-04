import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { PickedFile } from '@/lib/files';
import type { Difficulty, Quiz } from '@/lib/types';

/**
 * Where the server is. Set EXPO_PUBLIC_API_URL in app/.env to choose.
 * Otherwise, while developing, we use the computer that runs `npx expo start`,
 * because that's normally where the server runs too (port 3000).
 */
export function apiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host || 'localhost'}:3000`;
}

export async function createTest(
  files: PickedFile[],
  settings: { questionCount: number; difficulty: Difficulty },
): Promise<Quiz> {
  const form = new FormData();
  for (const file of files) {
    if (Platform.OS === 'web') {
      const blob = await (await fetch(file.uri)).blob();
      form.append('files', new Blob([blob], { type: file.mimeType }), file.name);
    } else {
      // React Native's FormData uploads a file from { uri, name, type }.
      form.append('files', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
    }
  }
  form.append('questionCount', String(settings.questionCount));
  form.append('difficulty', settings.difficulty);

  let response: Response;
  try {
    response = await fetch(`${apiUrl()}/api/tests`, { method: 'POST', body: form });
  } catch {
    throw new Error(
      "Couldn't reach the server. Check that it's running and your phone is on the same Wi-Fi.",
    );
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error ?? 'Something went wrong. Try again.');
  }
  return body as Quiz;
}

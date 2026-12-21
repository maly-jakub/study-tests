import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { PickedFile } from '@/lib/files';
import type { Difficulty, Focus, Question, Quiz } from '@/lib/types';

/** Give up if the server hasn't answered in this long (a sleeping free server + the AI). */
const TIMEOUT_MS = 150_000;

/** Thrown when the user pressed Cancel. Not an error to show. */
export class CancelledError extends Error {}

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
  settings: { questionCount: number; difficulty: Difficulty; focus: Focus },
  cancel?: AbortSignal,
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
  form.append('focus', settings.focus);

  // One controller for both reasons to stop: the user's Cancel and our timeout.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);
  const onCancel = () => controller.abort();
  cancel?.addEventListener('abort', onCancel);

  try {
    let response: Response;
    try {
      response = await fetch(`${apiUrl()}/api/tests`, {
        method: 'POST',
        body: form,
        signal: controller.signal,
      });
    } catch {
      if (cancel?.aborted) throw new CancelledError();
      if (timedOut) {
        throw new Error('The server took too long to answer. Try again, maybe with fewer files.');
      }
      throw new Error(
        "Couldn't reach the server. Check your internet connection, or that the server is running.",
      );
    }

    const body = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(body?.error ?? 'Something went wrong. Try again.');
    }
    return body as Quiz;
  } finally {
    clearTimeout(timer);
    cancel?.removeEventListener('abort', onCancel);
  }
}

/** Asks the server for a longer explanation of a question the student got wrong. */
export async function explainAnswer(question: Question, pickedIndex: number): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60_000);
  try {
    let response: Response;
    try {
      response = await fetch(`${apiUrl()}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: question.question,
          options: question.options,
          correctIndex: question.correctIndex,
          pickedIndex,
          explanation: question.explanation,
        }),
        signal: controller.signal,
      });
    } catch {
      throw new Error("Couldn't reach the server. Check your internet connection and try again.");
    }
    const body = await response.json().catch(() => null);
    if (!response.ok || typeof body?.explanation !== 'string') {
      throw new Error(body?.error ?? 'Something went wrong. Try again.');
    }
    return body.explanation;
  } finally {
    clearTimeout(timer);
  }
}

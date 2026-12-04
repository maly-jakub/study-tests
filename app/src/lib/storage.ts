import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Difficulty, Quiz, SavedTest } from '@/lib/types';

// All saved tests live on the phone under one key, as a JSON list.
const KEY = 'savedTests.v1';

async function readAll(): Promise<SavedTest[]> {
  const json = await AsyncStorage.getItem(KEY);
  return json ? (JSON.parse(json) as SavedTest[]) : [];
}

async function writeAll(tests: SavedTest[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(tests));
}

export async function listTests(): Promise<SavedTest[]> {
  const tests = await readAll();
  return tests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getTest(id: string): Promise<SavedTest | undefined> {
  return (await readAll()).find((t) => t.id === id);
}

export async function saveTest(quiz: Quiz, difficulty: Difficulty): Promise<SavedTest> {
  const test: SavedTest = {
    ...quiz,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    difficulty,
    attempts: [],
  };
  await writeAll([...(await readAll()), test]);
  return test;
}

export async function addAttempt(id: string, answers: number[]): Promise<void> {
  const tests = await readAll();
  const test = tests.find((t) => t.id === id);
  if (!test) return;
  const score = answers.filter((a, i) => a === test.questions[i].correctIndex).length;
  test.attempts.push({ date: new Date().toISOString(), answers, score });
  await writeAll(tests);
}

export async function deleteTest(id: string): Promise<void> {
  await writeAll((await readAll()).filter((t) => t.id !== id));
}

export function bestScore(test: SavedTest): number | null {
  if (test.attempts.length === 0) return null;
  return Math.max(...test.attempts.map((a) => a.score));
}

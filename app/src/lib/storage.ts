import AsyncStorage from '@react-native-async-storage/async-storage';

import { scoreAnswers } from '@/lib/scoring';
import type { Attempt, Difficulty, Focus, Quiz, SavedTest } from '@/lib/types';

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

export async function saveTest(
  quiz: Quiz,
  settings: { difficulty: Difficulty; focus: Focus },
): Promise<SavedTest> {
  const test: SavedTest = {
    ...quiz,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    difficulty: settings.difficulty,
    focus: settings.focus,
    attempts: [],
  };
  await writeAll([...(await readAll()), test]);
  return test;
}

export async function addAttempt(
  id: string,
  attempt: Omit<Attempt, 'date' | 'score'>,
): Promise<void> {
  const tests = await readAll();
  const test = tests.find((t) => t.id === id);
  if (!test) return;
  const asked = attempt.questionIndexes ?? test.questions.map((_, i) => i);
  test.attempts.push({
    ...attempt,
    date: new Date().toISOString(),
    score: scoreAnswers(test, asked, attempt.answers),
  });
  await writeAll(tests);
}

export async function deleteTest(id: string): Promise<void> {
  await writeAll((await readAll()).filter((t) => t.id !== id));
}

/** Saves an "Explain more" answer on the question so it's there next time. */
export async function saveMoreExplanation(
  id: string,
  questionIndex: number,
  pickedIndex: number,
  text: string,
): Promise<void> {
  const tests = await readAll();
  const question = tests.find((t) => t.id === id)?.questions[questionIndex];
  if (!question) return;
  question.moreExplanations = { ...question.moreExplanations, [pickedIndex]: text };
  await writeAll(tests);
}

/** Saves the open versions of some questions: { questionIndex: open question }. */
export async function saveOpenQuestions(id: string, open: Record<number, string>): Promise<void> {
  const tests = await readAll();
  const test = tests.find((t) => t.id === id);
  if (!test) return;
  for (const [index, text] of Object.entries(open)) {
    const question = test.questions[Number(index)];
    if (question) question.openQuestion = text;
  }
  await writeAll(tests);
}

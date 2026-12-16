import { describe, expect, it } from 'vitest';

import {
  bestScore,
  examTimeLimitSec,
  formatDuration,
  mistakesToPractice,
  overallStats,
  scoreAnswers,
  UNANSWERED,
  wrongQuestionIndexes,
} from '@/lib/scoring';
import type { Attempt, SavedTest } from '@/lib/types';

const q = (correctIndex: number) => ({
  question: 'Q',
  options: ['a', 'b', 'c', 'd'] as [string, string, string, string],
  correctIndex,
  explanation: '',
});

const makeTest = (attempts: Attempt[] = []): SavedTest => ({
  id: 't1',
  title: 'Cells',
  createdAt: '2026-12-01T10:00:00.000Z',
  difficulty: 'medium',
  questions: [q(0), q(1), q(2), q(3)],
  attempts,
});

const attempt = (answers: number[], extra: Partial<Attempt> = {}): Attempt => ({
  date: '2026-12-02T10:00:00.000Z',
  answers,
  score: 0,
  ...extra,
});

describe('scoring', () => {
  it('scores only the questions that were asked', () => {
    const test = makeTest();
    expect(scoreAnswers(test, [0, 1, 2, 3], [0, 1, 0, UNANSWERED])).toBe(2);
    expect(scoreAnswers(test, [1, 3], [1, 3])).toBe(2);
  });

  it('finds wrong and unanswered questions as test indexes', () => {
    const test = makeTest();
    expect(wrongQuestionIndexes(test, attempt([0, 0, 2, UNANSWERED]))).toEqual([1, 3]);
    // A mistakes-only attempt that asked questions 1 and 3 and got 3 wrong again.
    expect(wrongQuestionIndexes(test, attempt([1, 0], { questionIndexes: [1, 3] }))).toEqual([3]);
  });

  it('practices the mistakes of the latest attempt, so you can repeat until none are left', () => {
    const test = makeTest([
      attempt([0, 0, 0, 0], { score: 1 }),
      attempt([1, 0, 0], { questionIndexes: [1, 2, 3], score: 1 }),
    ]);
    expect(mistakesToPractice(test)).toEqual([2, 3]);
    expect(mistakesToPractice(makeTest())).toEqual([]);
  });

  it('counts only full attempts for the best score and the average', () => {
    const test = makeTest([
      attempt([0, 1, 0, 0], { score: 2 }),
      attempt([1, 2, 3], { questionIndexes: [1, 2, 3], score: 3 }),
      attempt([0, 1, 2, 0], { score: 3, mode: 'exam' }),
    ]);
    expect(bestScore(test)).toBe(3);
    expect(bestScore(makeTest())).toBeNull();
    expect(overallStats([test, makeTest()])).toEqual({
      testsTaken: 1,
      attempts: 3,
      averagePercent: 63, // (50% + 75%) / 2, rounded
    });
    expect(overallStats([]).averagePercent).toBeNull();
  });

  it('gives exams a minute per question and formats times', () => {
    expect(examTimeLimitSec(10)).toBe(600);
    expect(formatDuration(125)).toBe('2:05');
    expect(formatDuration(-3)).toBe('0:00');
  });
});

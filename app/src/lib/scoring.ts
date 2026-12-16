// Scoring and stats. Plain functions with no React Native imports, so they
// can be unit tested (see scoring.test.ts).
import type { Attempt, SavedTest } from '@/lib/types';

export const UNANSWERED = -1;

/** Exam mode gives one minute per question. */
export const SECONDS_PER_EXAM_QUESTION = 60;

export function examTimeLimitSec(questionCount: number): number {
  return questionCount * SECONDS_PER_EXAM_QUESTION;
}

/** The indexes of the questions an attempt asked, in order. */
export function attemptQuestionIndexes(test: SavedTest, attempt: Attempt): number[] {
  return attempt.questionIndexes ?? test.questions.map((_, i) => i);
}

export function scoreAnswers(test: SavedTest, questionIndexes: number[], answers: number[]): number {
  return questionIndexes.filter((q, i) => answers[i] === test.questions[q].correctIndex).length;
}

/** The test's question indexes that the attempt got wrong or left unanswered. */
export function wrongQuestionIndexes(test: SavedTest, attempt: Attempt): number[] {
  return attemptQuestionIndexes(test, attempt).filter(
    (q, i) => attempt.answers[i] !== test.questions[q].correctIndex,
  );
}

/** A full attempt asked every question (practice or exam), so it counts for scores. */
export function isFullAttempt(attempt: Attempt): boolean {
  return attempt.questionIndexes === undefined;
}

export function fullAttempts(test: SavedTest): Attempt[] {
  return test.attempts.filter(isFullAttempt);
}

export function bestScore(test: SavedTest): number | null {
  const full = fullAttempts(test);
  return full.length === 0 ? null : Math.max(...full.map((a) => a.score));
}

export function lastAttempt(test: SavedTest): Attempt | undefined {
  return test.attempts[test.attempts.length - 1];
}

/** What "Practice mistakes" asks: the questions missed in the latest attempt. */
export function mistakesToPractice(test: SavedTest): number[] {
  const last = lastAttempt(test);
  return last ? wrongQuestionIndexes(test, last) : [];
}

export interface OverallStats {
  testsTaken: number;
  attempts: number;
  /** Average score of full attempts, 0-100, or null if none yet. */
  averagePercent: number | null;
}

export function overallStats(tests: SavedTest[]): OverallStats {
  const percents = tests.flatMap((t) =>
    fullAttempts(t).map((a) => (a.score / t.questions.length) * 100),
  );
  return {
    testsTaken: tests.filter((t) => t.attempts.length > 0).length,
    attempts: tests.reduce((sum, t) => sum + t.attempts.length, 0),
    averagePercent:
      percents.length === 0 ? null : Math.round(percents.reduce((a, b) => a + b, 0) / percents.length),
  };
}

/** 125 -> "2:05" */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

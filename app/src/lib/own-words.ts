import type { Question } from '@/lib/types';

/** How many questions one round of "Explain in your own words" asks. */
export const OWN_WORDS_QUESTIONS = 5;

/** The longest answer the server accepts. */
export const MAX_ANSWER_LENGTH = 2000;

/**
 * Picks which questions to explain: understanding questions first, because
 * there's more to explain in them, then facts. Random within each group, so
 * another round isn't always the same.
 */
export function pickOwnWordsQuestions(
  questions: Question[],
  count: number = OWN_WORDS_QUESTIONS,
  random: () => number = Math.random,
): number[] {
  return questions
    .map((q, index) => ({ index, group: q.kind === 'understanding' ? 0 : 1, order: random() }))
    .sort((a, b) => a.group - b.group || a.order - b.order)
    .slice(0, count)
    .map((q) => q.index);
}

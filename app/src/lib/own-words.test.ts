import { describe, expect, it } from 'vitest';

import { pickOwnWordsQuestions } from '@/lib/own-words';
import type { Question, QuestionKind } from '@/lib/types';

const q = (kind?: QuestionKind): Question => ({
  question: 'Q',
  options: ['a', 'b', 'c', 'd'],
  correctIndex: 0,
  explanation: '',
  kind,
});

describe('pickOwnWordsQuestions', () => {
  it('takes understanding questions first, then fills up with facts', () => {
    const picked = pickOwnWordsQuestions([q('fact'), q('understanding'), q(), q('understanding')], 3);
    expect(picked.slice(0, 2).sort()).toEqual([1, 3]);
    expect([0, 2]).toContain(picked[2]);
  });

  it('never repeats a question or picks more than there are', () => {
    const picked = pickOwnWordsQuestions([q(), q(), q()], 5);
    expect([...picked].sort()).toEqual([0, 1, 2]);
  });

  it('mixes the order between rounds', () => {
    const values = [0.9, 0.1, 0.5];
    const picked = pickOwnWordsQuestions([q(), q(), q()], 3, () => values.shift()!);
    expect(picked).toEqual([1, 2, 0]);
  });
});

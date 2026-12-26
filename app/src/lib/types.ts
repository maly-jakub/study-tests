// These match what the server sends back from POST /api/tests.

export type Difficulty = 'easy' | 'medium' | 'hard';

/** What the questions should check: remembering facts, understanding, or both. */
export type Focus = 'facts' | 'understanding' | 'mix';

/** fact = stated directly in the material; understanding = needs reasoning with it. */
export type QuestionKind = 'fact' | 'understanding';

export interface Question {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  /** Missing on tests made before question types existed. */
  kind?: QuestionKind;
  /**
   * Longer explanations from "Explain more", saved so they load instantly next
   * time. Keyed by the option the student picked ("-1" = no answer).
   */
  moreExplanations?: Record<string, string>;
  /** This question as an open one, for "Explain in your own words". Made on first use. */
  openQuestion?: string;
}

export interface Quiz {
  title: string;
  questions: Question[];
}

/**
 * How a test is taken:
 * - practice: every question, right/wrong shown after each answer
 * - exam: every question, timed, results only at the end
 * - mistakes: only the questions you got wrong last time, with feedback
 */
export type Mode = 'practice' | 'exam' | 'mistakes';

/** One time someone took the test. */
export interface Attempt {
  date: string;
  /** answers[i] is the option picked for the i-th question asked, or -1 if none. */
  answers: number[];
  score: number;
  /** Missing on attempts saved before modes existed: those were practice. */
  mode?: Mode;
  /** Which questions were asked (indexes into the test). Missing = all of them. */
  questionIndexes?: number[];
  durationSec?: number;
  timeLimitSec?: number;
}

/** A test saved on the phone. */
export interface SavedTest extends Quiz {
  id: string;
  createdAt: string;
  difficulty: Difficulty;
  /** Missing on tests made before question types existed. */
  focus?: Focus;
  attempts: Attempt[];
}

/** What the server says about an answer written in the student's own words. */
export interface Grade {
  verdict: 'correct' | 'partly' | 'wrong';
  feedback: string;
  modelAnswer: string;
}

// These match what the server sends back from POST /api/tests.

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Question {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface Quiz {
  title: string;
  questions: Question[];
}

/** One time someone took the test. answers[i] is the option they picked for question i. */
export interface Attempt {
  date: string;
  answers: number[];
  score: number;
}

/** A test saved on the phone. */
export interface SavedTest extends Quiz {
  id: string;
  createdAt: string;
  difficulty: Difficulty;
  attempts: Attempt[];
}

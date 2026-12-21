import { z } from "zod";

// What we ask the AI to return. Kept simple on purpose: the AI's structured
// output only supports basic JSON Schema, so stricter rules (exactly 4
// options, index in range) are checked afterwards in normalizeQuiz().
export const RawQuizSchema = z.object({
  title: z.string(),
  questions: z.array(
    z.object({
      question: z.string(),
      options: z.array(z.string()),
      correctIndex: z.number().int(),
      explanation: z.string(),
      kind: z.string().optional(),
    }),
  ),
});
export type RawQuiz = z.infer<typeof RawQuizSchema>;

export type Difficulty = "easy" | "medium" | "hard";
export const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

/** What the questions should check: remembering facts, understanding, or both. */
export type Focus = "facts" | "understanding" | "mix";
export const FOCUSES: Focus[] = ["facts", "understanding", "mix"];

/** fact = stated directly in the material; understanding = needs reasoning with it. */
export type QuestionKind = "fact" | "understanding";

export interface Question {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  kind: QuestionKind;
}

export interface Quiz {
  title: string;
  questions: Question[];
}

export class QuizError extends Error {
  constructor(
    message: string,
    readonly status: number = 500,
  ) {
    super(message);
  }
}

/**
 * Throws away broken questions, keeps at most `maxQuestions`, and shuffles
 * the answer options so the right answer isn't always in the same spot.
 */
export function normalizeQuiz(
  raw: RawQuiz,
  maxQuestions: number,
  random: () => number = Math.random,
): Quiz {
  const valid = raw.questions.filter((q) => {
    const options = q.options.map((o) => o.trim());
    return (
      q.question.trim() !== "" &&
      options.length === 4 &&
      options.every((o) => o !== "") &&
      new Set(options.map((o) => o.toLowerCase())).size === 4 &&
      Number.isInteger(q.correctIndex) &&
      q.correctIndex >= 0 &&
      q.correctIndex < 4
    );
  });

  if (valid.length === 0) {
    throw new QuizError(
      "Couldn't find enough readable study material in these files. Try sharper photos with good light, or add more pages.",
      422,
    );
  }

  const questions = valid.slice(0, maxQuestions).map((q): Question => {
    const correct = q.options[q.correctIndex].trim();
    const options = shuffle(
      q.options.map((o) => o.trim()),
      random,
    ) as Question["options"];
    return {
      question: q.question.trim(),
      options,
      correctIndex: options.indexOf(correct),
      explanation: q.explanation.trim(),
      kind: q.kind === "understanding" ? "understanding" : "fact",
    };
  });

  return { title: raw.title.trim() || "Practice test", questions };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

import { GoogleGenAI } from "@google/genai";
import { askGemini, DEFAULT_MODEL } from "./gemini.js";
import { buildUserContent, SYSTEM_PROMPT, type UploadedFile } from "./prompt.js";
import {
  normalizeQuiz,
  QuizError,
  RawQuizSchema,
  type Difficulty,
  type Focus,
  type Quiz,
} from "./quiz.js";

export interface GenerateOptions {
  questionCount: number;
  difficulty: Difficulty;
  focus: Focus;
}

export type GenerateQuiz = (files: UploadedFile[], options: GenerateOptions) => Promise<Quiz>;

// The shape of the JSON we want back. Gemini is forced to follow it.
const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "Short title naming the topic" },
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
          correctIndex: { type: "integer", minimum: 0, maximum: 3 },
          explanation: { type: "string" },
          kind: { type: "string", enum: ["fact", "understanding"] },
        },
        required: ["question", "options", "correctIndex", "explanation", "kind"],
      },
    },
  },
  required: ["title", "questions"],
};

/** Sends the uploaded material to Gemini and turns its answer into a Quiz. */
export function createGeminiGenerator(
  ai: GoogleGenAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }),
  model: string = process.env.GEMINI_MODEL || DEFAULT_MODEL,
): GenerateQuiz {
  return async (files, { questionCount, difficulty, focus }) => {
    const parts = buildUserContent(files, questionCount, difficulty, focus);

    const json = await askGemini(ai, model, {
      systemInstruction: SYSTEM_PROMPT,
      parts,
      schema: RESPONSE_SCHEMA,
      blockedMessage: "The AI wouldn't make a test from this material.",
    });
    const parsed = RawQuizSchema.safeParse(json);
    if (!parsed.success) {
      throw new QuizError("The AI's answer couldn't be read. Try again.", 502);
    }
    return normalizeQuiz(parsed.data, questionCount);
  };
}

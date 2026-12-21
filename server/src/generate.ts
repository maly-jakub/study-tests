import { ApiError, FinishReason, GoogleGenAI } from "@google/genai";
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

/** Which Gemini model to use. Change it with GEMINI_MODEL in .env. */
export const DEFAULT_MODEL = "gemini-3.8-flash";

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

const BLOCKED: (FinishReason | undefined)[] = [
  FinishReason.SAFETY,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.BLOCKLIST,
];

/** Sends the uploaded material to Gemini and turns its answer into a Quiz. */
export function createGeminiGenerator(
  ai: GoogleGenAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }),
  model: string = process.env.GEMINI_MODEL || DEFAULT_MODEL,
): GenerateQuiz {
  return async (files, { questionCount, difficulty, focus }) => {
    const parts = buildUserContent(files, questionCount, difficulty, focus);

    let response;
    try {
      response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction: SYSTEM_PROMPT,
          responseMimeType: "application/json",
          responseJsonSchema: RESPONSE_SCHEMA,
        },
      });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      console.error("Gemini error:", error.status, error.message);
      if (error.status === 429) {
        throw new QuizError("The free AI limit was reached. Wait a minute and try again.", 429);
      }
      if (error.status === 401 || error.status === 403) {
        throw new QuizError("The server's Gemini API key is missing or wrong.", 500);
      }
      if (error.status === 400) {
        throw new QuizError(
          "The AI rejected the request. Check the server's API key, or try fewer or smaller files.",
          400,
        );
      }
      throw new QuizError("The AI service had a problem. Try again.", 502);
    }

    const finishReason = response.candidates?.[0]?.finishReason;
    if (response.promptFeedback?.blockReason || BLOCKED.includes(finishReason)) {
      throw new QuizError("The AI wouldn't make a test from this material.", 422);
    }
    if (finishReason === FinishReason.MAX_TOKENS) {
      throw new QuizError("The AI's answer came back incomplete. Try fewer questions.", 502);
    }

    let json: unknown;
    try {
      json = JSON.parse(response.text ?? "");
    } catch {
      throw new QuizError("The AI's answer couldn't be read. Try again.", 502);
    }
    const parsed = RawQuizSchema.safeParse(json);
    if (!parsed.success) {
      throw new QuizError("The AI's answer couldn't be read. Try again.", 502);
    }
    return normalizeQuiz(parsed.data, questionCount);
  };
}

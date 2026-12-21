import { createPartFromText, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { askGemini, DEFAULT_MODEL } from "./gemini.js";
import { QuizError } from "./quiz.js";

/** What the app sends when the student taps "Explain more" on a question. */
export const ExplainRequestSchema = z.object({
  question: z.string().trim().min(1).max(1000),
  options: z.array(z.string().trim().min(1).max(500)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  /** The option the student picked, or -1 if they didn't answer. */
  pickedIndex: z.number().int().min(-1).max(3),
  /** The short explanation the test already came with. */
  explanation: z.string().max(2000),
});
export type ExplainRequest = z.infer<typeof ExplainRequestSchema>;

export type ExplainAnswer = (request: ExplainRequest) => Promise<string>;

export const EXPLAIN_SYSTEM_PROMPT = `You are a patient tutor. A student got a multiple-choice question wrong in a practice test made from their own study notes, and wants to understand it better.

You get the question, the four options, the correct answer, the option the student picked (if any) and the short explanation the test already showed them. You do not have the original notes, so never contradict the correct answer or the short explanation.

Write a fuller explanation in 3 to 6 short sentences:
- Explain why the correct answer is right, step by step, so the student understands the idea and not just the fact.
- If the student picked an answer, explain kindly why it is wrong or what it mixes up.
- End with a simple everyday example or a tip that makes it easy to remember.

Use simple words a teenager understands. Write plain text without markdown, headings or bullet points. Write in the same language as the question.`;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: { explanation: { type: "string" } },
  required: ["explanation"],
};

const LETTERS = ["A", "B", "C", "D"];

/** The question and the student's answer, written out for Gemini. */
export function buildExplainPrompt(request: ExplainRequest): string {
  const options = request.options.map((option, i) => `${LETTERS[i]}) ${option}`).join("\n");
  const picked =
    request.pickedIndex === -1
      ? "The student didn't answer."
      : `The student picked: ${LETTERS[request.pickedIndex]}) ${request.options[request.pickedIndex]}`;
  return [
    `Question: ${request.question}`,
    options,
    `Correct answer: ${LETTERS[request.correctIndex]}) ${request.options[request.correctIndex]}`,
    picked,
    `Short explanation the student already saw: ${request.explanation}`,
  ].join("\n\n");
}

export function createGeminiExplainer(
  ai: GoogleGenAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }),
  model: string = process.env.GEMINI_MODEL || DEFAULT_MODEL,
): ExplainAnswer {
  return async (request) => {
    const json = await askGemini(ai, model, {
      systemInstruction: EXPLAIN_SYSTEM_PROMPT,
      parts: [createPartFromText(buildExplainPrompt(request))],
      schema: RESPONSE_SCHEMA,
      blockedMessage: "The AI wouldn't explain this question.",
    });
    const parsed = z.object({ explanation: z.string().trim().min(1) }).safeParse(json);
    if (!parsed.success) {
      throw new QuizError("The AI's answer couldn't be read. Try again.", 502);
    }
    return parsed.data.explanation;
  };
}

/** A fake explainer for building the app without an API key (MOCK_AI=1). */
export const mockExplainer: ExplainAnswer = async (request) => {
  await new Promise((resolve) => setTimeout(resolve, 800)); // feel like a real request
  const correct = request.options[request.correctIndex];
  const picked =
    request.pickedIndex === -1
      ? ""
      : ` "${request.options[request.pickedIndex]}" is a different idea, so it doesn't answer this question.`;
  return `The right answer is "${correct}". ${request.explanation}${picked} (This is a sample explanation from mock mode.)`;
};

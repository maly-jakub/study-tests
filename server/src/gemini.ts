import { ApiError, FinishReason, type GoogleGenAI, type Part } from "@google/genai";
import { QuizError } from "./quiz.js";

/** Which Gemini model to use. Change it with GEMINI_MODEL in .env. */
export const DEFAULT_MODEL = "gemini-3.8-flash";

const BLOCKED: (FinishReason | undefined)[] = [
  FinishReason.SAFETY,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.BLOCKLIST,
];

export interface GeminiRequest {
  systemInstruction: string;
  parts: Part[];
  /** The shape of the JSON we want back. Gemini is forced to follow it. */
  schema: object;
  /** Shown to the student if Gemini refuses to answer. */
  blockedMessage: string;
}

/**
 * Asks Gemini for a JSON answer and returns it parsed. Every way this can go
 * wrong becomes a QuizError with a message the student can understand.
 */
export async function askGemini(
  ai: GoogleGenAI,
  model: string,
  { systemInstruction, parts, schema, blockedMessage }: GeminiRequest,
): Promise<unknown> {
  let response;
  try {
    response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseJsonSchema: schema,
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
    throw new QuizError(blockedMessage, 422);
  }
  if (finishReason === FinishReason.MAX_TOKENS) {
    throw new QuizError("The AI's answer came back incomplete. Try fewer questions.", 502);
  }

  try {
    return JSON.parse(response.text ?? "");
  } catch {
    throw new QuizError("The AI's answer couldn't be read. Try again.", 502);
  }
}

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { buildUserContent, SYSTEM_PROMPT, type UploadedFile } from "./prompt.js";
import { normalizeQuiz, QuizError, RawQuizSchema, type Difficulty, type Quiz } from "./quiz.js";

export interface GenerateOptions {
  questionCount: number;
  difficulty: Difficulty;
}

export type GenerateQuiz = (files: UploadedFile[], options: GenerateOptions) => Promise<Quiz>;

export const MODEL = "claude-opus-5-5";

/** Sends the uploaded material to Claude and turns its answer into a Quiz. */
export function createClaudeGenerator(client: Anthropic = new Anthropic()): GenerateQuiz {
  return async (files, { questionCount, difficulty }) => {
    let response;
    try {
      response = await client.beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        // If Claude's safety check wrongly declines a request, the API
        // retries it on a fallback model instead of failing.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: SYSTEM_PROMPT,
        messages: [
          { role: "user", content: buildUserContent(files, questionCount, difficulty) },
        ],
        output_config: {
          effort: "medium",
          format: betaZodOutputFormat(RawQuizSchema),
        },
      });
    } catch (error) {
      if (error instanceof QuizError) throw error;
      if (error instanceof Anthropic.AuthenticationError) {
        throw new QuizError("The server's AI key is missing or wrong.", 500);
      }
      if (error instanceof Anthropic.RateLimitError) {
        throw new QuizError("Too many tests at once. Wait a minute and try again.", 429);
      }
      if (error instanceof Anthropic.BadRequestError) {
        throw new QuizError(
          "The AI couldn't read these files. Try fewer or smaller files.",
          400,
        );
      }
      if (error instanceof Anthropic.APIError) {
        throw new QuizError("The AI service had a problem. Try again.", 502);
      }
      throw error;
    }

    if (response.stop_reason === "refusal") {
      throw new QuizError("The AI wouldn't make a test from this material.", 422);
    }
    if (response.stop_reason === "max_tokens" || !response.parsed_output) {
      throw new QuizError("The AI's answer came back incomplete. Try fewer questions.", 502);
    }
    return normalizeQuiz(response.parsed_output, questionCount);
  };
}

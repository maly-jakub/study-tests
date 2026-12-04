import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { createClaudeGenerator, MODEL } from "./generate.js";
import { QuizError } from "./quiz.js";

const files = [{ mimetype: "image/png", buffer: Buffer.from("img"), originalname: "a.png" }];
const options = { questionCount: 3, difficulty: "easy" as const };

const parsedOutput = {
  title: "Cells",
  questions: [
    { question: "Q?", options: ["a", "b", "c", "d"], correctIndex: 2, explanation: "Because." },
  ],
};

function fakeClient(response: object) {
  const parse = vi.fn().mockResolvedValue(response);
  return { client: { beta: { messages: { parse } } } as unknown as Anthropic, parse };
}

describe("createClaudeGenerator", () => {
  it("sends the files to Claude and returns a cleaned-up quiz", async () => {
    const { client, parse } = fakeClient({ stop_reason: "end_turn", parsed_output: parsedOutput });
    const quiz = await createClaudeGenerator(client)(files, options);

    expect(quiz.title).toBe("Cells");
    expect(quiz.questions[0].options[quiz.questions[0].correctIndex]).toBe("c");

    const params = parse.mock.calls[0][0];
    expect(params.model).toBe(MODEL);
    expect(params.fallbacks).toBe("default");
    expect(params.messages[0].content.map((b: { type: string }) => b.type)).toEqual([
      "image",
      "text",
    ]);
  });

  it("reports a refusal as a readable error", async () => {
    const { client } = fakeClient({ stop_reason: "refusal", parsed_output: null });
    await expect(createClaudeGenerator(client)(files, options)).rejects.toMatchObject({
      status: 422,
    });
  });

  it("reports a cut-off answer as a readable error", async () => {
    const { client } = fakeClient({ stop_reason: "max_tokens", parsed_output: null });
    await expect(createClaudeGenerator(client)(files, options)).rejects.toBeInstanceOf(
      QuizError,
    );
  });
});

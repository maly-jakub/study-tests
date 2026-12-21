import { ApiError, type GoogleGenAI } from "@google/genai";
import { describe, expect, it, vi } from "vitest";
import { createGeminiGenerator } from "./generate.js";
import { QuizError } from "./quiz.js";

const files = [{ mimetype: "image/png", buffer: Buffer.from("img"), originalname: "a.png" }];
const options = { questionCount: 3, difficulty: "easy" as const, focus: "understanding" as const };

const quizJson = JSON.stringify({
  title: "Cells",
  questions: [
    {
      question: "Q?",
      options: ["a", "b", "c", "d"],
      correctIndex: 2,
      explanation: "Because.",
      kind: "understanding",
    },
  ],
});

function fakeAi(result: object | Error) {
  const generateContent =
    result instanceof Error ? vi.fn().mockRejectedValue(result) : vi.fn().mockResolvedValue(result);
  return { ai: { models: { generateContent } } as unknown as GoogleGenAI, generateContent };
}

const generate = (ai: GoogleGenAI) => createGeminiGenerator(ai, "test-model")(files, options);

describe("createGeminiGenerator", () => {
  it("sends the files to Gemini and returns a cleaned-up quiz", async () => {
    const { ai, generateContent } = fakeAi({
      text: quizJson,
      candidates: [{ finishReason: "STOP" }],
    });
    const quiz = await generate(ai);

    expect(quiz.title).toBe("Cells");
    expect(quiz.questions[0].options[quiz.questions[0].correctIndex]).toBe("c");
    expect(quiz.questions[0].kind).toBe("understanding");

    const params = generateContent.mock.calls[0][0];
    expect(params.model).toBe("test-model");
    expect(params.config.responseMimeType).toBe("application/json");
    const parts = params.contents[0].parts;
    expect(parts[0].inlineData.mimeType).toBe("image/png");
    expect(parts[1].text).toContain("3 questions");
    expect(parts[1].text).toContain('every question an "understanding" question');
  });

  it("reports blocked material as a readable error", async () => {
    const { ai } = fakeAi({ text: "", candidates: [{ finishReason: "SAFETY" }] });
    await expect(generate(ai)).rejects.toMatchObject({ status: 422 });
  });

  it("reports a cut-off or unreadable answer as a readable error", async () => {
    const cutOff = fakeAi({ text: '{"title":', candidates: [{ finishReason: "MAX_TOKENS" }] });
    await expect(generate(cutOff.ai)).rejects.toBeInstanceOf(QuizError);
    const garbage = fakeAi({ text: "not json", candidates: [{ finishReason: "STOP" }] });
    await expect(generate(garbage.ai)).rejects.toMatchObject({ status: 502 });
  });

  it("turns the free-tier limit into a friendly message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { ai } = fakeAi(new ApiError({ message: "quota", status: 429 }));
    await expect(generate(ai)).rejects.toMatchObject({ status: 429 });
  });
});

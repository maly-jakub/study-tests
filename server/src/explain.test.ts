import type { GoogleGenAI } from "@google/genai";
import { describe, expect, it, vi } from "vitest";
import { buildExplainPrompt, createGeminiExplainer, type ExplainRequest } from "./explain.js";

const request: ExplainRequest = {
  question: "What does the mitochondria produce?",
  options: ["Proteins", "ATP", "DNA", "Glucose"],
  correctIndex: 1,
  pickedIndex: 2,
  explanation: "Mitochondria make ATP.",
};

function fakeAi(text: string) {
  const generateContent = vi.fn().mockResolvedValue({ text, candidates: [{ finishReason: "STOP" }] });
  return { ai: { models: { generateContent } } as unknown as GoogleGenAI, generateContent };
}

describe("buildExplainPrompt", () => {
  it("names the question, the right answer and what the student picked", () => {
    const prompt = buildExplainPrompt(request);
    expect(prompt).toContain("Question: What does the mitochondria produce?");
    expect(prompt).toContain("Correct answer: B) ATP");
    expect(prompt).toContain("The student picked: C) DNA");
    expect(prompt).toContain("Mitochondria make ATP.");
  });

  it("says so when the student didn't answer", () => {
    expect(buildExplainPrompt({ ...request, pickedIndex: -1 })).toContain("didn't answer");
  });
});

describe("createGeminiExplainer", () => {
  it("returns Gemini's explanation", async () => {
    const { ai, generateContent } = fakeAi(JSON.stringify({ explanation: "  Because of ATP.  " }));
    const text = await createGeminiExplainer(ai, "test-model")(request);

    expect(text).toBe("Because of ATP.");
    const params = generateContent.mock.calls[0][0];
    expect(params.model).toBe("test-model");
    expect(params.contents[0].parts[0].text).toContain("Correct answer: B) ATP");
  });

  it("fails with a readable error when the answer has no explanation", async () => {
    const { ai } = fakeAi(JSON.stringify({ explanation: "" }));
    await expect(createGeminiExplainer(ai, "test-model")(request)).rejects.toMatchObject({
      status: 502,
    });
  });
});

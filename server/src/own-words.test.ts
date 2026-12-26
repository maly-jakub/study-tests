import type { GoogleGenAI } from "@google/genai";
import { describe, expect, it, vi } from "vitest";
import { createGeminiGrader, createGeminiOpenQuestions } from "./own-words.js";

function fakeAi(json: object) {
  const generateContent = vi
    .fn()
    .mockResolvedValue({ text: JSON.stringify(json), candidates: [{ finishReason: "STOP" }] });
  return { ai: { models: { generateContent } } as unknown as GoogleGenAI, generateContent };
}

const sentText = (generateContent: ReturnType<typeof vi.fn>) =>
  generateContent.mock.calls[0][0].contents[0].parts[0].text as string;

describe("createGeminiOpenQuestions", () => {
  const questions = [
    { question: "What makes ATP?", answer: "Mitochondria", explanation: "From glucose." },
    { question: "Where is DNA?", answer: "Nucleus", explanation: "It stores DNA." },
  ];

  it("sends every question with its answer and returns the open ones in order", async () => {
    const { ai, generateContent } = fakeAi({ questions: [" How is ATP made? ", "Why a nucleus?"] });
    const open = await createGeminiOpenQuestions(ai, "test-model")({ questions });
    expect(open).toEqual(["How is ATP made?", "Why a nucleus?"]);
    expect(sentText(generateContent)).toContain("1. Question: What makes ATP?");
    expect(sentText(generateContent)).toContain("Right answer: Nucleus");
  });

  it("fails when the AI returns a different number of questions", async () => {
    const { ai } = fakeAi({ questions: ["Only one?"] });
    await expect(
      createGeminiOpenQuestions(ai, "test-model")({ questions }),
    ).rejects.toMatchObject({ status: 502 });
  });
});

describe("createGeminiGrader", () => {
  const request = {
    openQuestion: "How is ATP made?",
    answer: "Mitochondria",
    explanation: "They turn glucose into ATP.",
    studentAnswer: "In the mitochondria, from sugar.",
  };

  it("sends the student's answer and returns the grade", async () => {
    const grade = { verdict: "partly", feedback: "Close.", modelAnswer: "From glucose." };
    const { ai, generateContent } = fakeAi(grade);
    expect(await createGeminiGrader(ai, "test-model")(request)).toEqual(grade);
    expect(sentText(generateContent)).toContain("In the mitochondria, from sugar.");
    expect(sentText(generateContent)).toContain("Right answer: Mitochondria");
  });

  it("fails on a verdict it doesn't know", async () => {
    const { ai } = fakeAi({ verdict: "maybe", feedback: "Hm.", modelAnswer: "ATP." });
    await expect(createGeminiGrader(ai, "test-model")(request)).rejects.toMatchObject({
      status: 502,
    });
  });
});

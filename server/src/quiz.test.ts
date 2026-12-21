import { describe, expect, it } from "vitest";
import { buildUserContent } from "./prompt.js";
import { normalizeQuiz, QuizError, type RawQuiz } from "./quiz.js";

const question = (overrides: Partial<RawQuiz["questions"][number]> = {}) => ({
  question: "What is 2 + 2?",
  options: ["3", "4", "5", "6"],
  correctIndex: 1,
  explanation: "Two plus two is four.",
  ...overrides,
});

describe("normalizeQuiz", () => {
  it("keeps the correct answer correct after shuffling", () => {
    for (let seed = 0; seed < 20; seed++) {
      let n = seed;
      const random = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
      const quiz = normalizeQuiz({ title: "Maths", questions: [question()] }, 10, random);
      const q = quiz.questions[0];
      expect(q.options[q.correctIndex]).toBe("4");
      expect([...q.options].sort()).toEqual(["3", "4", "5", "6"]);
    }
  });

  it("drops questions without exactly 4 distinct options or with a bad index", () => {
    const quiz = normalizeQuiz(
      {
        title: "Maths",
        questions: [
          question({ options: ["3", "4", "5"] }),
          question({ options: ["4", "4", "5", "6"] }),
          question({ correctIndex: 4 }),
          question({ correctIndex: -1 }),
          question({ options: ["3", " ", "5", "6"] }),
          question({ question: "Kept" }),
        ],
      },
      10,
    );
    expect(quiz.questions.map((q) => q.question)).toEqual(["Kept"]);
  });

  it("returns at most the requested number of questions", () => {
    const raw = { title: "Maths", questions: Array.from({ length: 8 }, () => question()) };
    expect(normalizeQuiz(raw, 5).questions).toHaveLength(5);
  });

  it("fails when no question is usable", () => {
    expect(() =>
      normalizeQuiz({ title: "Maths", questions: [question({ options: [] })] }, 5),
    ).toThrow(QuizError);
  });

  it("keeps each question's kind, treating anything unknown as a fact question", () => {
    const quiz = normalizeQuiz(
      {
        title: "Maths",
        questions: [
          question({ kind: "understanding" }),
          question({ kind: "fact" }),
          question({ kind: "riddle" }),
          question(),
        ],
      },
      10,
    );
    expect(quiz.questions.map((q) => q.kind)).toEqual([
      "understanding",
      "fact",
      "fact",
      "fact",
    ]);
  });

  it("gives a default title when the AI leaves it empty", () => {
    expect(normalizeQuiz({ title: "  ", questions: [question()] }, 5).title).toBe(
      "Practice test",
    );
  });
});

describe("buildUserContent", () => {
  const file = (mimetype: string) => ({
    mimetype,
    buffer: Buffer.from("hello"),
    originalname: "notes",
  });

  it("turns images and PDFs into parts, then adds the instructions", () => {
    const parts = buildUserContent([file("image/png"), file("application/pdf")], 7, "hard");
    expect(parts.map((p) => p.inlineData?.mimeType)).toEqual([
      "image/png",
      "application/pdf",
      undefined,
    ]);
    expect(parts[2].text).toContain("7 questions");
    expect(parts[2].text).toContain("hard");
    expect(parts[2].text).toContain("about half");
  });

  it("asks for the chosen kind of questions", () => {
    const facts = buildUserContent([file("image/png")], 5, "easy", "facts");
    expect(facts[1].text).toContain('every question a "fact" question');
  });

  it("rejects unsupported files and empty uploads", () => {
    expect(() => buildUserContent([file("text/plain")], 5, "easy")).toThrow(QuizError);
    expect(() => buildUserContent([], 5, "easy")).toThrow(QuizError);
  });
});

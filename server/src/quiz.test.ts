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

  it("turns images and PDFs into content blocks, then adds the instructions", () => {
    const blocks = buildUserContent([file("image/png"), file("application/pdf")], 7, "hard");
    expect(blocks.map((b) => b.type)).toEqual(["image", "document", "text"]);
    const text = blocks[2];
    expect(text.type === "text" && text.text).toContain("7 questions");
    expect(text.type === "text" && text.text).toContain("Hard");
  });

  it("rejects unsupported files and empty uploads", () => {
    expect(() => buildUserContent([file("text/plain")], 5, "easy")).toThrow(QuizError);
    expect(() => buildUserContent([], 5, "easy")).toThrow(QuizError);
  });
});

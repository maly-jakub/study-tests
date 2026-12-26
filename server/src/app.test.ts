import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp, type AiServices } from "./app.js";
import type { ExplainAnswer } from "./explain.js";
import type { GenerateQuiz } from "./generate.js";
import type { GradeAnswer, MakeOpenQuestions } from "./own-words.js";
import { QuizError } from "./quiz.js";

const quiz = {
  title: "Cells",
  questions: [
    {
      question: "What does the mitochondria produce?",
      options: ["Proteins", "ATP", "DNA", "Glucose"] as [string, string, string, string],
      correctIndex: 1,
      explanation: "Mitochondria make ATP.",
      kind: "fact" as const,
    },
  ],
};

const png = Buffer.from("fake image");

/** The app with fake AI services; pass the ones a test cares about. */
const testApp = (services: Partial<AiServices> = {}) =>
  createApp({
    generate: vi.fn<GenerateQuiz>(),
    explain: vi.fn<ExplainAnswer>(),
    makeOpenQuestions: vi.fn<MakeOpenQuestions>(),
    grade: vi.fn<GradeAnswer>(),
    ...services,
  });

describe("CORS", () => {
  it("lets the web version of the app call the API", async () => {
    const res = await request(testApp()).options("/api/tests");
    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe("*");
  });
});

describe("GET /", () => {
  it("says the server is running instead of Cannot GET /", async () => {
    const res = await request(testApp()).get("/");
    expect(res.status).toBe(200);
    expect(res.text).toContain("Study Tests server is running");
  });
});

describe("POST /api/tests", () => {
  it("passes files and settings to the generator and returns the quiz", async () => {
    const generate = vi.fn<GenerateQuiz>().mockResolvedValue(quiz);
    const res = await request(testApp({ generate }))
      .post("/api/tests")
      .attach("files", png, { filename: "notes.png", contentType: "image/png" })
      .attach("files", png, { filename: "page.pdf", contentType: "application/pdf" })
      .field("questionCount", "5")
      .field("difficulty", "hard");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(quiz);
    const [files, options] = generate.mock.calls[0];
    expect(files.map((f) => f.mimetype)).toEqual(["image/png", "application/pdf"]);
    expect(options).toEqual({ questionCount: 5, difficulty: "hard", focus: "mix" });
  });

  it("uses 10 medium questions by default", async () => {
    const generate = vi.fn<GenerateQuiz>().mockResolvedValue(quiz);
    await request(testApp({ generate }))
      .post("/api/tests")
      .attach("files", png, { filename: "notes.png", contentType: "image/png" });
    expect(generate.mock.calls[0][1]).toEqual({
      questionCount: 10,
      difficulty: "medium",
      focus: "mix",
    });
  });

  it("passes the question type on", async () => {
    const generate = vi.fn<GenerateQuiz>().mockResolvedValue(quiz);
    await request(testApp({ generate }))
      .post("/api/tests")
      .attach("files", png, { filename: "notes.png", contentType: "image/png" })
      .field("focus", "understanding");
    expect(generate.mock.calls[0][1].focus).toBe("understanding");
  });

  it.each([
    ["no files", (r: request.Test) => r.field("questionCount", "5")],
    [
      "a text file",
      (r: request.Test) =>
        r.attach("files", png, { filename: "a.txt", contentType: "text/plain" }),
    ],
    [
      "too many questions",
      (r: request.Test) =>
        r
          .attach("files", png, { filename: "a.png", contentType: "image/png" })
          .field("questionCount", "50"),
    ],
    [
      "an unknown difficulty",
      (r: request.Test) =>
        r
          .attach("files", png, { filename: "a.png", contentType: "image/png" })
          .field("difficulty", "insane"),
    ],
    [
      "an unknown question type",
      (r: request.Test) =>
        r
          .attach("files", png, { filename: "notes.png", contentType: "image/png" })
          .field("focus", "trivia"),
    ],
  ])("rejects %s with a 400 and a readable message", async (_name, build) => {
    const generate = vi.fn<GenerateQuiz>();
    const res = await build(request(testApp({ generate })).post("/api/tests"));
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe("string");
    expect(generate).not.toHaveBeenCalled();
  });

  it("rejects more than 10 files", async () => {
    let req = request(testApp()).post("/api/tests");
    for (let i = 0; i < 11; i++) {
      req = req.attach("files", png, { filename: `${i}.png`, contentType: "image/png" });
    }
    const res = await req;
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("10 files");
  });

  it("passes generator errors through with their status", async () => {
    const generate = vi
      .fn<GenerateQuiz>()
      .mockRejectedValue(new QuizError("The AI wouldn't make a test.", 422));
    const res = await request(testApp({ generate }))
      .post("/api/tests")
      .attach("files", png, { filename: "a.png", contentType: "image/png" });
    expect(res.status).toBe(422);
    expect(res.body).toEqual({ error: "The AI wouldn't make a test." });
  });

  it("hides unexpected errors behind a generic message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const generate = vi.fn<GenerateQuiz>().mockRejectedValue(new Error("secret details"));
    const res = await request(testApp({ generate }))
      .post("/api/tests")
      .attach("files", png, { filename: "a.png", contentType: "image/png" });
    expect(res.status).toBe(500);
    expect(res.body.error).not.toContain("secret");
  });
});

describe("POST /api/explain", () => {
  const body = {
    question: "What does the mitochondria produce?",
    options: ["Proteins", "ATP", "DNA", "Glucose"],
    correctIndex: 1,
    pickedIndex: 0,
    explanation: "Mitochondria make ATP.",
  };

  it("sends the question to the explainer and returns its explanation", async () => {
    const explain = vi.fn<ExplainAnswer>().mockResolvedValue("A longer explanation.");
    const res = await request(testApp({ explain }))
      .post("/api/explain")
      .send(body);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ explanation: "A longer explanation." });
    expect(explain).toHaveBeenCalledWith(body);
  });

  it.each([
    ["3 options", { ...body, options: ["a", "b", "c"] }],
    ["an answer index out of range", { ...body, pickedIndex: 4 }],
    ["no question", { ...body, question: "  " }],
  ])("rejects %s with a 400", async (_name, bad) => {
    const explain = vi.fn<ExplainAnswer>();
    const res = await request(testApp({ explain }))
      .post("/api/explain")
      .send(bad);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
    expect(explain).not.toHaveBeenCalled();
  });

  it("rejects a body that isn't JSON with a readable message", async () => {
    const res = await request(testApp())
      .post("/api/explain")
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/couldn't read/);
  });

  it("passes AI errors on to the app", async () => {
    const explain = vi
      .fn<ExplainAnswer>()
      .mockRejectedValue(new QuizError("The free AI limit was reached.", 429));
    const res = await request(testApp({ explain }))
      .post("/api/explain")
      .send(body);
    expect(res.status).toBe(429);
    expect(res.body.error).toBe("The free AI limit was reached.");
  });
});

describe("POST /api/open-questions", () => {
  const questions = [
    { question: "What makes ATP?", answer: "Mitochondria", explanation: "They turn glucose into ATP." },
  ];

  it("returns the open questions", async () => {
    const makeOpenQuestions = vi.fn<MakeOpenQuestions>().mockResolvedValue(["How is ATP made?"]);
    const res = await request(testApp({ makeOpenQuestions }))
      .post("/api/open-questions")
      .send({ questions });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ questions: ["How is ATP made?"] });
    expect(makeOpenQuestions).toHaveBeenCalledWith({ questions });
  });

  it.each([
    ["no questions", []],
    ["too many questions", Array.from({ length: 11 }, () => questions[0])],
  ])("rejects %s with a 400", async (_name, bad) => {
    const makeOpenQuestions = vi.fn<MakeOpenQuestions>();
    const res = await request(testApp({ makeOpenQuestions }))
      .post("/api/open-questions")
      .send({ questions: bad });
    expect(res.status).toBe(400);
    expect(makeOpenQuestions).not.toHaveBeenCalled();
  });
});

describe("POST /api/grade", () => {
  const body = {
    openQuestion: "How is ATP made?",
    answer: "Mitochondria",
    explanation: "They turn glucose into ATP.",
    studentAnswer: "Mitochondria make it from sugar.",
  };
  const result = { verdict: "correct" as const, feedback: "Good.", modelAnswer: "From glucose." };

  it("returns the grade", async () => {
    const grade = vi.fn<GradeAnswer>().mockResolvedValue(result);
    const res = await request(testApp({ grade })).post("/api/grade").send(body);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(result);
    expect(grade).toHaveBeenCalledWith(body);
  });

  it.each([
    ["an empty answer", "   "],
    ["a very long answer", "a".repeat(2001)],
  ])("rejects %s with a 400", async (_name, studentAnswer) => {
    const grade = vi.fn<GradeAnswer>();
    const res = await request(testApp({ grade })).post("/api/grade").send({ ...body, studentAnswer });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Write an answer/);
    expect(grade).not.toHaveBeenCalled();
  });
});

import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import type { GenerateQuiz } from "./generate.js";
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

describe("CORS", () => {
  it("lets the web version of the app call the API", async () => {
    const res = await request(createApp(vi.fn<GenerateQuiz>())).options("/api/tests");
    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe("*");
  });
});

describe("GET /", () => {
  it("says the server is running instead of Cannot GET /", async () => {
    const res = await request(createApp(vi.fn<GenerateQuiz>())).get("/");
    expect(res.status).toBe(200);
    expect(res.text).toContain("Study Tests server is running");
  });
});

describe("POST /api/tests", () => {
  it("passes files and settings to the generator and returns the quiz", async () => {
    const generate = vi.fn<GenerateQuiz>().mockResolvedValue(quiz);
    const res = await request(createApp(generate))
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
    await request(createApp(generate))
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
    await request(createApp(generate))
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
    const res = await build(request(createApp(generate)).post("/api/tests"));
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe("string");
    expect(generate).not.toHaveBeenCalled();
  });

  it("rejects more than 10 files", async () => {
    let req = request(createApp(vi.fn<GenerateQuiz>())).post("/api/tests");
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
    const res = await request(createApp(generate))
      .post("/api/tests")
      .attach("files", png, { filename: "a.png", contentType: "image/png" });
    expect(res.status).toBe(422);
    expect(res.body).toEqual({ error: "The AI wouldn't make a test." });
  });

  it("hides unexpected errors behind a generic message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const generate = vi.fn<GenerateQuiz>().mockRejectedValue(new Error("secret details"));
    const res = await request(createApp(generate))
      .post("/api/tests")
      .attach("files", png, { filename: "a.png", contentType: "image/png" });
    expect(res.status).toBe(500);
    expect(res.body.error).not.toContain("secret");
  });
});

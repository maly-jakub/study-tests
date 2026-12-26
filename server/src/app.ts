import express, { type ErrorRequestHandler } from "express";
import multer from "multer";
import { ExplainRequestSchema, type ExplainAnswer } from "./explain.js";
import type { GenerateQuiz } from "./generate.js";
import {
  GradeRequestSchema,
  OpenQuestionsRequestSchema,
  type GradeAnswer,
  type MakeOpenQuestions,
} from "./own-words.js";
import { ACCEPTED_TYPES } from "./prompt.js";
import { DIFFICULTIES, FOCUSES, QuizError, type Difficulty, type Focus } from "./quiz.js";

export const MAX_FILES = 10;
export const MAX_FILE_MB = 20;
export const MIN_QUESTIONS = 3;
export const MAX_QUESTIONS = 20;

/** Everything the server asks the AI to do. Tests and mock mode swap in fakes. */
export interface AiServices {
  generate: GenerateQuiz;
  explain: ExplainAnswer;
  makeOpenQuestions: MakeOpenQuestions;
  grade: GradeAnswer;
}

export function createApp({ generate, explain, makeOpenQuestions, grade }: AiServices) {
  const app = express();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { files: MAX_FILES, fileSize: MAX_FILE_MB * 1024 * 1024 },
  });

  // Let the app's web version (a different port in the browser) call this server.
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get("/", (_req, res) => {
    res
      .type("text")
      .send("Study Tests server is running. Open the Study Tests app on your phone to make a test.");
  });

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  // POST /api/tests  (multipart form)
  //   files          1-10 photos or PDFs
  //   questionCount  3-20 (default 10)
  //   difficulty     easy | medium | hard (default medium)
  //   focus          facts | understanding | mix (default mix)
  app.post("/api/tests", upload.array("files", MAX_FILES), async (req, res, next) => {
    try {
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (files.length === 0) {
        throw new QuizError("Upload at least one photo or PDF.", 400);
      }
      const unsupported = files.find((f) => !ACCEPTED_TYPES.includes(f.mimetype));
      if (unsupported) {
        throw new QuizError(
          `"${unsupported.originalname}" isn't a supported file. Use JPG, PNG, WEBP, GIF or PDF.`,
          400,
        );
      }

      const questionCount = Number(req.body?.questionCount ?? 10);
      if (
        !Number.isInteger(questionCount) ||
        questionCount < MIN_QUESTIONS ||
        questionCount > MAX_QUESTIONS
      ) {
        throw new QuizError(
          `Pick between ${MIN_QUESTIONS} and ${MAX_QUESTIONS} questions.`,
          400,
        );
      }

      const difficulty = (req.body?.difficulty ?? "medium") as Difficulty;
      if (!DIFFICULTIES.includes(difficulty)) {
        throw new QuizError("Difficulty must be easy, medium or hard.", 400);
      }

      const focus = (req.body?.focus ?? "mix") as Focus;
      if (!FOCUSES.includes(focus)) {
        throw new QuizError("Question type must be facts, understanding or mix.", 400);
      }

      const quiz = await generate(files, { questionCount, difficulty, focus });
      res.json(quiz);
    } catch (error) {
      next(error);
    }
  });

  // POST /api/explain  (JSON)
  //   { question, options[4], correctIndex, pickedIndex (-1 = no answer), explanation }
  //   -> { explanation }  a longer explanation of why the answer is right
  app.post("/api/explain", express.json({ limit: "20kb" }), async (req, res, next) => {
    try {
      const parsed = ExplainRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new QuizError("This question couldn't be sent for an explanation.", 400);
      }
      res.json({ explanation: await explain(parsed.data) });
    } catch (error) {
      next(error);
    }
  });

  // POST /api/open-questions  (JSON)
  //   { questions: [{ question, answer, explanation }] }  1-10 questions of a test
  //   -> { questions: [string] }  one open question for each, in the same order
  app.post("/api/open-questions", express.json({ limit: "60kb" }), async (req, res, next) => {
    try {
      const parsed = OpenQuestionsRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new QuizError("These questions couldn't be sent to the AI.", 400);
      }
      res.json({ questions: await makeOpenQuestions(parsed.data) });
    } catch (error) {
      next(error);
    }
  });

  // POST /api/grade  (JSON)
  //   { openQuestion, answer, explanation, studentAnswer }
  //   -> { verdict: correct | partly | wrong, feedback, modelAnswer }
  app.post("/api/grade", express.json({ limit: "20kb" }), async (req, res, next) => {
    try {
      const parsed = GradeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new QuizError("Write an answer first (up to 2000 characters).", 400);
      }
      res.json(await grade(parsed.data));
    } catch (error) {
      next(error);
    }
  });

  const handleErrors: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof QuizError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    if (error instanceof SyntaxError || (error as { type?: string }).type === "entity.too.large") {
      res.status(400).json({ error: "The server couldn't read this request." });
      return;
    }
    if (error instanceof multer.MulterError) {
      const message =
        error.code === "LIMIT_FILE_SIZE"
          ? `Each file must be under ${MAX_FILE_MB} MB.`
          : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE"
            ? `You can upload up to ${MAX_FILES} files.`
            : "The upload didn't work. Try again.";
      res.status(400).json({ error: message });
      return;
    }
    console.error(error);
    res.status(500).json({ error: "Something went wrong on the server." });
  };
  app.use(handleErrors);

  return app;
}

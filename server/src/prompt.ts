import { createPartFromBase64, createPartFromText, type Part } from "@google/genai";
import { QuizError, type Difficulty } from "./quiz.js";

export interface UploadedFile {
  mimetype: string;
  buffer: Buffer;
  originalname: string;
}

export const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
];

export const SYSTEM_PROMPT = `You write multiple-choice practice tests for students.

The student has uploaded their own study material (photos of notes, textbook pages or PDFs). Every question must be answerable from that material alone. Do not add facts, dates or examples that are not in it. If a photo is blurry or a part is unreadable, skip that part rather than guessing. If there is no readable study material at all (for example a photo of a room, or a blank page), return an empty list of questions. If there is only enough material for fewer questions than asked, write fewer.

Write each question with exactly 4 answer options and exactly one correct option. Wrong options should be believable to someone who didn't study, but clearly wrong to someone who did. Avoid "all of the above", "none of the above" and trick wording.

For each question, write a short explanation (one or two sentences) of why the correct answer is right, pointing back to what the material says, so the student learns from a mistake.

Write in the same language as the material. Give the test a short title naming the topic.`;

const DIFFICULTY_HINTS: Record<Difficulty, string> = {
  easy: "Easy: ask about key facts and definitions stated directly in the material.",
  medium:
    "Medium: mix direct facts with questions that need the student to connect two ideas from the material.",
  hard: "Hard: focus on understanding. Ask the student to apply, compare or reason about what the material says, with close wrong options.",
};

/** Turns the uploaded files plus our instructions into the parts Gemini reads. */
export function buildUserContent(
  files: UploadedFile[],
  questionCount: number,
  difficulty: Difficulty,
): Part[] {
  if (files.length === 0) {
    throw new QuizError("Upload at least one photo or PDF.", 400);
  }

  const parts = files.map((file) => {
    if (!ACCEPTED_TYPES.includes(file.mimetype)) {
      throw new QuizError(
        `"${file.originalname}" isn't a supported file. Use JPG, PNG, WEBP, GIF or PDF.`,
        400,
      );
    }
    return createPartFromBase64(file.buffer.toString("base64"), file.mimetype);
  });

  parts.push(
    createPartFromText(
      `Make a practice test with ${questionCount} questions from the material above.\n${DIFFICULTY_HINTS[difficulty]}`,
    ),
  );
  return parts;
}

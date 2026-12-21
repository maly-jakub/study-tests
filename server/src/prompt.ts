import { createPartFromBase64, createPartFromText, type Part } from "@google/genai";
import { QuizError, type Difficulty, type Focus } from "./quiz.js";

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

The student has uploaded their own study material (photos of notes, textbook pages or PDFs). Every question must be answerable from that material alone. Do not add facts or dates that are not in it. A question may describe a new, everyday situation for the student to apply an idea to, as long as the right answer follows from what the material says. If a photo is blurry or a part is unreadable, skip that part rather than guessing. If there is no readable study material at all (for example a photo of a room, or a blank page), return an empty list of questions. If there is only enough material for fewer questions than asked, write fewer.

Write each question with exactly 4 answer options and exactly one correct option. Wrong options should be believable to someone who didn't study, but clearly wrong to someone who did. Avoid "all of the above", "none of the above" and trick wording.

Label each question's kind:
- "fact": it checks something the material states directly, such as a definition, name, date or number.
- "understanding": the student has to reason with the material, for example explain why or how something happens, predict what changes if something is different, apply an idea to a new situation, compare two things, or pick the best explanation. Do not just reword a sentence from the material.

For each question, write a short explanation (one or two sentences) of why the correct answer is right, pointing back to what the material says, so the student learns from a mistake.

Write in the same language as the material. Give the test a short title naming the topic.`;

const DIFFICULTY_HINTS: Record<Difficulty, string> = {
  easy: "Difficulty: easy. Ask about the main ideas, in simple wording, with wrong options that are clearly different.",
  medium:
    "Difficulty: medium. Cover the main ideas and important details, with believable wrong options.",
  hard: "Difficulty: hard. Include details and ideas that need several steps of thinking, with wrong options that are close to the right one.",
};

const FOCUS_HINTS: Record<Focus, string> = {
  facts: 'Question kind: make every question a "fact" question.',
  understanding:
    'Question kind: make every question an "understanding" question. Only if the material is just a list of facts with nothing to reason about, use "fact" questions for the rest.',
  mix: 'Question kind: make about half the questions "understanding" questions and the rest "fact" questions.',
};

/** Turns the uploaded files plus our instructions into the parts Gemini reads. */
export function buildUserContent(
  files: UploadedFile[],
  questionCount: number,
  difficulty: Difficulty,
  focus: Focus = "mix",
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
      [
        `Make a practice test with ${questionCount} questions from the material above.`,
        DIFFICULTY_HINTS[difficulty],
        FOCUS_HINTS[focus],
      ].join("\n"),
    ),
  );
  return parts;
}

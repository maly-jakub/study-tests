import type Anthropic from "@anthropic-ai/sdk";
import { QuizError, type Difficulty } from "./quiz.js";

export interface UploadedFile {
  mimetype: string;
  buffer: Buffer;
  originalname: string;
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
type ImageType = (typeof IMAGE_TYPES)[number];

export const ACCEPTED_TYPES: string[] = [...IMAGE_TYPES, "application/pdf"];

export const SYSTEM_PROMPT = `You write multiple-choice practice tests for students.

The student has uploaded their own study material (photos of notes, textbook pages or PDFs). Every question must be answerable from that material alone. Do not add facts, dates or examples that are not in it. If a photo is blurry or a part is unreadable, skip that part rather than guessing.

Write each question with exactly 4 answer options and exactly one correct option. Wrong options should be believable to someone who didn't study, but clearly wrong to someone who did. Avoid "all of the above", "none of the above" and trick wording.

For each question, write a short explanation (one or two sentences) of why the correct answer is right, pointing back to what the material says, so the student learns from a mistake.

Write in the same language as the material. Give the test a short title naming the topic.`;

const DIFFICULTY_HINTS: Record<Difficulty, string> = {
  easy: "Easy: ask about key facts and definitions stated directly in the material.",
  medium:
    "Medium: mix direct facts with questions that need the student to connect two ideas from the material.",
  hard: "Hard: focus on understanding. Ask the student to apply, compare or reason about what the material says, with close wrong options.",
};

export function buildUserContent(
  files: UploadedFile[],
  questionCount: number,
  difficulty: Difficulty,
): Anthropic.Beta.BetaContentBlockParam[] {
  if (files.length === 0) {
    throw new QuizError("Upload at least one photo or PDF.", 400);
  }

  const blocks: Anthropic.Beta.BetaContentBlockParam[] = files.map((file) => {
    const data = file.buffer.toString("base64");
    if (file.mimetype === "application/pdf") {
      return {
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data },
      };
    }
    if ((IMAGE_TYPES as readonly string[]).includes(file.mimetype)) {
      return {
        type: "image",
        source: { type: "base64", media_type: file.mimetype as ImageType, data },
      };
    }
    throw new QuizError(
      `"${file.originalname}" isn't a supported file. Use JPG, PNG, WEBP, GIF or PDF.`,
      400,
    );
  });

  blocks.push({
    type: "text",
    text: `Make a practice test with ${questionCount} questions from the material above.\n${DIFFICULTY_HINTS[difficulty]}`,
  });
  return blocks;
}

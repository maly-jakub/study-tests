import type { GenerateQuiz } from "./generate.js";
import { buildUserContent } from "./prompt.js";
import { normalizeQuiz, type Focus, type RawQuiz } from "./quiz.js";

const SAMPLE: RawQuiz = {
  title: "Sample test (mock mode)",
  questions: [
    {
      question: "What does the mitochondria produce?",
      options: ["Proteins", "ATP (energy)", "DNA", "Glucose"],
      correctIndex: 1,
      explanation: "The notes say mitochondria turn glucose into ATP, the cell's energy.",
      kind: "fact",
    },
    {
      question: "Which part of the cell holds the DNA?",
      options: ["Nucleus", "Cell membrane", "Ribosome", "Vacuole"],
      correctIndex: 0,
      explanation: "The nucleus is described as the control centre that stores DNA.",
      kind: "fact",
    },
    {
      question: "What do ribosomes make?",
      options: ["Fat", "Sugar", "Proteins", "Water"],
      correctIndex: 2,
      explanation: "Ribosomes build proteins from instructions copied from DNA.",
      kind: "fact",
    },
    {
      question: "A poison stops a cell's mitochondria from working. What will the cell run short of first?",
      options: ["Energy", "DNA", "Its cell wall", "Water"],
      correctIndex: 0,
      explanation:
        "Mitochondria are where the cell makes ATP, its energy. Without them, the cell loses its energy supply first.",
      kind: "understanding",
    },
    {
      question: "Which structure do plant cells have but animal cells don't?",
      options: ["Nucleus", "Cell wall", "Mitochondria", "Cytoplasm"],
      correctIndex: 1,
      explanation: "Only plant cells have a rigid cell wall made of cellulose.",
      kind: "fact",
    },
    {
      question: "Why does a plant cell keep its shape better than an animal cell?",
      options: [
        "It has a rigid cell wall around the membrane",
        "It has more mitochondria",
        "Its nucleus is bigger",
        "It has no cytoplasm",
      ],
      correctIndex: 0,
      explanation:
        "The cell wall is rigid and made of cellulose, so it holds the cell's shape. Animal cells only have a flexible membrane.",
      kind: "understanding",
    },
    {
      question: "What controls what goes in and out of the cell?",
      options: ["Cell membrane", "Nucleus", "Chloroplast", "Ribosome"],
      correctIndex: 0,
      explanation: "The cell membrane is selectively permeable and controls traffic.",
      kind: "fact",
    },
  ],
};

const WANTED_KIND: Record<Focus, string | undefined> = {
  facts: "fact",
  understanding: "understanding",
  mix: undefined,
};

/**
 * A fake AI for building the app without an API key (MOCK_AI=1).
 * It still checks the uploaded files, then always returns the same sample test
 * (only its fact or understanding questions, if one kind was asked for).
 */
export const mockGenerator: GenerateQuiz = async (files, { questionCount, difficulty, focus }) => {
  buildUserContent(files, questionCount, difficulty, focus);
  await new Promise((resolve) => setTimeout(resolve, 1200)); // feel like a real request
  const wanted = WANTED_KIND[focus];
  const questions = SAMPLE.questions.filter((q) => !wanted || q.kind === wanted);
  return normalizeQuiz({ ...SAMPLE, questions }, questionCount);
};

import type { GenerateQuiz } from "./generate.js";
import { buildUserContent } from "./prompt.js";
import { normalizeQuiz, type RawQuiz } from "./quiz.js";

const SAMPLE: RawQuiz = {
  title: "Sample test (mock mode)",
  questions: [
    {
      question: "What does the mitochondria produce?",
      options: ["Proteins", "ATP (energy)", "DNA", "Glucose"],
      correctIndex: 1,
      explanation: "The notes say mitochondria turn glucose into ATP, the cell's energy.",
    },
    {
      question: "Which part of the cell holds the DNA?",
      options: ["Nucleus", "Cell membrane", "Ribosome", "Vacuole"],
      correctIndex: 0,
      explanation: "The nucleus is described as the control centre that stores DNA.",
    },
    {
      question: "What do ribosomes make?",
      options: ["Fat", "Sugar", "Proteins", "Water"],
      correctIndex: 2,
      explanation: "Ribosomes build proteins from instructions copied from DNA.",
    },
    {
      question: "Which structure do plant cells have but animal cells don't?",
      options: ["Nucleus", "Cell wall", "Mitochondria", "Cytoplasm"],
      correctIndex: 1,
      explanation: "Only plant cells have a rigid cell wall made of cellulose.",
    },
    {
      question: "What controls what goes in and out of the cell?",
      options: ["Cell membrane", "Nucleus", "Chloroplast", "Ribosome"],
      correctIndex: 0,
      explanation: "The cell membrane is selectively permeable and controls traffic.",
    },
  ],
};

/**
 * A fake AI for building the app without an API key (MOCK_AI=1).
 * It still checks the uploaded files, then always returns the same sample test.
 */
export const mockGenerator: GenerateQuiz = async (files, { questionCount, difficulty }) => {
  buildUserContent(files, questionCount, difficulty);
  await new Promise((resolve) => setTimeout(resolve, 1200)); // feel like a real request
  return normalizeQuiz(SAMPLE, questionCount);
};

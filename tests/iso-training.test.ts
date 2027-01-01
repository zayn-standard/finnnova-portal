import { describe, expect, it } from "vitest";
import { TRAINING_KEYS, TRAINING_QUESTIONS, gradeTraining } from "@/lib/iso/training";

describe("partner training quiz", () => {
  it("has a correct answer among the options of every question", () => {
    for (const question of TRAINING_QUESTIONS) {
      expect(question.options.map((option) => option.value)).toContain(question.answer);
    }
    expect(new Set(TRAINING_KEYS).size).toBe(TRAINING_QUESTIONS.length);
  });

  it("passes only when every answer is right", () => {
    const right = Object.fromEntries(TRAINING_QUESTIONS.map((question) => [question.key, question.answer]));
    expect(gradeTraining(right)).toEqual({ score: TRAINING_QUESTIONS.length, total: TRAINING_QUESTIONS.length, passed: true });
    const oneWrong = { ...right, q6: "half" };
    expect(gradeTraining(oneWrong).passed).toBe(false);
    expect(gradeTraining(oneWrong).score).toBe(TRAINING_QUESTIONS.length - 1);
    expect(gradeTraining({}).score).toBe(0);
  });

  it("never teaches a settlement number or legal advice", () => {
    const q6 = TRAINING_QUESTIONS.find((question) => question.key === "q6");
    expect(q6?.options.find((option) => option.value === q6.answer)?.label).toMatch(/No number/);
    const q5 = TRAINING_QUESTIONS.find((question) => question.key === "q5");
    expect(q5?.options.find((option) => option.value === q5.answer)?.label).toMatch(/not a law firm/);
  });
});

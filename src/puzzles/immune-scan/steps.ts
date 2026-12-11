import type { QuizStep } from "../_shared/types";

/**
 * STAGE 3-1 · 면역 분석 단말 — 문제 준비 중 (학생 제작 문제를 받으면 여기에 넣는다)
 * 보안코드 3번 자리 = 1
 */
export const DIGIT = "1";

export const STEPS: QuizStep[] = [
  {
    kind: "choice",
    prompt: "이 장치의 문제는 아직 준비 중이에요. 학생들이 만든 문제가 곧 들어올 거예요.",
    options: ["다음으로 넘어가기"],
    answer: 0,
  },
];

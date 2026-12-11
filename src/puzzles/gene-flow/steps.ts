import type { QuizStep } from "../_shared/types";

/**
 * STAGE 1 · DNA 분석기 — 효소의 특성. 학생 제작 문제 1-2.
 * 보안코드 2번 자리 = 2
 */
export const DIGIT = "2";

export const STEPS: QuizStep[] = [
  {
    kind: "choice",
    prompt: "효소에 대한 설명으로 옳은 번호는?",
    options: [
      "1. 화학 반응을 느리게 한다.",
      "2. 모든 온도에서 동일하게 작용한다.",
      "3. 생명체의 화학 반응을 촉진한다.",
      "4. 반응이 끝나면 항상 사라진다.",
    ],
    answer: 2,
  },
];

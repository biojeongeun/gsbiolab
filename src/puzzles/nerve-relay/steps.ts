import type { QuizStep } from "../_shared/types";

/**
 * STAGE 3-1 · 혈액형 판정기 — ABO식 혈액형 판정과 항원 항체 반응. 학생 제작 문제 3-1-1.
 * 보안코드 1번 자리 = 5
 */
export const DIGIT = "5";

/** 혈액형 판정 결과 표 (정적 HTML, 사용자 입력 아님) */
const FIGURE = `
<div class="lq-sheet lq-sheet-stack">
  <p class="lq-sheet-lead">학생 A, B, C의 혈액을 표준 항 A 혈청(응집소 α)과 표준 항 B 혈청(응집소 β)에 반응시킨 결과이다.</p>
  <table class="lq-table lq-center">
    <tr><th></th><th>항 A 혈청</th><th>항 B 혈청</th></tr>
    <tr><th>학생 A</th><td>+ 응집됨</td><td>− 응집 안 됨</td></tr>
    <tr><th>학생 B</th><td>− 응집 안 됨</td><td>+ 응집됨</td></tr>
    <tr><th>학생 C</th><td>− 응집 안 됨</td><td>− 응집 안 됨</td></tr>
  </table>
</div>`;

export const STEPS: QuizStep[] = [
  {
    kind: "choice",
    prompt: "혈액형 판정 결과와 항원 항체 반응에 대한 설명으로 옳은 것은? (단, Rh식 혈액형은 고려하지 않는다.)",
    figure: FIGURE,
    options: [
      "① 학생 C의 적혈구 표면에는 응집원 A와 B가 모두 존재한다.",
      "② 학생 A의 혈장에는 응집소 α가 존재한다.",
      "③ 학생 B의 혈액을 학생 C에게 다량 수혈해도 체내 응집 반응이 일어나지 않는다.",
      "④ 학생 A의 혈장과 학생 B의 적혈구를 섞으면 응집 반응이 일어나지 않는다.",
      "⑤ 학생 C의 혈장을 학생 A의 적혈구와 섞으면 응집 반응이 일어난다.",
    ],
    answer: 4,
  },
];

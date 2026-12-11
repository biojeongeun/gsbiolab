import type { QuizStep } from "../_shared/types";

/**
 * STAGE 3-2 · 비상 발전기 — 해당 과정에서 필요한 물질과 ATP 생성·소비. 학생 제작 문제 3-2-1.
 * 원래 학생 정답은 ㄱ, ㄴ, ㄷ이었으나 실험 결과 표(Ⅴ = 2)와 맞지 않아 선생님 결정으로 정답을 ㄷ으로 바로잡음.
 * (㉠ 포도당, ㉡ ATP, ㉢ 과당 2인산, ⓐ = 1)
 * 보안코드 1번 자리 = 3
 */
export const DIGIT = "3";

/** 실험 과정 + 결과 표 + ㄱ·ㄴ·ㄷ 진술 (정적 HTML, 사용자 입력 아님) */
const FIGURE = `
<div class="lq-sheet lq-sheet-stack lq-sheet-tight">
  <ul class="lq-statements">
    <li>(가) 해당 과정에 필요한 효소, 조효소, ADP, 무기 인산(Pi)이 포함된 수용액을 시험관 Ⅰ~Ⅵ에 넣는다.</li>
    <li>(나) Ⅰ~Ⅵ에 물질을 표와 같이 첨가한다. (㉠~㉢은 ATP, 포도당, 과당 2인산을 순서 없이 나타낸 것이다.)</li>
    <li>(다) 일정 시간이 지난 후, 각 시험관에서 생성된 피루브산의 총량을 측정한다.</li>
  </ul>
  <div class="lq-sheet">
    <table class="lq-table lq-center">
      <tr><th rowspan="2">시험관</th><th colspan="3">첨가한 물질의 양(상댓값)</th><th rowspan="2">생성된 피루브산의<br>총량(상댓값)</th></tr>
      <tr><th>㉠</th><th>㉡</th><th>㉢</th></tr>
      <tr><th>Ⅰ</th><td>1</td><td>0</td><td>0</td><td>0</td></tr>
      <tr><th>Ⅱ</th><td>0</td><td>1</td><td>0</td><td>0</td></tr>
      <tr><th>Ⅲ</th><td>0</td><td>0</td><td>1</td><td>1</td></tr>
      <tr><th>Ⅳ</th><td>1</td><td>1</td><td>0</td><td>1</td></tr>
      <tr><th>Ⅴ</th><td>1</td><td>0</td><td>1</td><td>2</td></tr>
      <tr><th>Ⅵ</th><td>0</td><td>1</td><td>1</td><td>ⓐ</td></tr>
    </table>
    <ul class="lq-statements">
      <li>(단, 제시된 조건 이외는 고려하지 않는다.)</li>
      <li>ㄱ. ㉠은 ATP이다.</li>
      <li>ㄴ. ⓐ는 2이다.</li>
      <li>ㄷ. 2분자의 피루브산이 생성될 때,<br>(사용된 ATP 분자 수) / (생성된 ATP 분자 수)는<br>Ⅲ에서가 Ⅳ에서보다 작다.</li>
    </ul>
  </div>
</div>`;

export const STEPS: QuizStep[] = [
  {
    kind: "choice",
    prompt: "해당 과정에서 필요한 물질과 ATP 생성 및 소비에 대한 설명으로 옳은 것만을 보기에서 있는 대로 고른 것은?",
    figure: FIGURE,
    options: ["① ㄱ", "② ㄷ", "③ ㄱ, ㄴ", "④ ㄴ, ㄷ", "⑤ ㄱ, ㄴ, ㄷ"],
    answer: 1,
  },
];

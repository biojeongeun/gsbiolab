import type { QuizStep } from "../_shared/types";

/**
 * STAGE 3-1 · 막 수송 분석기 — 세포막을 통한 물질의 이동 방식(단순 확산·촉진 확산·능동 수송).
 * 학생 제작 문제 3-1-3. 보안코드 3번 자리 = 1
 */
export const DIGIT = "1";

/** 물질 A·B·C 관찰 결과 + ㄱ·ㄴ·ㄷ 진술 (정적 HTML, 사용자 입력 아님) */
const FIGURE = `
<div class="lq-sheet lq-sheet-stack">
  <p class="lq-sheet-lead">세포막을 통한 물질 A, B, C의 이동을 관찰한 실험 결과는 다음과 같다.</p>
  <ul class="lq-statements">
    <li>물질 A: 막단백질을 이용하지 않고, 농도가 높은 쪽에서 낮은 쪽으로 이동한다.</li>
    <li>물질 B: 막단백질을 이용하며, 농도가 높은 쪽에서 낮은 쪽으로 이동한다.</li>
    <li>물질 C: 막단백질을 이용하며, 농도가 낮은 쪽에서 높은 쪽으로 이동한다.</li>
  </ul>
  <ul class="lq-statements">
    <li>ㄱ. 물질 A와 B는 모두 ATP를 소비하지 않는 수동 수송에 해당한다.</li>
    <li>ㄴ. 물질 B는 농도 차이가 사라지면 농도 기울기에 따른 순이동이 일어나지 않는다.</li>
    <li>ㄷ. 물질 C는 ATP를 소비하지 않고도 농도 기울기에 거슬러 이동할 수 있다.</li>
  </ul>
</div>`;

export const STEPS: QuizStep[] = [
  {
    kind: "choice",
    prompt: "세포막을 통한 물질의 이동 방식(단순 확산, 촉진 확산, 능동 수송)에 대한 설명으로 옳은 것만을 보기에서 있는 대로 고른 것은?",
    figure: FIGURE,
    options: ["① ㄱ", "② ㄴ", "③ ㄱ, ㄴ", "④ ㄱ, ㄷ", "⑤ ㄴ, ㄷ"],
    answer: 2,
  },
];

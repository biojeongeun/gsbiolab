import type { QuizStep } from "../_shared/types";

/**
 * STAGE 1 · 생태 수조 — 영양 단계별 에너지 양과 에너지 효율. 학생 제작 문제 1-3.
 * 보안코드 3번 자리 = 3
 */
export const DIGIT = "3";

/** 영양 단계별 보유 에너지 양 표 + ㄱ·ㄴ·ㄷ 진술 (정적 HTML, 사용자 입력 아님) */
const FIGURE = `
<div class="lq-sheet">
  <table class="lq-table">
    <caption>영양 단계별 보유 에너지 양</caption>
    <tr><th>생산자</th><td>20,000</td></tr>
    <tr><th>1차 소비자</th><td>2,000</td></tr>
    <tr><th>2차 소비자</th><td>150</td></tr>
    <tr><th>3차 소비자</th><td>15</td></tr>
  </table>
  <ul class="lq-statements">
    <li>ㄱ. 1차 소비자의 에너지 효율은 10%이다.</li>
    <li>ㄴ. 상위 영양 단계로 갈수록 보유한 에너지 양은 증가한다.</li>
    <li>ㄷ. 2차 소비자에서 3차 소비자로의 에너지 효율은 10%이다.</li>
  </ul>
</div>`;

export const STEPS: QuizStep[] = [
  {
    kind: "choice",
    prompt: "영양 단계별 보유 에너지 양과 에너지 효율에 대한 설명으로 옳은 것만을 보기에서 있는 대로 고른 것은?",
    figure: FIGURE,
    options: ["① ㄱ", "② ㄴ", "③ ㄱ, ㄷ", "④ ㄴ, ㄷ", "⑤ ㄱ, ㄴ, ㄷ"],
    answer: 2,
  },
];

import type { QuizStep } from "../_shared/types";

/**
 * STAGE 3-2 · 전자 전달계 제어기 — 세포 호흡의 전자 전달계와 ATP 합성. 학생 제작 문제 3-2-2.
 * 보안코드 2번 자리 = 0
 */
export const DIGIT = "0";

/** 상황 설명 + ㄱ·ㄴ·ㄷ·ㄹ 진술 (정적 HTML, 사용자 입력 아님) */
const FIGURE = `
<div class="lq-sheet lq-sheet-stack">
  <p class="lq-sheet-lead">미토콘드리아에서 세포 호흡이 정상적으로 일어나는 상황과 전자 전달계가 억제된 상황을 비교하였다.</p>
  <ul class="lq-statements">
    <li>ㄱ. 전자 전달계가 억제되면 NADH가 NAD⁺로 산화되는 과정이 감소한다.</li>
    <li>ㄴ. 전자 전달계가 억제되면 미토콘드리아 막 사이 공간에 축적되는 H⁺의 양이 감소하여 ATP 합성이 줄어들 수 있다.</li>
    <li>ㄷ. 산소가 부족해지면 전자 전달계에서 산소가 최종 전자 수용체로 작용하는 과정이 원활하게 일어나지 않는다.</li>
    <li>ㄹ. ATP 합성 효소를 통한 H⁺의 이동이 차단되더라도 전자 전달계는 이전과 동일한 속도로 작동한다.</li>
  </ul>
</div>`;

export const STEPS: QuizStep[] = [
  {
    kind: "choice",
    prompt: "세포 호흡에서 전자 전달계와 ATP 합성 과정에 대한 설명으로 옳은 것만을 보기에서 있는 대로 고른 것은?",
    figure: FIGURE,
    options: ["① ㄱ, ㄴ", "② ㄱ, ㄷ", "③ ㄴ, ㄹ", "④ ㄱ, ㄴ, ㄷ", "⑤ ㄱ, ㄴ, ㄷ, ㄹ"],
    answer: 3,
  },
];

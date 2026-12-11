import type { QuizStep } from "../_shared/types";

/**
 * STAGE 3-1 · 세포 호흡 분석기 — 세포 호흡의 단계별 과정과 특징. 학생 제작 문제 3-1-2.
 * 보안코드 2번 자리 = 2
 */
export const DIGIT = "2";

/** (가)~(다) 단계 설명 + ㄱ·ㄴ·ㄷ 진술 (정적 HTML, 사용자 입력 아님) */
const FIGURE = `
<div class="lq-sheet lq-sheet-stack">
  <p class="lq-sheet-lead">포도당 1분자가 세포 호흡으로 분해되는 과정은 (가)~(다) 세 단계로 나뉜다.</p>
  <ul class="lq-statements">
    <li>(가): 세포질에서 포도당이 피루브산으로 분해되며 ATP가 순수하게 2분자 생성된다.</li>
    <li>(나): 미토콘드리아 기질에서 피루브산이 분해되며 CO₂가 방출되고, NADH와 FADH₂가 생성된다.</li>
    <li>(다): 미토콘드리아 내막에서 NADH와 FADH₂의 전자가 전달되고, 마지막에 O₂가 H₂O로 바뀐다. 이 단계에서 ATP 대부분이 합성된다.</li>
  </ul>
  <ul class="lq-statements">
    <li>ㄱ. (가)는 산소가 있어야만 일어난다.</li>
    <li>ㄴ. (나)에서 포도당의 탄소가 CO₂로 방출된다.</li>
    <li>ㄷ. (다)에서 생성되는 ATP의 양은 (가)보다 적다.</li>
  </ul>
</div>`;

export const STEPS: QuizStep[] = [
  {
    kind: "choice",
    prompt: "세포 호흡의 단계별 과정과 특징에 대한 설명으로 옳은 것만을 보기에서 있는 대로 고른 것은?",
    figure: FIGURE,
    options: ["① ㄱ", "② ㄴ", "③ ㄱ, ㄷ", "④ ㄴ, ㄷ", "⑤ ㄱ, ㄴ, ㄷ"],
    answer: 1,
  },
];

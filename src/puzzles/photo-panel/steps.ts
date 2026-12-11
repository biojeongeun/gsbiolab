import type { QuizStep } from "../_shared/types";

/**
 * STAGE 3-2 · 효소 반응 제어기 — 경쟁적 저해와 비경쟁적 저해. 학생 제작 문제 3-2-3.
 * 보안코드 3번 자리 = 2
 */
export const DIGIT = "2";

/** 실험 결과 + ㄱ·ㄴ·ㄷ 진술 (정적 HTML, 사용자 입력 아님) */
const FIGURE = `
<div class="lq-sheet lq-sheet-stack">
  <p class="lq-sheet-lead">어떤 효소 반응에서 기질 농도에 따른 반응 속도를 측정하였더니, 저해제 A와 B를 각각 첨가했을 때 다음과 같은 결과가 나타났다.</p>
  <ul class="lq-statements">
    <li>저해제 A 첨가 시: 기질의 농도를 매우 높여주면, 저해제가 없을 때의 최고 반응 속도와 같은 속도에 도달할 수 있다.</li>
    <li>저해제 B 첨가 시: 기질의 농도를 아무리 높여도 최고 반응 속도가 저해제가 없을 때보다 낮다.</li>
  </ul>
  <ul class="lq-statements">
    <li>ㄱ. 저해제 A는 효소의 활성 부위가 아닌 다른 부위에 결합한다.</li>
    <li>ㄴ. 저해제 B는 기질과 구조가 유사하여 효소의 활성 부위를 두고 기질과 경쟁한다.</li>
    <li>ㄷ. 저해제 A는 경쟁적 저해제에 해당하고, 저해제 B는 비경쟁적 저해제에 해당한다.</li>
  </ul>
</div>`;

export const STEPS: QuizStep[] = [
  {
    kind: "choice",
    prompt: "효소의 작용을 방해하는 저해제의 종류(경쟁적 저해와 비경쟁적 저해)에 대한 설명으로 옳은 것만을 보기에서 있는 대로 고른 것은?",
    figure: FIGURE,
    options: ["① ㄱ", "② ㄷ", "③ ㄱ, ㄴ", "④ ㄴ, ㄷ", "⑤ ㄱ, ㄴ, ㄷ"],
    answer: 1,
  },
];

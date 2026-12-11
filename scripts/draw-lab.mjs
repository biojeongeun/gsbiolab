#!/usr/bin/env node
/**
 * 생명과학 연구소 방 배경 + 장치 스프라이트를 **코드로 그린다** (SVG → PNG, resvg).
 *
 * 왜 코드인가: 무료 이미지 생성기(Pollinations)로 뽑은 방은 워터마크·흐린 3D·배치 무시로
 * 쓸 수 없었다(2026-11-06 실측). 코드로 그리면 벽 스크린·관찰창·격리 철문의 위치가
 * 타일 좌표로 정확히 정해지고, 히트박스(blocks)·상호작용 지점이 그림과 어긋나지 않는다.
 * 나중에 생성 이미지로 교체하려면 같은 파일명으로 assets-src/rooms/ 에 넣고
 * 맵의 background 캘리브레이션만 다시 잡으면 된다.
 *
 * 산출물
 *   assets-src/rooms/room-lab.png         STAGE 1 — 평화로운 도시의 연구소 (밝음)
 *   assets-src/rooms/room-qz-1~3.png      STAGE 3 — 아포칼립스 도시 격리 구역 3곳 (어두움)
 *   assets-src/gen/dev-*.png              조사 가능한 장치 스프라이트 (asset-scale 2)
 *
 * 좌표계: 월드 px (타일 128×64, 타일 (0,0) 중심 = 원점). 그림은 절반 해상도로 래스터해
 * 게임에서 2배(nearest)로 키운다 → 픽셀아트 질감. 방 배경의 offset/scale은 콘솔에 찍힌다.
 *
 * 사용: node scripts/draw-lab.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tokens = JSON.parse(readFileSync(join(root, "design-tokens.json"), "utf8"));
const C = tokens.color;
const TW = tokens.tile.w / 2; // 64
const TH = tokens.tile.h / 2; // 32
const RES = 0.5; // 래스터 해상도 (게임 표시 배율 = 1/RES)

export const N = 12; // 방 한 변 타일 수 (맵 cols/rows와 동기)
/** 방 밖으로 이어 그리는 복도 칸 수 — 21:9 울트라와이드까지 양옆이 비지 않을 만큼 */
const WIDE = 13;
const WH = 380; // 벽 높이 (월드 px) — 캐릭터 250px 대비 1.5배

const iso = (x, y, z = 0) => [(x - y) * TW, (x + y) * TH - z];
const pts = (arr) => arr.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
const poly = (arr, fill, extra = "") => `<polygon points="${pts(arr)}" fill="${fill}" ${extra}/>`;

/** 색 밝기 조절 (#rrggbb, k>1 밝게) */
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** 아이소 상자 — 바닥 사각형 [x0,x1]×[y0,y1] (타일), 높이 h(px), 바닥 높이 z0 */
function box(x0, y0, x1, y1, h, top, z0 = 0, opts = {}) {
  const left = opts.left ?? shade(top, 0.78); // 남서면 (x=x0..x1, y=y1)
  const right = opts.right ?? shade(top, 0.62); // 남동면 (x=x1, y=y0..y1)
  const z1 = z0 + h;
  const stroke = opts.stroke ? `stroke="${opts.stroke}" stroke-width="${opts.sw ?? 1.5}" stroke-linejoin="round"` : "";
  return [
    poly([iso(x0, y1, z0), iso(x1, y1, z0), iso(x1, y1, z1), iso(x0, y1, z1)], left, stroke),
    poly([iso(x1, y0, z0), iso(x1, y1, z0), iso(x1, y1, z1), iso(x1, y0, z1)], right, stroke),
    poly([iso(x0, y0, z1), iso(x1, y0, z1), iso(x1, y1, z1), iso(x0, y1, z1)], top, stroke),
  ].join("");
}

/** 원기둥 (아이소 타원) — 중심 (x,y) 타일, 반지름 r(타일), 높이 h */
function cylinder(x, y, r, h, body, z0 = 0, opts = {}) {
  const [cx, cyb] = iso(x, y, z0);
  const [, cyt] = iso(x, y, z0 + h);
  const rx = r * TW * 1.41;
  const ry = r * TH * 1.41;
  const topFill = opts.top ?? shade(body, 1.15);
  const op = opts.opacity != null ? `opacity="${opts.opacity}"` : "";
  return `<g ${op}>
    <path d="M${cx - rx},${cyb} L${cx - rx},${cyt} A${rx},${ry} 0 0 1 ${cx + rx},${cyt} L${cx + rx},${cyb} A${rx},${ry} 0 0 1 ${cx - rx},${cyb} Z" fill="${body}"/>
    <ellipse cx="${cx}" cy="${cyt}" rx="${rx}" ry="${ry}" fill="${topFill}"/>
  </g>`;
}

/** 벽면 셰어 변환 — 왼벽(x=-0.5): u가 +y 방향, 오른벽(y=-0.5): u가 +x 방향. u 1타일 = 64 로컬px */
function wallG(side, at, zTop, inner) {
  const [ex, ey] = side === "L" ? iso(-0.5, at, zTop) : iso(at, -0.5, zTop);
  const a = side === "L" ? -1 : 1;
  return `<g transform="matrix(${a},0.5,0,1,${ex.toFixed(1)},${ey.toFixed(1)})">${inner}</g>`;
}
/** 왼벽 스크린용 글자 — 왼벽은 좌우가 뒤집혀 그려지므로 글자만 다시 뒤집는다 */
const flipText = (x, y, s, fill, size = 18) =>
  `<text transform="translate(${x},${y}) scale(-1,1)" text-anchor="middle" font-family="Consolas, monospace" font-weight="700" font-size="${size}" fill="${fill}">${s}</text>`;

// ───────────────────────────── 방 배경 ─────────────────────────────

/**
 * STAGE 3 구역별 연구소 — 같은 벽·같은 충돌 자리에 구역 특색만 바꿔 그린다.
 *   light   비상등·바닥 물든 빛 색      screen  왼벽 스크린 내용
 *   sign    왼벽 앞 연구팀 간판           props   벽가·막힌 칸 위 소품 (blocks 안쪽에만 둔다)
 */
const ZONES = {
  // 3-1 생명 현상 연구팀 — 혈액형·세포 호흡·막 수송: 병실 같은 연구실, 붉은 비상등, 혈액형 판정판과 세포막, 심전도
  "qz-1": {
    light: () => C["danger"],
    sign: "생명 현상 연구팀",
    screen: (W, H, g) => {
      const s = [];
      // 혈액형 판정판 — 항A·항B 두 줄, 시료 두 개 (응집 = 알갱이)
      const clump = (x, y) => [[-8, -4], [-2, 5], [6, -6], [8, 4], [0, -9], [-7, 7]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${y + dy}" r="4" fill="${C["danger"]}"/>`).join("");
      // 왼벽은 좌우가 뒤집히므로 x가 큰 쪽이 화면 왼쪽 — 항A를 100에 둬야 왼쪽에 보인다
      for (const [col, x] of [[C["spectrum-blue"], 100], [C["warn"], 42]]) {
        s.push(flipText(x, 26, x === 100 ? "A" : "B", col, 20));
        for (const [row, y] of [[0, 62], [1, 116]]) {
          s.push(`<circle cx="${x}" cy="${y}" r="21" fill="${shade(C["white"], 0.3)}" stroke="${col}" stroke-width="3"/>`);
          const agg = (x === 100 && row === 0) || (x === 42 && row === 1);
          s.push(agg ? clump(x, y) : `<circle cx="${x}" cy="${y}" r="13" fill="${C["danger"]}" opacity="0.55"/>`);
        }
      }
      // 세포막 — 인지질 이중층 + 통로 단백질 + 펌프, 물질이 드나드는 화살표
      const bx = 140, bw = W * 0.72 - 150, by = 64;
      s.push(bilayer(bx, by, bw, 9, C["warn"], C["steel"], [[bx + 50, bx + 72], [bx + bw - 44, bx + bw - 18]]));
      s.push(`<rect x="${bx + 50}" y="${by - 8}" width="22" height="40" rx="4" fill="${C["hologram"]}"/><rect x="${bx + bw - 44}" y="${by - 10}" width="26" height="44" rx="6" fill="${C["fire"]}"/>`);
      s.push(arrow(bx + 61, by - 30, bx + 61, by + 50, g, 3), arrow(bx + bw - 31, by + 54, bx + bw - 31, by - 30, C["toxic"], 3));
      for (const [dx, dy] of [[14, -24], [100, -26], [30, 52], [120, 50]]) s.push(`<circle cx="${bx + dx}" cy="${by + dy}" r="4" fill="${C["screen-bright"]}"/>`);
      // 심전도 — 화면 아래 전체
      let ecg = "";
      for (let x = 8; x < W * 0.72; x += 4) {
        const ph = x % 90;
        const y = H - 34 + (ph > 40 && ph < 46 ? -34 : ph >= 46 && ph < 50 ? 18 : ph > 56 && ph < 66 ? -6 : 0);
        ecg += `${x === 8 ? "M" : "L"}${x},${y} `;
      }
      s.push(`<path d="${ecg}" stroke="${C["danger"]}" stroke-width="2.5" fill="none"/>`);
      return s.join("");
    },
    props: () => {
      const o = [];
      // 왼벽 앞: 이동식 침대 (흰 시트·베개)
      o.push(box(-0.4, 8.4, 0.6, 11.2, 46, shade(C["steel"], 0.7), 0));
      o.push(box(-0.35, 8.45, 0.55, 11.15, 14, shade(C["screen-bright"], 0.55), 46));
      o.push(box(-0.25, 10.4, 0.45, 11.0, 12, shade(C["white"], 0.6), 60));
      // 넘어진 수액 걸이 + 바구니 (상자 자리)
      o.push(box(0.7, 10.1, 1.5, 10.9, 24, shade(C["steel-dark"], 0.9), 0));
      o.push(cylinder(1.1, 10.5, 0.12, 18, shade(C["hologram"], 0.6), 24, { opacity: 0.8 }));
      // 바리케이드: 의약품 상자 더미 (적십자 대신 흰 띠)
      o.push(box(8.3, -0.45, 9.0, 0.35, 110, shade(C["white"], 0.45), 0));
      o.push(box(8.35, -0.4, 8.95, 0.3, 60, shade(C["white"], 0.55), 110));
      o.push(box(8.3, -0.45, 9.0, 0.35, 10, shade(C["danger"], 0.6), 60));
      return o.join("");
    },
  },
  // 3-2 생명 에너지 연구팀 — 해당 과정·전자 전달계·효소 저해: 배관과 발전 설비, 호박색 경고등, 시약 선반
  "qz-2": {
    light: () => C["warn"],
    sign: "생명 에너지 연구팀",
    screen: (W, H, g) => {
      const s = [];
      // 마이토콘드리아 (왼쪽) — 바깥막 + 주름진 내막(크리스타)
      const mx = W * 0.24, my = H * 0.42;
      s.push(`<ellipse cx="${mx}" cy="${my}" rx="80" ry="40" fill="${C["fire"]}" fill-opacity="0.25" stroke="${C["fire"]}" stroke-width="3"/>`);
      let cr = `M${mx - 66},${my}`;
      for (let k = 0; k < 8; k++) cr += ` q8,${k % 2 ? 30 : -30} 16,0`;
      s.push(`<path d="${cr}" stroke="${C["warn"]}" stroke-width="2.5" fill="none"/>`);
      // 해당 과정 (가운데) — 포도당(육각형) 1 → 피루브산 2
      const px = 226, py = H * 0.42;
      s.push(hexagon(px - 36, py, 20, C["warn"], C["screen-bright"], 2));
      s.push(arrow(px - 14, py - 4, px + 14, py - 22, g, 3), arrow(px - 14, py + 4, px + 14, py + 22, g, 3));
      s.push(`<circle cx="${px + 28}" cy="${py - 26}" r="12" fill="${C["fire"]}"/><circle cx="${px + 28}" cy="${py + 26}" r="12" fill="${C["fire"]}"/>`);
      // ATP 배터리 칸 (아래) — 거의 비었다
      for (let k = 0; k < 10; k++) s.push(`<rect x="${20 + k * 26}" y="${H - 46}" width="20" height="26" rx="3" fill="${k < 2 ? C["danger"] : C["screen-bright"]}" opacity="${k < 2 ? 0.9 : 0.12}"/>`);
      // 왼벽은 좌우가 뒤집혀 그려지므로 글자만 다시 뒤집는다
      s.push(`<text transform="translate(${20 + 10 * 26 + 8},${H - 26}) scale(-1,1)" text-anchor="end" font-family="Consolas, monospace" font-weight="700" font-size="18" fill="${C["danger"]}">ATP LOW</text>`);
      return s.join("");
    },
    props: () => {
      const o = [];
      // 왼벽 앞: 시약 선반 (효소·저해제 병 두 단)
      o.push(box(-0.4, 8.4, 0.6, 11.2, 64, shade(C["steel"], 0.65), 0));
      o.push(box(-0.4, 8.4, 0.2, 11.2, 6, shade(C["steel"], 0.8), 130));
      for (const [k, fy] of [8.8, 9.3, 9.8, 10.3, 10.8].entries()) {
        o.push(cylinder(0.15, fy, 0.11, 34, shade([C["warn"], C["toxic"], C["danger"], C["spectrum-cyan"], C["fire"]][k], 0.6), 64, { opacity: 0.9 }));
        if (k % 2 === 0) o.push(cylinder(-0.1, fy + 0.2, 0.09, 30, shade(C["spectrum-violet"], 0.8), 136, { opacity: 0.85 }));
      }
      // 넘어진 가스통 (상자 자리)
      o.push(cylinder(1.1, 10.5, 0.32, 40, shade(C["warn"], 0.5), 0));
      // 바리케이드: 발전 배터리 캐비닛 (해저드 띠)
      o.push(box(8.3, -0.45, 9.0, 0.35, 190, shade(C["steel-dark"], 1.1), 0));
      o.push(box(8.3, -0.45, 9.0, 0.35, 14, C["warn"], 120));
      // 벽 위 배관 두 줄 (왼벽·오른벽 상단)
      for (const z of [345, 360]) {
        o.push(`<polyline points="${pts([iso(-0.45, 0, z), iso(-0.45, N - 0.6, z)])}" stroke="${shade(C["steel"], 0.6)}" stroke-width="9"/>`);
        o.push(`<polyline points="${pts([iso(0, -0.45, z), iso(N - 0.6, -0.45, z)])}" stroke="${shade(C["steel"], 0.7)}" stroke-width="9"/>`);
      }
      return o.join("");
    },
  },
  // 3-3 최신 생명과학 뉴스 아카이브 — 광유전학·조절 T세포·염기 편집 속보: 서버랙과 기록 상자, 차가운 보랏빛 비상등
  "qz-3": {
    light: () => C["spectrum-violet"],
    sign: "뉴스 아카이브",
    screen: (W, H, g) => {
      const s = [];
      const R = W * 0.72;
      // 속보 띠
      s.push(`<rect x="8" y="8" width="${R - 8}" height="32" fill="${C["danger"]}" opacity="0.85"/>`);
      s.push(flipText(R / 2 + 4, 31, "BREAKING · BIO NEWS", C["screen-bright"], 19));
      // 기사 썸네일 세 칸 — ① 빛 + 신경세포 ② Y자 항체 + T세포 ③ 간 + 염기 한 칸
      const tw = (R - 32) / 3, ty = 52, th = 104;
      for (let k = 0; k < 3; k++) {
        const tx = 8 + k * (tw + 8), mx = tx + tw / 2, my = ty + th / 2;
        s.push(`<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="${C["bg-void"]}" opacity="0.55" stroke="${g}" stroke-opacity="0.5"/>`);
        if (k === 0) {
          s.push(`<polygon points="${mx - 6},${ty + 6} ${mx + 6},${ty + 6} ${mx + 30},${my + 10} ${mx - 30},${my + 10}" fill="${C["spectrum-blue"]}" opacity="0.5"/>`);
          s.push(`<circle cx="${mx}" cy="${my + 6}" r="12" fill="${C["screen-bright"]}"/>`);
          for (const a of [2.4, 3.2, 0.2, 1.0]) s.push(`<line x1="${mx}" y1="${my + 6}" x2="${mx + Math.cos(a) * 30}" y2="${my + 6 + Math.sin(a) * 30}" stroke="${C["screen-bright"]}" stroke-width="3"/>`);
        } else if (k === 1) {
          s.push(`<path d="M${mx - 18},${my + 36} L${mx - 18},${my + 6} L${mx - 32},${my - 18} M${mx - 18},${my + 6} L${mx - 4},${my - 18}" stroke="${C["hologram"]}" stroke-width="6" fill="none" stroke-linecap="round"/>`);
          s.push(`<circle cx="${mx + 18}" cy="${my - 4}" r="17" fill="${C["spectrum-cyan"]}" opacity="0.85"/><circle cx="${mx + 18}" cy="${my - 4}" r="7" fill="${C["spectrum-violet"]}"/>`);
        } else {
          s.push(`<path d="M${mx - 30},${my - 6} Q${mx - 26},${my - 34} ${mx},${my - 30} Q${mx + 26},${my - 28} ${mx + 24},${my - 10} Q${mx + 18},${my + 14} ${mx - 8},${my + 14} Q${mx - 32},${my + 14} ${mx - 30},${my - 6} Z" fill="${shade(C["fire"], 0.6)}"/>`);
          for (let r = 0; r < 4; r++) s.push(`<line x1="${mx - 26}" y1="${my + 24 + r * 6}" x2="${mx + 26}" y2="${my + 24 + r * 6}" stroke="${r === 2 ? C["toxic"] : C["steel"]}" stroke-width="${r === 2 ? 4 : 2}"/>`);
        }
      }
      // 아래 자막 줄
      for (let k = 0; k < 2; k++) s.push(`<rect x="8" y="${H - 40 + k * 14}" width="${R - 8 - k * 90}" height="6" fill="${g}" opacity="${0.5 - k * 0.2}"/>`);
      return s.join("");
    },
    props: () => {
      const o = [];
      // 왼벽 앞: 기록 상자 선반 + 쌓인 신문
      o.push(box(-0.4, 8.4, 0.6, 11.2, 70, shade(C["steel"], 0.6), 0));
      for (const [k, fy] of [8.6, 9.3, 10.0, 10.7].entries()) o.push(box(-0.3, fy, 0.45, fy + 0.55, 34 + (k % 2) * 12, shade(C["warn"], 0.35 + (k % 2) * 0.08), 70));
      // 쓰러진 신문 더미 (상자 자리)
      for (let k = 0; k < 4; k++) o.push(box(0.75, 10.15, 1.45, 10.85, 7, shade(C["screen-bright"], 0.55 - k * 0.05), k * 8));
      // 바리케이드 자리: 서버랙 (깜빡이는 LED 줄)
      o.push(box(8.3, -0.45, 9.0, 0.35, 230, shade(C["bg-void"], 1.6), 0));
      for (let k = 0; k < 9; k++) {
        const [lx, ly] = iso(8.6, 0.36, 30 + k * 22);
        o.push(`<rect x="${lx - 14}" y="${ly}" width="28" height="4" fill="${k % 3 ? C["spectrum-cyan"] : C["toxic"]}" opacity="0.85"/>`);
      }
      return o.join("");
    },
  },
};

function room(theme, zone = null) {
  const dark = theme === "quarantine";
  const Z = zone ? ZONES[zone] : null;
  const P = dark
    ? { wallL: C["qz-wall-shade"], wallR: C["qz-wall"], fa: C["qz-floor-a"], fb: C["qz-floor-b"], trim: C["qz-trim"], grout: shade(C["qz-floor-b"], 0.8) }
    : { wallL: C["lab-wall-shade"], wallR: C["lab-wall"], fa: C["lab-floor-a"], fb: C["lab-floor-b"], trim: C["lab-trim"], grout: shade(C["lab-floor-b"], 0.93) };
  const out = [];
  const defs = [];
  // 와이드 화면용 — 바닥과 뒷벽이 방 밖 복도로 L칸까지 이어진다. 플레이 구역(N×N)은 그대로이고
  // 바깥은 어둡게 눌러 '복도'로 보이게 한다. 카메라는 frame(N×N 방)에 맞춘다.
  const L = N + WIDE;

  // 천장·건물 너머 — 그림 전체를 먼저 칠해 둔다 (와이드 화면 위쪽 귀퉁이가 비지 않게)
  {
    const pad = 60;
    const x0 = -L * TW - 0.5 * TW - pad, x1 = L * TW + 0.5 * TW + pad;
    const y0 = -TH - WH - 0.35 * 2 * TH - pad - 40, y1 = (2 * L - 1) * TH + pad;
    const ceil = dark ? shade(C["bg-void"], 0.9) : shade(P.wallL, 0.78);
    out.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${ceil}"/>`);
    // 천장 철골 보 — 벽과 나란한 줄 몇 개
    for (let k = 0; k < 6; k++) {
      const z = WH + 60 + k * 70;
      out.push(`<polyline points="${pts([iso(-0.5 - k * 0.6, L - 0.5, z), iso(-0.5 - k * 0.6, -0.5 - k * 0.6, z), iso(L - 0.5, -0.5 - k * 0.6, z)])}" stroke="${shade(dark ? C["steel-dark"] : P.trim, dark ? 0.8 : 0.7)}" stroke-width="10" fill="none" opacity="0.5"/>`);
    }
  }

  // 바닥 타일 (방 밖 복도까지)
  for (let i = 0; i < L; i++)
    for (let j = 0; j < L; j++) {
      const f = (i + j) % 2 ? P.fa : P.fb;
      out.push(poly([iso(i - 0.5, j - 0.5), iso(i + 0.5, j - 0.5), iso(i + 0.5, j + 0.5), iso(i - 0.5, j + 0.5)], f, `stroke="${P.grout}" stroke-width="1.2"`));
    }

  // 벽 두 면 (복도까지 이어짐)
  out.push(poly([iso(-0.5, -0.5), iso(-0.5, L - 0.5), iso(-0.5, L - 0.5, WH), iso(-0.5, -0.5, WH)], P.wallL));
  out.push(poly([iso(-0.5, -0.5), iso(L - 0.5, -0.5), iso(L - 0.5, -0.5, WH), iso(-0.5, -0.5, WH)], P.wallR));
  // 벽 패널 이음매
  for (let k = 1; k < L; k += 1.5) {
    out.push(`<polyline points="${pts([iso(-0.5, k - 0.5, 18), iso(-0.5, k - 0.5, WH - 14)])}" stroke="${shade(P.wallL, 0.88)}" stroke-width="2"/>`);
    out.push(`<polyline points="${pts([iso(k - 0.5, -0.5, 18), iso(k - 0.5, -0.5, WH - 14)])}" stroke="${shade(P.wallR, 0.88)}" stroke-width="2"/>`);
  }
  // 걸레받이 + 상단 몰딩
  out.push(poly([iso(-0.5, -0.5, 0), iso(-0.5, L - 0.5, 0), iso(-0.5, L - 0.5, 18), iso(-0.5, -0.5, 18)], shade(P.trim, 0.8)));
  out.push(poly([iso(-0.5, -0.5, 0), iso(L - 0.5, -0.5, 0), iso(L - 0.5, -0.5, 18), iso(-0.5, -0.5, 18)], P.trim));
  out.push(poly([iso(-0.5, -0.5, WH - 14), iso(-0.5, L - 0.5, WH - 14), iso(-0.5, L - 0.5, WH), iso(-0.5, -0.5, WH)], shade(P.trim, 0.85)));
  out.push(poly([iso(-0.5, -0.5, WH - 14), iso(L - 0.5, -0.5, WH - 14), iso(L - 0.5, -0.5, WH), iso(-0.5, -0.5, WH)], P.trim));
  // 벽 윗면 두께 (잘린 단면)
  const T = 0.35;
  out.push(poly([iso(-0.5, -0.5, WH), iso(L - 0.5, -0.5, WH), iso(L - 0.5, -0.5 - T, WH), iso(-0.5 - T, -0.5 - T, WH), iso(-0.5 - T, L - 0.5, WH), iso(-0.5, L - 0.5, WH)], dark ? C["bg-void"] : shade(P.trim, 0.6)));

  // ── 복도 (방 밖) — 닫힌 문·벽등을 두고, 바닥·벽을 어둡게 눌러 플레이 구역과 구분한다 ──
  {
    const doorC = dark ? shade(C["steel"], 0.55) : shade(C["steel"], 1.05);
    const lampC = dark ? (Z ? Z.light() : C["danger"]) : C["white"];
    for (const at of [N + 2.5, N + 8.5]) {
      // 오른벽(복도 오른쪽)·왼벽(복도 왼쪽)에 같은 간격으로 닫힌 연구실 문
      out.push(poly([iso(at, -0.5, 0), iso(at + 1.6, -0.5, 0), iso(at + 1.6, -0.5, 250), iso(at, -0.5, 250)], doorC, `stroke="${C["steel-dark"]}" stroke-width="4"`));
      out.push(poly([iso(-0.5, at, 0), iso(-0.5, at + 1.6, 0), iso(-0.5, at + 1.6, 250), iso(-0.5, at, 250)], shade(doorC, 0.85), `stroke="${C["steel-dark"]}" stroke-width="4"`));
      for (const [lx, ly] of [[at + 0.8, -0.5], [-0.5, at + 0.8]]) {
        const [cx, cy] = iso(lx, ly, 300);
        out.push(`<rect x="${cx - 16}" y="${cy - 6}" width="32" height="10" rx="3" fill="${lampC}" opacity="${dark ? 0.9 : 0.8}"/>`);
      }
    }
    // 방 밖 바닥·벽 어둡게
    const dim = dark ? 0.5 : 0.22;
    const dimC = C["bg-void"];
    out.push(poly([iso(-0.5, N - 0.5), iso(L - 0.5, N - 0.5), iso(L - 0.5, L - 0.5), iso(-0.5, L - 0.5)], dimC, `opacity="${dim}"`));
    out.push(poly([iso(N - 0.5, -0.5), iso(L - 0.5, -0.5), iso(L - 0.5, N - 0.5), iso(N - 0.5, N - 0.5)], dimC, `opacity="${dim}"`));
    out.push(poly([iso(-0.5, N - 0.5), iso(-0.5, L - 0.5), iso(-0.5, L - 0.5, WH), iso(-0.5, N - 0.5, WH)], dimC, `opacity="${dim}"`));
    out.push(poly([iso(N - 0.5, -0.5), iso(L - 0.5, -0.5), iso(L - 0.5, -0.5, WH), iso(N - 0.5, -0.5, WH)], dimC, `opacity="${dim}"`));
  }

  // ── 왼벽: 발광하는 생물학 모식도 스크린 (y 1.6~7.4, z 120~330) ──
  {
    const y0 = 1.6, y1 = 7.4, zt = 330, zb = 120;
    const W = (y1 - y0) * 64, H = zt - zb;
    defs.push(`<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>`);
    const glowC = C["screen-glow"];
    const scr = [];
    scr.push(`<rect x="-10" y="-10" width="${W + 20}" height="${H + 20}" rx="6" fill="${glowC}" opacity="${dark ? 0.35 : 0.22}" filter="url(#glow)"/>`);
    scr.push(`<rect x="-6" y="-6" width="${W + 12}" height="${H + 12}" rx="4" fill="${C["steel-dark"]}"/>`);
    scr.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${dark ? "#06222a" : "#0b3442"}"/>`.replace(/#06222a|#0b3442/, dark ? shade(C["bg-void"], 1.2) : shade(C["line"], 0.55)));
    // 격자
    for (let gx = 0; gx < W; gx += 24) scr.push(`<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="${glowC}" stroke-opacity="0.08"/>`);
    for (let gy = 0; gy < H; gy += 24) scr.push(`<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="${glowC}" stroke-opacity="0.08"/>`);
    if (Z) scr.push(Z.screen(W, H, glowC));
    // STAGE 1 기본 화면 — 1-3 에너지 피라미드(왼쪽) · 1-1 삼투로 물이 드나드는 세포(가운데) · 1-2 효소(오른쪽 위)
    else {
    const px = 48, pb = H - 36;
    for (const [k, col] of [[0, C["toxic"]], [1, C["warn"]], [2, C["danger"]]]) {
      const w = 80 - k * 26;
      scr.push(`<rect x="${px - w / 2}" y="${pb - (k + 1) * 40}" width="${w}" height="36" fill="${col}" opacity="0.8"/>`);
    }
    // 동물 세포 모식도 (가운데) + 물이 드나드는 화살표
    const cx = W * 0.5, cy = H * 0.5;
    for (const [ax, ay, rot] of [[cx - 98, cy, 0], [cx + 98, cy, 180], [cx, cy - 84, 90], [cx, cy + 84, -90]])
      scr.push(`<g transform="translate(${ax},${ay}) rotate(${rot})"><line x1="0" y1="0" x2="18" y2="0" stroke="${C["spectrum-cyan"]}" stroke-width="4"/><polygon points="26,0 16,-7 16,7" fill="${C["spectrum-cyan"]}"/></g>`);
    scr.push(`<ellipse cx="${cx}" cy="${cy}" rx="78" ry="62" fill="${glowC}" fill-opacity="0.1" stroke="${glowC}" stroke-width="3"/>`);
    scr.push(`<circle cx="${cx - 8}" cy="${cy - 4}" r="22" fill="${C["spectrum-violet"]}" fill-opacity="0.55" stroke="${C["screen-bright"]}" stroke-width="2"/>`);
    scr.push(`<circle cx="${cx - 12}" cy="${cy - 8}" r="7" fill="${C["screen-bright"]}" opacity="0.8"/>`);
    for (const [mx, my, rot] of [[cx + 42, cy - 22, 30], [cx + 30, cy + 34, -20], [cx - 50, cy + 28, 60]])
      scr.push(`<g transform="translate(${mx},${my}) rotate(${rot})"><ellipse rx="17" ry="8" fill="${C["fire"]}" fill-opacity="0.75"/><path d="M-12,0 q4,-6 8,0 t8,0 t8,0" stroke="${C["success"]}" stroke-width="1.5" fill="none"/></g>`);
    for (let k = 0; k < 14; k++) scr.push(`<circle cx="${cx - 60 + ((k * 37) % 120)}" cy="${cy - 40 + ((k * 23) % 80)}" r="2" fill="${C["screen-bright"]}" opacity="0.7"/>`);
    }
    // 오른쪽 데이터 막대 + 파형
    const bx = W * 0.75;
    for (let k = 0; k < 6; k++) {
      const bw = 20 + ((k * 53) % 70);
      scr.push(`<rect x="${bx}" y="${20 + k * 22}" width="${bw}" height="10" fill="${[C["toxic"], C["screen-glow"], C["success"], C["hologram"]][k % 4]}" opacity="0.8"/>`);
    }
    let wave = "";
    for (let t = 0; t < W * 0.22; t += 3) wave += `${t ? "L" : "M"}${bx + t},${H - 40 + Math.sin(t / 5) * 10 * Math.sin(t / 23)} `;
    scr.push(`<path d="${wave}" stroke="${dark ? C["danger"] : C["toxic"]}" stroke-width="2.5" fill="none"/>`);
    // 스캔라인
    for (let gy = 0; gy < H; gy += 4) scr.push(`<rect x="0" y="${gy}" width="${W}" height="1.2" fill="#000" opacity="0.18"/>`.replace("#000", C["bg-void"]));
    out.push(wallG("L", y0, zt, scr.join("")));
  }

  // ── 오른벽: 아포칼립스 도시가 보이는 대형 강화 유리 관찰창 (x 1.4~8.0, z 90~335) ──
  {
    const x0 = 1.4, x1 = 8.0, zt = 335, zb = 90;
    const W = (x1 - x0) * 64, H = zt - zb;
    const w = [];
    defs.push(`<linearGradient id="sky-${theme}" x1="0" y1="0" x2="0" y2="1">${dark
      ? `<stop offset="0" stop-color="${shade(C["sky-night"], 0.8)}"/><stop offset="0.45" stop-color="${shade(C["sky-night"], 1.6)}"/><stop offset="1" stop-color="${shade(C["fire"], 0.7)}"/>`
      : `<stop offset="0" stop-color="${shade(C["sky-day"], 0.95)}"/><stop offset="1" stop-color="${shade(C["sky-day"], 1.15)}"/>`}</linearGradient>`);
    w.push(`<rect x="-12" y="-12" width="${W + 24}" height="${H + 24}" fill="${C["steel-dark"]}"/>`);
    w.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="url(#sky-${theme})"/>`);
    if (!dark) {
      w.push(`<circle cx="${W * 0.8}" cy="${H * 0.22}" r="20" fill="${C["success"]}" opacity="0.9"/>`);
      for (const [cx2, cy2, s] of [[W * 0.2, H * 0.2, 1], [W * 0.55, H * 0.12, 0.7]])
        w.push(`<g opacity="0.85" fill="${C["white"]}"><ellipse cx="${cx2}" cy="${cy2}" rx="${30 * s}" ry="${9 * s}"/><ellipse cx="${cx2 + 18 * s}" cy="${cy2 - 6 * s}" rx="${18 * s}" ry="${9 * s}"/></g>`);
    } else {
      // 불길 글로우 + 연기
      defs.push(`<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>`);
      for (const fx of [0.18, 0.52, 0.83]) w.push(`<ellipse cx="${W * fx}" cy="${H * 0.92}" rx="60" ry="40" fill="${C["fire"]}" opacity="0.7" filter="url(#soft)"/>`);
      for (const [sx2, sy2] of [[0.15, 0.45], [0.5, 0.35], [0.8, 0.5]]) w.push(`<ellipse cx="${W * sx2}" cy="${H * sy2}" rx="70" ry="26" fill="${C["city-night"]}" opacity="0.55" filter="url(#soft)"/>`);
    }
    // 스카이라인 (두 겹)
    const city = dark ? C["city-night"] : C["city-day"];
    const rng = (k) => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;
    for (const [layer, base, col] of [[0, 0.55, shade(city, dark ? 1.6 : 1.25)], [1, 0.68, city]]) {
      let x = -4;
      let k = layer * 50;
      while (x < W) {
        const bw = 18 + rng(k++) * 34;
        const bh = H * (0.18 + rng(k++) * (layer ? 0.38 : 0.3));
        const top = H * base + (layer ? H * 0.32 : H * 0.25) - bh;
        w.push(`<rect x="${x}" y="${top}" width="${bw}" height="${H - top}" fill="${col}"/>`);
        // 창문 불빛
        for (let wy = top + 8; wy < H - 6; wy += 11)
          for (let wx = x + 5; wx < x + bw - 5; wx += 9)
            if (rng(wx * 3.1 + wy) > (dark ? 0.9 : 0.62))
              w.push(`<rect x="${wx}" y="${wy}" width="4" height="5" fill="${dark ? C["fire"] : C["success"]}" opacity="${dark ? 0.8 : 0.55}"/>`);
        // 부서진 건물 윤곽 (어두운 쪽)
        if (dark && rng(k) > 0.6) w.push(`<polygon points="${x},${top} ${x + bw * 0.4},${top - 10} ${x + bw * 0.7},${top + 6} ${x + bw},${top - 4} ${x + bw},${top + 1} ${x},${top + 1}" fill="${col}"/>`);
        x += bw + 3;
      }
    }
    // 강화 유리 반사 + 그물 철선
    w.push(`<polygon points="${W * 0.08},0 ${W * 0.2},0 ${W * 0.02},${H} 0,${H} 0,${H * 0.85}" fill="${C["white"]}" opacity="${dark ? 0.04 : 0.18}"/>`);
    w.push(`<polygon points="${W * 0.3},0 ${W * 0.34},0 ${W * 0.16},${H} ${W * 0.12},${H}" fill="${C["white"]}" opacity="${dark ? 0.03 : 0.14}"/>`);
    for (let gx = 0; gx < W; gx += 16) w.push(`<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="${C["white"]}" stroke-opacity="0.05"/>`);
    // 창틀 멀리언
    for (const fx of [1 / 3, 2 / 3]) w.push(`<rect x="${W * fx - 5}" y="0" width="10" height="${H}" fill="${C["steel-dark"]}"/>`);
    w.push(`<rect x="0" y="${H * 0.5 - 4}" width="${W}" height="8" fill="${C["steel-dark"]}"/>`);
    if (dark) {
      // 유리 균열 (거미줄) — 혐오 요소 없이 '무언가 부딪혔다'만
      const [kx, ky] = [W * 0.58, H * 0.36];
      for (let a = 0; a < 7; a++) {
        const ang = a * 0.9 + 0.3;
        w.push(`<polyline points="${kx},${ky} ${kx + Math.cos(ang) * 30},${ky + Math.sin(ang) * 26} ${kx + Math.cos(ang + 0.2) * 62},${ky + Math.sin(ang + 0.2) * 50}" stroke="${C["screen-bright"]}" stroke-opacity="0.55" stroke-width="1.5" fill="none"/>`);
      }
      w.push(`<circle cx="${kx}" cy="${ky}" r="16" stroke="${C["screen-bright"]}" stroke-opacity="0.4" fill="none"/>`);
    }
    // 창턱
    w.push(`<rect x="-16" y="${H + 8}" width="${W + 32}" height="10" fill="${shade(C["steel"], dark ? 0.7 : 1.1)}"/>`);
    out.push(wallG("R", x0, zt, w.join("")));
  }

  // ── 오른벽 앞쪽: EXIT-LOCKED 격리 철문 (x 9.2~11.0, z 0~270) ──
  {
    const x0 = 9.2, x1 = 11.0, zt = 270;
    const W = (x1 - x0) * 64, H = zt;
    const d = [];
    d.push(`<rect x="-10" y="-8" width="${W + 20}" height="${H + 8}" fill="${shade(C["steel-dark"], 0.8)}"/>`);
    d.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${dark ? shade(C["steel"], 0.75) : C["steel"]}"/>`);
    d.push(`<rect x="${W / 2 - 1.5}" y="0" width="3" height="${H}" fill="${C["steel-dark"]}"/>`);
    // 해저드 스트라이프 (하단)
    defs.push(`<pattern id="hz" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="16" fill="${C["warn"]}"/><rect x="8" width="8" height="16" fill="${C["keycap"]}"/></pattern>`);
    d.push(`<rect x="0" y="${H - 36}" width="${W}" height="30" fill="url(#hz)"/>`);
    // 리벳·핸들·창
    for (let ry = 14; ry < H - 40; ry += 34) for (const rx of [8, W - 8]) d.push(`<circle cx="${rx}" cy="${ry}" r="2.5" fill="${C["steel-dark"]}"/>`);
    d.push(`<rect x="${W * 0.18}" y="40" width="${W * 0.26}" height="40" rx="3" fill="${C["bg-void"]}" stroke="${C["steel-dark"]}" stroke-width="3"/>`);
    d.push(`<rect x="${W * 0.56}" y="40" width="${W * 0.26}" height="40" rx="3" fill="${C["bg-void"]}" stroke="${C["steel-dark"]}" stroke-width="3"/>`);
    d.push(`<rect x="${W / 2 - 22}" y="${H * 0.55}" width="10" height="34" rx="3" fill="${C["steel-dark"]}"/><rect x="${W / 2 + 12}" y="${H * 0.55}" width="10" height="34" rx="3" fill="${C["steel-dark"]}"/>`);
    // 잠금 패널 (빨간 LED)
    d.push(`<rect x="${W + 14}" y="${H * 0.42}" width="16" height="26" rx="2" fill="${C["keycap"]}"/><circle cx="${W + 22}" cy="${H * 0.42 + 8}" r="4" fill="${C["danger"]}"/>`);
    // 경고등 + 사인
    d.push(`<rect x="${W / 2 - 64}" y="-56" width="128" height="34" rx="4" fill="${C["keycap"]}" stroke="${C["danger"]}" stroke-width="2.5"/>`);
    d.push(`<text x="${W / 2}" y="-33" font-family="Consolas, 'Courier New', monospace" font-weight="700" font-size="17" fill="${C["danger"]}" text-anchor="middle" letter-spacing="1">EXIT-LOCKED</text>`);
    d.push(`<circle cx="${W / 2}" cy="-72" r="9" fill="${C["danger"]}"/><circle cx="${W / 2}" cy="-72" r="22" fill="${C["danger"]}" opacity="0.25" filter="url(#glow)"/>`);
    out.push(wallG("R", x0, zt, d.join("")));
  }

  // ── 왼벽 앞쪽: GS BIOLAB 로고 간판 (y 8.4~11.2, 실험대 위) ──
  {
    const y0 = 8.3, y1 = 11.3, zt = 300;
    const W = (y1 - y0) * 64;
    const s = [];
    // 왼벽은 u축이 화면 왼쪽으로 가므로(a=-1) 글자가 뒤집힌다 — 다시 뒤집어 바로 읽히게
    s.push(`<g transform="translate(${W},0) scale(-1,1)">`);
    s.push(`<rect x="0" y="0" width="${W}" height="64" rx="8" fill="${dark ? shade(C["qz-wall"], 1.25) : C["white"]}" stroke="${dark ? C["qz-trim"] : C["lab-accent"]}" stroke-width="3"/>`);
    // 로고 마크: 잎+세포 (원 안의 잎)
    const lc = dark ? shade(C["lab-accent"], 0.45) : C["lab-accent"];
    s.push(`<circle cx="34" cy="32" r="20" fill="none" stroke="${lc}" stroke-width="4"/><path d="M24,40 Q30,18 46,22 Q42,40 24,40 Z" fill="${lc}"/>`);
    if (Z) {
      // 구역 간판: 부서진 GS BIOLAB 위에 연구팀 이름 (비상등 색으로 희미하게 빛난다)
      s.push(`<text x="62" y="24" font-family="Consolas, 'Courier New', monospace" font-weight="700" font-size="13" fill="${shade(C["text"], 0.4)}" letter-spacing="1">GS BI&#160;LAB</text>`);
      s.push(`<text x="62" y="49" font-family="'Pretendard', 'Malgun Gothic', 'Noto Sans KR', sans-serif" font-weight="800" font-size="20" fill="${C["text"]}">${Z.sign}</text>`);
      s.push(`<rect x="62" y="55" width="${W - 76}" height="3" fill="${Z.light()}"/>`);
    } else
    s.push(`<text x="62" y="41" font-family="Consolas, 'Courier New', monospace" font-weight="700" font-size="23" fill="${dark ? shade(C["text"], 0.45) : C["keycap"]}" letter-spacing="1">${dark ? "GS BI&#160;LAB" : "GS BIOLAB"}</text>`);
    s.push(`</g>`);
    out.push(wallG("L", y0, zt, s.join("")));
  }

  // ── 벽가 가구 (배경에 포함 — blocks로 뒤로 못 가게 한다) ──
  if (!dark) {
    // 왼벽 앞쪽 실험대 + 플라스크 (y 8.4~11)
    out.push(box(-0.4, 8.4, 0.6, 11.2, 70, C["white"], 0, { left: C["lab-wall-shade"], right: shade(C["lab-trim"], 1.1) }));
    out.push(box(-0.4, 8.4, 0.6, 11.2, 6, C["lab-accent"], 70));
    for (const [fy, col] of [[8.9, C["lab-accent"]], [9.5, C["spectrum-cyan"]], [10.2, C["success"]], [10.7, C["spectrum-violet"]]]) {
      out.push(cylinder(0.1, fy, 0.09, 26, shade(col, 0.9), 76, { opacity: 0.85 }));
      out.push(cylinder(0.1, fy, 0.04, 14, C["lab-glass"], 102, { opacity: 0.8 }));
    }
    // 화분
    for (const [px, py] of [[0.4, 0.4], [11.2, 0.6]]) {
      out.push(cylinder(px, py, 0.22, 34, shade(C["lab-trim"], 0.9)));
      out.push(`<ellipse cx="${iso(px, py, 70)[0]}" cy="${iso(px, py, 70)[1]}" rx="34" ry="30" fill="${shade(C["lab-accent"], 0.75)}"/><ellipse cx="${iso(px, py, 84)[0] - 8}" cy="${iso(px, py, 84)[1]}" rx="18" ry="16" fill="${C["lab-accent"]}"/>`);
    }
    // 검체 냉장고 (오른벽, 창 사이)
    out.push(box(8.3, -0.45, 9.0, 0.35, 200, C["white"], 0, { left: C["lab-wall-shade"], right: shade(C["lab-trim"], 1.05) }));
    // 바닥 조명 웅덩이
    defs.push(`<radialGradient id="pool"><stop offset="0" stop-color="${C["white"]}" stop-opacity="0.45"/><stop offset="1" stop-color="${C["white"]}" stop-opacity="0"/></radialGradient>`);
    for (const [lx, ly] of [[3.5, 3.5], [7.5, 6.5], [4, 8.5]]) {
      const [cx, cy] = iso(lx, ly);
      out.push(`<ellipse cx="${cx}" cy="${cy}" rx="230" ry="115" fill="url(#pool)"/>`);
    }
  } else {
    const lightC = Z ? Z.light() : C["danger"];
    // 구역 비상등 빛이 바닥에 물든다
    if (Z) out.push(poly([iso(-0.5, -0.5), iso(N - 0.5, -0.5), iso(N - 0.5, N - 0.5), iso(-0.5, N - 0.5)], lightC, `opacity="0.07"`));
    if (Z) out.push(Z.props());
    else {
    // 무너진 실험대 + 서류 (왼벽 앞)
    out.push(box(-0.4, 8.4, 0.6, 11.2, 70, shade(C["steel"], 0.6), 0));
    out.push(box(0.7, 10.1, 1.5, 10.9, 30, shade(C["steel-dark"], 0.9), 0));
    // 바리케이드 상자 (오른벽 냉장고 자리)
    out.push(box(8.3, -0.45, 9.0, 0.35, 120, shade(C["warn"], 0.45), 0));
    out.push(box(8.35, -0.4, 8.95, 0.3, 70, shade(C["warn"], 0.55), 120));
    }
    // 격리 테이프 줄무늬 바닥 (문 앞)
    for (let k = 0; k < 6; k++) {
      const xs = 9.0 + k * 0.32;
      out.push(poly([iso(xs, 0.6), iso(xs + 0.16, 0.6), iso(xs + 0.16, 1.4), iso(xs, 1.4)], C["warn"], `opacity="0.55"`));
    }
    // 흩어진 서류
    for (const [qx, qy, r] of [[3, 7, 20], [5.5, 9.5, -15], [8, 8, 35], [2, 4, 10], [9.5, 4.5, -30]]) {
      const [cx, cy] = iso(qx, qy);
      out.push(`<g transform="translate(${cx},${cy}) scale(1,0.5) rotate(${r})"><rect x="-14" y="-18" width="28" height="36" fill="${C["screen-bright"]}" opacity="0.35"/></g>`);
    }
    // 비상등 붉은 빛 번짐 (벽 위)
    defs.push(`<radialGradient id="redpool"><stop offset="0" stop-color="${lightC}" stop-opacity="0.4"/><stop offset="1" stop-color="${lightC}" stop-opacity="0"/></radialGradient>`);
    const lamps = Z ? [[10.1, 330, "R"], [9.5, 300, "L"], [4.6, 365, "R"], [1.0, 345, "L"]] : [[10.1, 330, "R"], [9.5, 300, "L"]];
    for (const [lx, lz, side] of lamps) {
      const [cx, cy] = side === "R" ? iso(lx, -0.5, lz) : iso(-0.5, lx, lz);
      out.push(`<ellipse cx="${cx}" cy="${cy}" rx="140" ry="110" fill="url(#redpool)"/>`);
      out.push(`<rect x="${cx - 14}" y="${cy - 7}" width="28" height="12" rx="3" fill="${lightC}"/>`);
    }
    // 바닥 균열
    for (const [qx, qy] of [[6, 4], [4.5, 10]]) {
      const [cx, cy] = iso(qx, qy);
      out.push(`<polyline points="${cx - 40},${cy} ${cx - 12},${cy + 6} ${cx + 4},${cy - 4} ${cx + 30},${cy + 3} ${cx + 52},${cy - 2}" stroke="${C["bg-void"]}" stroke-width="3" fill="none"/>`);
    }
  }

  // ── 플레이 구역 경계 난간 (방 앞 두 모서리) — 유리판 + 손잡이 + 기둥 ──
  {
    const H = 64;
    const glass = dark ? shade(C["steel-dark"], 1.3) : C["lab-glass"];
    for (const [a, b] of [[[-0.5, N - 0.5], [N - 0.5, N - 0.5]], [[N - 0.5, -0.5], [N - 0.5, N - 0.5]]]) {
      out.push(poly([iso(a[0], a[1], 0), iso(b[0], b[1], 0), iso(b[0], b[1], H), iso(a[0], a[1], H)], glass, `opacity="${dark ? 0.35 : 0.3}"`));
      out.push(`<polyline points="${pts([iso(a[0], a[1], H), iso(b[0], b[1], H)])}" stroke="${dark ? C["steel"] : C["lab-trim"]}" stroke-width="5"/>`);
      for (let t = 0; t <= 1.0001; t += 1 / 8) {
        const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        out.push(`<polyline points="${pts([iso(x, y, 0), iso(x, y, H)])}" stroke="${dark ? C["steel"] : C["lab-trim"]}" stroke-width="4"/>`);
      }
    }
  }

  // 그림 범위 계산 — 그림은 복도(L칸)까지, frame은 플레이 구역(N칸 방)
  const pad = 60;
  const minX = -L * TW - 0.5 * TW - pad;
  const maxX = L * TW + 0.5 * TW + pad;
  const minY = -TH - WH - 0.35 * 2 * TH - pad - 40;
  const maxY = (2 * L - 1) * TH + pad;
  const frame = { x: -N * TW - 0.5 * TW, y: minY + pad, w: (2 * N + 1) * TW, h: (2 * N - 1) * TH + 20 - (minY + pad) };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${maxX - minX}" height="${maxY - minY}" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}"><defs>${defs.join("")}</defs>${out.join("\n")}</svg>`;
  return { svg, minX, minY, w: maxX - minX, h: maxY - minY, frame };
}

// ───────────────────────────── 장치 스프라이트 ─────────────────────────────

/**
 * 장치 하나 — 바닥 발자국 fw×fd 타일을 원점 중심에 놓고 그린다. 밑변 꼭짓점이 그림 맨 아래.
 * 자리(A·B·C)마다 발자국이 정해져 있다 — 맵의 blocks·sink가 거기에 맞춰져 있으므로
 * 새 장치도 자리의 발자국을 그대로 쓴다: A 1.6×1.0(STAGE 1)·1.2×1.2(STAGE 3) / B 1.0×1.0·1.4×0.9 / C 1.3×0.9·1.0×1.0
 */
function device(name, fw, fd, topH, draw) {
  const parts = draw({ x0: -fw / 2, x1: fw / 2, y0: -fd / 2, y1: fd / 2 });
  const minX = -(fw / 2 + fd / 2) * TW - 6;
  const maxX = (fw / 2 + fd / 2) * TW + 6;
  const bottom = (fw / 2 + fd / 2) * TH; // 밑 꼭짓점
  const top = -topH;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${maxX - minX}" height="${bottom - top}" viewBox="${minX} ${top} ${maxX - minX} ${bottom - top}"><defs><filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter></defs>${parts}</svg>`;
  return { name, svg, sink: (fw + fd) * 16 - 16 };
}

/** 남서면(y = yF 평면, 화면 왼쪽 아래를 보는 면)에 붙이는 평면 그림. 원점 = iso(xa, yF, zTop), u → +x, 아래 → +y */
const faceSW = (xa, yF, zTop, inner) => {
  const [ox, oy] = iso(xa, yF, zTop);
  return `<g transform="matrix(1,0.5,0,1,${ox.toFixed(1)},${oy.toFixed(1)})">${inner}</g>`;
};
/** 남동면(x = xF 평면)에 붙이는 평면 그림. 원점 = iso(xF, yb, zTop)(앞 모서리), u → -y(안쪽) */
const faceSE = (xF, yb, zTop, inner) => {
  const [ox, oy] = iso(xF, yb, zTop);
  return `<g transform="matrix(1,-0.5,0,1,${ox.toFixed(1)},${oy.toFixed(1)})">${inner}</g>`;
};
/** 화면 위 글자 — 작은 그림이라 굵게 */
const label = (x, y, s, fill, size = 14, anchor = "middle") =>
  `<text x="${x}" y="${y}" font-family="Consolas, 'Courier New', monospace" font-weight="700" font-size="${size}" fill="${fill}" text-anchor="${anchor}">${s}</text>`;
/** 화살표 (선 + 촉) */
const arrow = (x1, y1, x2, y2, col, w = 2.5) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 6;
  const p1 = [x2 - Math.cos(a - 0.5) * h, y2 - Math.sin(a - 0.5) * h], p2 = [x2 - Math.cos(a + 0.5) * h, y2 - Math.sin(a + 0.5) * h];
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w}"/><polygon points="${x2},${y2} ${p1[0].toFixed(1)},${p1[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}" fill="${col}"/>`;
};
/** 육각형 (포도당) */
const hexagon = (cx, cy, r, fill, stroke = "none", sw = 0) =>
  `<polygon points="${[0, 1, 2, 3, 4, 5].map((k) => `${(cx + Math.cos((k * Math.PI) / 3) * r).toFixed(1)},${(cy + Math.sin((k * Math.PI) / 3) * r).toFixed(1)}`).join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
/** 팩맨 모양 효소 — 입(활성 부위)이 오른쪽 */
const enzyme = (cx, cy, r, fill) => {
  const a = 0.55;
  return `<path d="M${cx},${cy} L${(cx + Math.cos(-a) * r).toFixed(1)},${(cy + Math.sin(-a) * r).toFixed(1)} A${r},${r} 0 1 0 ${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)} Z" fill="${fill}"/>`;
};
/** 인지질 이중층 띠 — (x, y)부터 폭 w, 머리 지름 d */
const bilayer = (x, y, w, d, head, tail, gaps = []) => {
  const s = [];
  for (let u = x + d / 2; u < x + w; u += d + 1) {
    if (gaps.some(([g0, g1]) => u > g0 && u < g1)) continue;
    s.push(`<circle cx="${u.toFixed(1)}" cy="${y}" r="${d / 2}" fill="${head}"/><circle cx="${u.toFixed(1)}" cy="${y + d * 2.6}" r="${d / 2}" fill="${head}"/>`);
    s.push(`<line x1="${u.toFixed(1)}" y1="${y + d / 2}" x2="${u.toFixed(1)}" y2="${y + d * 2.1}" stroke="${tail}" stroke-width="1.5"/>`);
  }
  return s.join("");
};
/** 어두운 장치 몸체 · 세워 둔 모니터 (B 자리 공통 골격) */
const darkBody = (x0, y0, x1, y1, h) => box(x0, y0, x1, y1, h, shade(C["steel"], 0.55), 0);
function standMonitor({ x0, x1, y0, y1 }, screen, glow) {
  const W = (x1 - x0 - 0.3) * 64, H = 104;
  return [
    box(x0, y0, x1, y1, 80, shade(C["steel"], 0.5), 0),
    box(x0 + 0.1, y0 + 0.05, x1 - 0.1, y0 + 0.25, 120, shade(C["steel-dark"], 0.8), 80),
    `<ellipse cx="${iso(0, y0 + 0.25, 150)[0]}" cy="${iso(0, y0 + 0.25, 150)[1]}" rx="56" ry="46" fill="${glow}" opacity="0.18" filter="url(#g)"/>`,
    faceSW(x0 + 0.15, y0 + 0.25, 195, `<rect x="-3" y="-3" width="${W + 6}" height="${H + 6}" fill="${C["steel-dark"]}"/><rect width="${W}" height="${H}" fill="${shade(C["bg-void"], 1.3)}"/><rect width="${W}" height="${H}" fill="${glow}" opacity="0.06"/>${screen(W, H)}`),
    `<circle cx="${iso(x1, y1, 60)[0] - 14}" cy="${iso(x1, y1, 60)[1]}" r="4" fill="${glow}"/>`,
  ].join("");
}
/** 유리 기둥 장치 (A 자리 공통 골격) — inner는 기둥 가운데(z 120)를 원점으로 그린다 */
function glassColumn({ x0, x1, y0, y1 }, glow, inner, sideLabel) {
  const [, cy] = iso(0, 0, 125);
  return [
    box(x0, y0, x1, y1, 50, shade(C["steel"], 0.55), 0),
    `<ellipse cx="0" cy="${iso(0, 0, 130)[1]}" rx="70" ry="70" fill="${glow}" opacity="0.3" filter="url(#g)"/>`,
    cylinder(0, 0, 0.42, 150, shade(C["lab-glass"], 0.55), 50, { opacity: 0.55 }),
    `<g transform="translate(0,${cy})">${inner}</g>`,
    cylinder(0, 0, 0.45, 14, shade(C["steel-dark"], 0.9), 200),
    box(x1 - 0.25, y0 + 0.1, x1, y0 + 0.5, 90, shade(C["steel-dark"], 0.8), 0),
    faceSE(x1, y0 + 0.5, 84, `<rect x="2" y="0" width="22" height="70" fill="${shade(C["bg-void"], 1.3)}"/>${sideLabel}`),
  ].join("");
}
/** 낮은 상자 + 앞면 화면 (C 자리 공통 골격) */
function lowConsole({ x0, x1, y0, y1 }, glow, top, screen) {
  const W = (x1 - x0) * 64 - 12, H = 46;
  return [
    darkBody(x0, y0, x1, y1, 96),
    top,
    faceSW(x0, y1, 90, `<rect x="5" y="0" width="${W + 2}" height="${H + 2}" fill="${C["steel-dark"]}"/><rect x="6" y="1" width="${W}" height="${H}" fill="${shade(C["bg-void"], 1.3)}"/><g transform="translate(6,1)">${screen(W, H)}</g>`),
    `<ellipse cx="0" cy="${iso(0, 0, 130)[1]}" rx="40" ry="18" fill="${glow}" opacity="0.25" filter="url(#g)"/>`,
  ].join("");
}

const DEV = [];

// ── STAGE 1 — 밝은 연구소 (흰 몸체 + 청록 띠) ──
const labBody = (x0, y0, x1, y1, h, z0 = 0) => box(x0, y0, x1, y1, h, C["white"], z0, { left: C["lab-wall-shade"], right: shade(C["lab-trim"], 1.08) });

// 1-1 확산과 삼투 — 현미경 + U자관 삼투 장치(반투과성 막, 높아진 쪽에 용질) + 잉크가 퍼지는 비커
DEV.push(device("dev-microscope", 1.6, 1.0, 200, ({ x0, x1, y0, y1 }) => {
  const [ux, uy] = iso(0.5, 0.05, 85);
  const utube = [
    `<rect x="-3" y="-4" width="6" height="12" fill="${C["steel-dark"]}"/>`,
    `<path d="M-17,-76 L-17,-12 Q-17,4 0,4 Q17,4 17,-12 L17,-76" stroke="${C["lab-glass"]}" stroke-width="13" fill="none" opacity="0.75"/>`,
    `<path d="M-17,-60 L-17,-12 Q-17,4 0,4 Q17,4 17,-12 L17,-34" stroke="${C["spectrum-cyan"]}" stroke-width="8" fill="none"/>`,
    `<line x1="0" y1="-4" x2="0" y2="12" stroke="${C["keycap"]}" stroke-width="2.5" stroke-dasharray="3 2"/>`,
    ...[-52, -40, -28, -16].map((y) => `<circle cx="-17" cy="${y}" r="2.6" fill="${C["spectrum-violet"]}"/>`),
    `<path d="M-26,-60 l-6,0 M17,-34 l9,0" stroke="${C["keycap"]}" stroke-width="2"/>`,
  ].join("");
  return [
    labBody(x0, y0, x1, y1, 78),
    box(x0, y0, x1, y1, 7, C["lab-accent"], 78),
    // 잉크 비커 (확산) — 가운데 진하고 바깥으로 옅게
    cylinder(-0.58, 0.18, 0.15, 44, C["lab-glass"], 85, { opacity: 0.55 }),
    cylinder(-0.58, 0.18, 0.13, 28, C["spectrum-violet"], 86, { opacity: 0.22 }),
    cylinder(-0.58, 0.18, 0.06, 22, C["spectrum-violet"], 86, { opacity: 0.6 }),
    // 현미경: 받침 + 기둥 + 경통 + 접안
    box(-0.25, -0.2, 0.15, 0.2, 10, C["steel-dark"], 85),
    box(-0.22, 0.05, -0.08, 0.18, 70, C["steel"], 95),
    cylinder(-0.02, 0.0, 0.08, 46, C["steel"], 128),
    cylinder(-0.02, 0.0, 0.05, 22, C["steel-dark"], 168),
    box(-0.12, -0.12, 0.12, 0.12, 6, C["lab-glass"], 112),
    // U자관 삼투 장치
    `<g transform="translate(${ux.toFixed(1)},${uy.toFixed(1)})">${utube}</g>`,
  ].join("");
}));

// 1-2 효소 — 앞 화면: 효소-기질 결합 + 온도에 따른 반응 속도(최적 온도) 곡선, 위: 시험관 랙
DEV.push(device("dev-enzyme-analyzer", 1.0, 1.0, 210, ({ x0, x1, y0, y1 }) => {
  const scr = (W, H) => [
    enzyme(20, 22, 15, C["lab-accent"]),
    `<polygon points="31,16 44,22 31,28" fill="${C["success"]}"/>`,
    `<line x1="4" y1="${H - 8}" x2="${W - 4}" y2="${H - 8}" stroke="${C["lab-glass"]}" stroke-width="2"/><line x1="5" y1="${H - 8}" x2="5" y2="44" stroke="${C["lab-glass"]}" stroke-width="2"/>`,
    `<path d="M6,${H - 10} C18,${H - 12} 24,48 31,49 C36,50 38,${H - 12} ${W - 6},${H - 10}" stroke="${C["toxic"]}" stroke-width="3" fill="none"/>`,
  ].join("");
  return [
    labBody(x0, y0, x1, y1, 170),
    faceSW(x0, y1, 160, `<rect x="6" y="0" width="52" height="84" fill="${shade(C["line"], 0.5)}"/><g transform="translate(6,0)">${scr(52, 84)}</g>`),
    faceSE(x1, y1, 160, `<rect x="6" y="0" width="40" height="10" fill="${C["lab-accent"]}"/><circle cx="14" cy="26" r="5" fill="${C["steel"]}"/><circle cx="32" cy="26" r="5" fill="${C["steel"]}"/>`),
    box(x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1, 8, C["lab-accent"], 170),
    box(-0.32, -0.12, 0.32, 0.12, 10, C["steel"], 178),
    ...[[-0.2, C["spectrum-cyan"]], [0, C["success"]], [0.2, C["lab-accent"]]].map(([x, c]) => cylinder(x, 0, 0.06, 30, c, 182, { opacity: 0.9 })),
  ].join("");
}));

// 1-3 에너지 효율 — 생태 수조(생산자·소비자) + 받침 옆면에 에너지 피라미드
DEV.push(device("dev-ecotank", 1.3, 0.9, 200, ({ x0, x1, y0, y1 }) => {
  const zb = 52, zt = 150, W = (x1 - x0) * 64, H = zt - zb;
  const [fx, fy] = iso(x0, y1, zt); // 앞면 좌상단
  const front = [
    ...[0.12, 0.3, 0.72, 0.88].map((u, k) => `<path d="M${W * u},${H} q${k % 2 ? 6 : -6},-${H * 0.25} 0,-${H * 0.45} t0,-${H * 0.3}" stroke="${shade(C["lab-accent"], 0.75)}" stroke-width="4" fill="none" stroke-linecap="round"/>`),
    ...[[0.45, 0.35, C["fire"]], [0.62, 0.6, C["success"]], [0.25, 0.55, C["spectrum-cyan"]]].map(([u, v, c]) =>
      `<g transform="translate(${W * u},${H * v})"><ellipse rx="9" ry="5" fill="${c}"/><polygon points="8,0 15,-5 15,5" fill="${c}"/><circle cx="-4" cy="-1" r="1.3" fill="${C["keycap"]}"/></g>`),
    ...[[0.55, 0.25], [0.57, 0.12], [0.8, 0.3]].map(([u, v]) => `<circle cx="${W * u}" cy="${H * v}" r="2.5" fill="none" stroke="${C["white"]}" stroke-opacity="0.8"/>`),
    `<rect x="0" y="${H - 10}" width="${W}" height="10" fill="${C["success"]}" opacity="0.55"/>`,
  ].join("");
  const D = (y1 - y0) * 64; // 옆면 폭
  const pyramid = [
    `<rect x="${D / 2 - 22}" y="34" width="44" height="11" fill="${C["lab-accent"]}"/>`,
    `<rect x="${D / 2 - 14}" y="22" width="28" height="11" fill="${C["success"]}"/>`,
    `<rect x="${D / 2 - 7}" y="10" width="14" height="11" fill="${C["fire"]}"/>`,
  ].join("");
  return [
    labBody(x0, y0, x1, y1, zb),
    faceSE(x1, y1, zb, pyramid),
    box(x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, H - 12, shade(C["sky-day"], 1.05), zb, { left: shade(C["spectrum-cyan"], 1.15), right: shade(C["spectrum-cyan"], 0.95) }),
    `<g transform="matrix(1,0.5,0,1,${fx.toFixed(1)},${fy.toFixed(1)})" opacity="0.95">${front}</g>`,
    `<polygon points="${pts([iso(x0, y1, zb), iso(x1, y1, zb), iso(x1, y1, zt), iso(x0, y1, zt)])}" fill="${C["white"]}" fill-opacity="0.12" stroke="${C["lab-trim"]}" stroke-width="2"/>`,
    `<polygon points="${pts([iso(x1, y0, zb), iso(x1, y1, zb), iso(x1, y1, zt), iso(x1, y0, zt)])}" fill="${C["white"]}" fill-opacity="0.18" stroke="${C["lab-trim"]}" stroke-width="2"/>`,
    box(x0, y0, x1, y1, 8, C["lab-accent"], zt),
  ].join("");
}));

// ── STAGE 3-1 생명 현상 연구팀 (붉은 비상등) ──

// 3-1-1 혈액형 판정기 — 판정판 위 항A·항B 혈청 두 칸: 한쪽은 응집(알갱이), 한쪽은 고르게 섞임
DEV.push(device("dev-bloodtype", 1.2, 1.2, 250, ({ x0, x1, y0, y1 }) => {
  const well = (x, clumped) => {
    const [cx, cy] = iso(x, 0.05, 98);
    const base = `<ellipse cx="${cx}" cy="${cy}" rx="22" ry="11" fill="${shade(C["white"], 0.75)}"/>`;
    if (!clumped) return base + `<ellipse cx="${cx}" cy="${cy}" rx="15" ry="7" fill="${shade(C["danger"], 0.75)}"/>`;
    return base + [[-9, -2], [-3, 3], [4, -3], [9, 2], [0, -5], [-6, 5], [7, 5]].map(([dx, dy]) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="3" fill="${shade(C["danger"], 0.6)}"/>`).join("");
  };
  const [la, lay] = iso(-0.24, 0.42, 96), [lb, lby] = iso(0.24, 0.42, 96);
  return [
    darkBody(x0, y0, x1, y1, 90),
    // 혈청병 (뒤쪽): 항A 파랑 · 항B 노랑
    cylinder(-0.42, -0.46, 0.08, 44, C["spectrum-blue"], 90, { opacity: 0.95 }),
    cylinder(-0.42, -0.46, 0.05, 10, C["keycap"], 134),
    cylinder(-0.18, -0.48, 0.08, 44, C["warn"], 90, { opacity: 0.95 }),
    cylinder(-0.18, -0.48, 0.05, 10, C["keycap"], 134),
    // 판정판
    box(-0.5, -0.28, 0.5, 0.42, 6, shade(C["white"], 0.85), 90),
    well(-0.24, true),
    well(0.24, false),
    label(la, lay + 14, "A", C["spectrum-blue"], 15),
    label(lb, lby + 14, "B", C["warn"], 15),
    `<ellipse cx="0" cy="${iso(0, 0, 110)[1]}" rx="60" ry="26" fill="${C["danger"]}" opacity="0.18" filter="url(#g)"/>`,
    faceSW(x0, y1, 76, `<rect x="10" y="0" width="58" height="24" fill="${shade(C["bg-void"], 1.3)}"/>${label(39, 18, "ABO", C["toxic"], 15)}`),
  ].join("");
}));

// 3-1-2 세포 호흡 분석기 — 포도당 → 피루브산 2 → TCA 회로 → 전자 전달계 → ATP
DEV.push(device("dev-respiration", 1.4, 0.9, 220, (f) => standMonitor(f, (W) => [
  hexagon(14, 18, 9, C["warn"]),
  arrow(25, 18, 33, 18, C["screen-bright"], 2),
  `<circle cx="40" cy="12" r="5" fill="${C["fire"]}"/><circle cx="40" cy="25" r="5" fill="${C["fire"]}"/>`,
  arrow(47, 18, 52, 30, C["screen-bright"], 2),
  `<circle cx="${W - 16}" cy="42" r="11" fill="none" stroke="${C["toxic"]}" stroke-width="3"/>`,
  `<polygon points="${W - 6},40 ${W - 1},46 ${W - 10},46" fill="${C["toxic"]}"/>`,
  ...[0, 1, 2].map((k) => `<rect x="${6 + k * 15}" y="60" width="11" height="14" rx="2" fill="${[C["hologram"], C["spectrum-cyan"], C["spectrum-blue"]][k]}"/>`),
  arrow(W - 20, 54, 50, 66, C["screen-bright"], 2),
  label(W / 2, 97, "ATP", C["toxic"], 17),
].join(""), C["danger"])));

// 3-1-3 막 수송 분석기 — 인지질 이중층 + 통로 단백질(촉진 확산) + 펌프(능동 수송)
DEV.push(device("dev-transport", 1.0, 1.0, 170, (f) => lowConsole(f, C["toxic"],
  [
    cylinder(0, 0, 0.34, 30, shade(C["steel-dark"], 1.1), 96),
    cylinder(0, 0, 0.26, 6, shade(C["bg-void"], 1.4), 126),
    ...[0, 1, 2, 3, 4, 5].map((k) => {
      const a = (k / 6) * Math.PI * 2;
      return cylinder(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0.035, 10, k % 2 ? C["toxic"] : C["screen-glow"], 128, { opacity: 0.9 });
    }),
  ].join(""),
  (W, H) => [
    bilayer(2, 16, W - 4, 5, C["warn"], C["steel"], [[17, 26], [W - 16, W - 5]]),
    `<rect x="17" y="13" width="9" height="20" rx="2" fill="${C["hologram"]}"/>`,
    `<rect x="${W - 16}" y="12" width="11" height="22" rx="3" fill="${C["fire"]}"/>`,
    ...[[8, 6], [34, 5], [12, 42], [40, 41]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="${C["screen-bright"]}"/>`),
    arrow(21.5, 4, 21.5, 44, C["screen-glow"], 1.5),
    arrow(W - 10.5, 44, W - 10.5, 4, C["toxic"], 1.5),
  ].join(""),
)));

// ── STAGE 3-2 생명 에너지 연구팀 (호박색 비상등) ──

// 3-2-1 비상 발전기(해당 과정) — 기둥 안: 포도당 1 → 피루브산 2, 옆 게이지: ATP
DEV.push(device("dev-glycolysis", 1.2, 1.2, 250, (f) => glassColumn(f, C["warn"], [
  hexagon(0, -30, 16, C["warn"], C["screen-bright"], 2),
  arrow(-6, -12, -18, 8, C["screen-bright"], 2.5),
  arrow(6, -12, 18, 8, C["screen-bright"], 2.5),
  `<circle cx="-22" cy="18" r="9" fill="${C["fire"]}"/><circle cx="22" cy="18" r="9" fill="${C["fire"]}"/>`,
].join(""), [0, 1, 2, 3].map((k) => `<rect x="6" y="${50 - k * 14}" width="14" height="10" fill="${k < 2 ? C["toxic"] : C["steel-dark"]}"/>`).join(""))));

// 3-2-2 전자 전달계 제어기 — 내막 + 단백질 복합체 3개 + ATP 합성 효소, H⁺ 흐름
DEV.push(device("dev-etc", 1.4, 0.9, 220, (f) => standMonitor(f, (W) => {
  const my = 44;
  return [
    `<rect x="2" y="${my}" width="${W - 4}" height="16" fill="${C["warn"]}" opacity="0.35"/>`,
    `<line x1="2" y1="${my}" x2="${W - 2}" y2="${my}" stroke="${C["warn"]}" stroke-width="2"/><line x1="2" y1="${my + 16}" x2="${W - 2}" y2="${my + 16}" stroke="${C["warn"]}" stroke-width="2"/>`,
    ...[0, 1, 2].map((k) => `<rect x="${5 + k * 14}" y="${my - 6}" width="10" height="28" rx="3" fill="${[C["hologram"], C["spectrum-cyan"], C["spectrum-blue"]][k]}"/>`),
    // ATP 합성 효소 (막대 + 머리)
    `<rect x="${W - 18}" y="${my - 6}" width="8" height="28" fill="${C["toxic"]}"/><circle cx="${W - 14}" cy="${my + 30}" r="8" fill="${C["toxic"]}"/>`,
    ...[[10, 22], [26, 18], [40, 24]].map(([x, y]) => label(x, y, "H+", C["screen-bright"], 10)),
    arrow(W - 14, 26, W - 14, my - 8, C["screen-bright"], 2),
    label(W - 14, 98, "ATP", C["toxic"], 13),
    label(22, 96, "O2", C["hologram"], 10),
  ].join("");
}, C["warn"])));

// 3-2-3 효소 반응 제어기 — 위: 효소 모형(활성 부위에 경쟁적 저해제 A, 다른 자리에 비경쟁적 저해제 B)
//                         앞 화면: 기질 농도-반응 속도 (A는 결국 따라잡고, B는 최대 속도가 낮다)
DEV.push(device("dev-inhibitor", 1.0, 1.0, 170, (f) => {
  const [cx, cy] = iso(0, 0, 140);
  return lowConsole(f, C["warn"],
    [
      cylinder(0, 0, 0.34, 12, shade(C["steel-dark"], 1.1), 96),
      `<g transform="translate(${cx},${cy})">${enzyme(0, 0, 20, C["toxic"])}<rect x="9" y="-5" width="10" height="10" fill="${C["danger"]}"/><polygon points="-20,-14 -30,-22 -26,-8" fill="${C["spectrum-violet"]}"/></g>`,
    ].join(""),
    (W, H) => [
      `<line x1="4" y1="${H - 5}" x2="${W - 2}" y2="${H - 5}" stroke="${C["steel"]}" stroke-width="1.5"/><line x1="4" y1="${H - 5}" x2="4" y2="3" stroke="${C["steel"]}" stroke-width="1.5"/>`,
      `<path d="M5,${H - 6} Q14,8 ${W - 3},7" stroke="${C["toxic"]}" stroke-width="2.5" fill="none"/>`,
      `<path d="M5,${H - 6} Q22,22 ${W - 3},10" stroke="${C["danger"]}" stroke-width="2" fill="none" stroke-dasharray="4 2"/>`,
      `<path d="M5,${H - 6} Q14,22 ${W - 3},24" stroke="${C["spectrum-violet"]}" stroke-width="2.5" fill="none"/>`,
    ].join(""),
  );
}));

// ── STAGE 3-3 최신 생명과학 뉴스 아카이브 (보랏빛 비상등) ──

// 3-3-1 2026 노벨 — 광유전학: 위에서 파란 빛이 신경세포를 비춘다, 아래엔 빛을 향해 헤엄치는 녹조류
DEV.push(device("dev-news-opto", 1.2, 1.2, 250, (f) => glassColumn(f, C["spectrum-blue"], [
  `<polygon points="-6,-66 6,-66 26,4 -26,4" fill="${C["spectrum-blue"]}" opacity="0.4"/>`,
  `<circle cx="0" cy="-66" r="7" fill="${C["hologram"]}"/>`,
  `<circle cx="0" cy="-10" r="10" fill="${C["screen-bright"]}"/>`,
  ...[2.4, 3.1, 3.9, 0.6].map((a) => `<line x1="0" y1="-10" x2="${(Math.cos(a) * 24).toFixed(1)}" y2="${(-10 + Math.sin(a) * 24).toFixed(1)}" stroke="${C["screen-bright"]}" stroke-width="3"/>`),
  `<line x1="8" y1="-4" x2="20" y2="26" stroke="${C["screen-bright"]}" stroke-width="3"/>`,
  `<circle cx="0" cy="-10" r="20" fill="${C["toxic"]}" opacity="0.25"/>`,
  `<ellipse cx="-16" cy="40" rx="7" ry="5" fill="${C["toxic"]}"/><path d="M-21,37 q-6,-8 -2,-14 M-19,36 q-1,-9 4,-13" stroke="${C["toxic"]}" stroke-width="1.5" fill="none"/>`,
].join(""), label(13, 22, "20", C["hologram"], 11) + label(13, 36, "26", C["hologram"], 11))));

// 3-3-2 2025 노벨 — 조절 T세포(Foxp3) 뉴스 화면 + Y자 항체(결합 부위 2개)
DEV.push(device("dev-news-treg", 1.4, 0.9, 220, (f) => standMonitor(f, (W) => [
  `<rect x="0" y="0" width="${W}" height="16" fill="${C["spectrum-violet"]}"/>`,
  label(W / 2, 12, "NOBEL 2025", C["screen-bright"], 10),
  `<path d="M18,72 L18,50 L8,34 M18,50 L28,34" stroke="${C["hologram"]}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  `<circle cx="8" cy="32" r="3" fill="${C["toxic"]}"/><circle cx="28" cy="32" r="3" fill="${C["toxic"]}"/>`,
  `<circle cx="${W - 18}" cy="48" r="14" fill="${C["spectrum-cyan"]}" opacity="0.85"/><circle cx="${W - 18}" cy="48" r="6" fill="${C["spectrum-violet"]}"/>`,
  label(W - 18, 74, "Treg", C["screen-bright"], 11),
  label(W / 2, 96, "FOXP3", C["toxic"], 13),
].join(""), C["spectrum-violet"])));

// 3-3-3 2025 맞춤형 염기 편집 — 위: 지질 나노입자, 앞 화면: 간 + 한 글자만 바뀐 DNA
DEV.push(device("dev-news-baseedit", 1.0, 1.0, 170, (f) => lowConsole(f, C["spectrum-violet"],
  [
    cylinder(0, 0, 0.34, 10, shade(C["steel-dark"], 1.1), 96),
    cylinder(0, 0, 0.3, 40, shade(C["lab-glass"], 0.55), 106, { opacity: 0.45 }),
    ...[[-0.1, -0.08, 116], [0.1, 0.02, 122], [-0.02, 0.12, 130], [0.08, -0.12, 134]].map(([x, y, z]) => {
      const [px, py] = iso(x, y, z);
      return `<circle cx="${px}" cy="${py}" r="7" fill="${C["warn"]}" opacity="0.85"/><circle cx="${px}" cy="${py}" r="7" fill="none" stroke="${C["screen-bright"]}" stroke-width="1.5"/>`;
    }),
    cylinder(0, 0, 0.32, 6, shade(C["steel-dark"], 1.1), 146),
  ].join(""),
  (W, H) => [
    `<path d="M4,16 Q6,6 18,6 Q26,6 26,14 Q26,26 14,30 Q4,32 4,16 Z" fill="${shade(C["fire"], 0.6)}"/>`,
    ...[0, 1, 2, 3, 4].map((k) => `<line x1="${32 + k * 3}" y1="${6 + k * 8}" x2="${W - 6 - (k % 2) * 2}" y2="${6 + k * 8}" stroke="${k === 2 ? C["toxic"] : C["steel"]}" stroke-width="${k === 2 ? 4 : 2}"/>`),
    label(14, H - 4, "N=1", C["screen-bright"], 10),
  ].join(""),
)));

// ───────────────────────────── 출력 ─────────────────────────────

function render(svg, scale) {
  const r = new Resvg(svg, {
    fitTo: { mode: "zoom", value: scale },
    font: { loadSystemFonts: true, defaultFontFamily: "Consolas" },
    shapeRendering: 1,
  });
  return r.render().asPng();
}

mkdirSync(join(root, "assets-src", "rooms"), { recursive: true });
mkdirSync(join(root, "assets-src", "gen"), { recursive: true });

// room-qz-1~3 = STAGE 3 구역별 연구소 (옛 히든 스테이지 배경 room-quarantine은 히든 삭제와 함께 뺐다)
for (const [name, theme, zone] of [["lab", "lab", null], ["qz-1", "quarantine", "qz-1"], ["qz-2", "quarantine", "qz-2"], ["qz-3", "quarantine", "qz-3"]]) {
  const r = room(theme, zone);
  writeFileSync(join(root, "assets-src", "rooms", `room-${name}.png`), render(r.svg, RES));
  const f = r.frame;
  console.log(`room-${name}: background { scale: ${1 / RES}, offsetX: ${Math.round(r.minX)}, offsetY: ${Math.round(r.minY)}, frame: { x: ${Math.round(f.x)}, y: ${Math.round(f.y)}, w: ${Math.round(f.w)}, h: ${Math.round(f.h)} } }`);
}

const scales = JSON.parse(readFileSync(join(root, "assets-src", "asset-scale.json"), "utf8"));
for (const d of DEV) {
  writeFileSync(join(root, "assets-src", "gen", `${d.name}.png`), render(d.svg, RES));
  scales[d.name] = 1 / RES;
  console.log(`${d.name}: sink ${d.sink}`);
}
writeFileSync(join(root, "assets-src", "asset-scale.json"), JSON.stringify(scales, null, 2) + "\n");

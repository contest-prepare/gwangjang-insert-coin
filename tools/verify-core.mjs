/* 광장의 정의 핵심 규칙·연동 회귀 점검. 실행: node tools/verify-core.mjs */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const C = require(path.join(root, "core.js"));

// 1. lines.js / text.js 로드 및 미러 카드 대사 매핑 확인
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "lines.js"), "utf8"), sandbox);
vm.runInNewContext(fs.readFileSync(path.join(root, "text.js"), "utf8"), sandbox);
const LINES = sandbox.window.LINES;
const TEXT = sandbox.window.TEXT;

for (const id of Object.keys(C.CARDS)) {
  assert.ok(TEXT.CARD[id], `TEXT.CARD missing: ${id}`);
  assert.ok(LINES[`me_${id}`], `LINES missing: me_${id}`);
}

// 2. mirror()가 1막 카드 조합에서도 유효한 cr_* 대사 키를 반환하는지 확인
const act1Ids = Object.keys(C.CARDS).slice(0, Object.keys(C.CARDS).indexOf("tax"));
for (const dmgId of act1Ids.filter((k) => C.CARDS[k].dmg)) {
  for (const allyId of act1Ids.filter((k) => C.CARDS[k].ally)) {
    const run = C.newRun(() => 0.5);
    run.used = { [dmgId]: 5, [allyId]: 4 };
    run.rule = "fee";
    const m = C.mirror(run);
    assert.equal(m.moves.length, 4, "mirror must define 4 moves");
    for (const mv of m.moves) {
      assert.ok(mv.from && C.CARDS[mv.from], `invalid mirror move.from: ${mv.from}`);
      assert.ok(LINES[`cr_${mv.from}`], `LINES missing for mirror card: cr_${mv.from}`);
    }
  }
}

// 3. 세 가지 결말(trust, crush, lose) 도달성 확인
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function playAct2(rule, policy, seed) {
  const rnd = mulberry32(seed);
  const run = C.newRun(rnd);
  run.stage = 3;
  run.rule = rule;
  run.promise = policy === "lose" ? 4 : 1;
  const b = C.battle(run);
  for (let t = 0; t < 40 && !b.over; t++) {
    for (let guard = 0; guard < 20 && !b.over; guard++) {
      const idxs = b.hand.map((_, i) => i).filter((i) => C.canPlay(b, i));
      if (!idxs.length) break;
      if (policy === "lose") break;
      let pick = idxs[0];
      if (policy === "trust") {
        pick = idxs.sort((i, j) => {
          const ci = C.CARDS[b.hand[i]], cj = C.CARDS[b.hand[j]];
          const si = (ci.trust || 0) * 10 + (ci.promise < 0 ? 5 : 0) + (ci.blk || 0) - (ci.anger || 0) * 5;
          const sj = (cj.trust || 0) * 10 + (cj.promise < 0 ? 5 : 0) + (cj.blk || 0) - (cj.anger || 0) * 5;
          return sj - si;
        })[0];
      } else if (policy === "crush") {
        pick = idxs.sort((i, j) => {
          const ci = C.CARDS[b.hand[i]], cj = C.CARDS[b.hand[j]];
          const si = (ci.dmg || 0) * 2 + (ci.en || 0) * 20 + (ci.blk || 0) - (ci.trust || 0) * 4;
          const sj = (cj.dmg || 0) * 2 + (cj.en || 0) * 20 + (cj.blk || 0) - (cj.trust || 0) * 4;
          return sj - si;
        })[0];
      }
      C.play(b, pick);
    }
    if (!b.over) C.endTurn(b);
  }
  return b.over;
}

const reached = new Set();
for (const policy of ["trust", "crush", "lose"]) {
  for (let s = 1; s <= 120; s++) {
    const out = playAct2(policy === "crush" ? "fee" : "open", policy, s);
    if (out) reached.add(out);
  }
}
for (const end of ["trust", "crush", "lose"]) {
  assert.ok(reached.has(end), `Ending unreachable: ${end} (reached: ${[...reached].join(",")})`);
}

// 4. game.js 필수 요소(강좌 URL, 시청 지점, 창작 비유 안내) 확인
const gameJs = fs.readFileSync(path.join(root, "game.js"), "utf8");
assert.ok(gameJs.includes("https://www.kmooc.kr/view/course/detail/20000"), "K-MOOC URL missing");
for (const [k, l] of Object.entries(TEXT.LINK)) assert.ok(l.unit && /\d+분 \d+초/.test(l.at) && l.lec && l.game, `강의 연결 빈칸: ${k}`);
assert.equal(TEXT.LINK.after.at, "26분 59초", "Week 9 timestamp missing");
assert.equal(TEXT.LINK.view.at, "11분 59초", "Week 13 timestamp missing");
assert.ok(gameJs.includes("등장 상황과 인물은 강의를 바탕으로 한 창작입니다"), "Creative setting distinction missing");

console.log(`PASS: cards=${Object.keys(C.CARDS).length}, endings=${[...reached].sort().join(",")}`);

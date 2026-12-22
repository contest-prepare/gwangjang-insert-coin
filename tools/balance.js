// 난이도 확인: node tools/balance.js. 간단한 규칙으로 두는 가상 플레이어를 많이 돌린다.
const C = require('../core.js');
function turn(b, style) {
  for (;;) {
    let best = -1, top = -1e9;
    b.hand.forEach((id, i) => {
      if (!C.canPlay(b, i)) return; const c = C.CARDS[id]; if (c.junk) return;
      const need = Math.max(0, C.intentDmg(b) - b.blk); let v;
      if (style === 'random') v = Math.random();
      else {
        const d = C.cardDmg(b, id); v = Math.min(c.blk || 0, need) * 1.1 + Math.min(c.weak || 0, need) + (c.draw || 0) * 2 + (c.heal ? Math.min(c.heal, b.run.max - b.run.hp) * .8 : 0) - (c.hurt || 0);
        if (!b.ruler) v += (d >= b.foeHp + b.foeBlk ? 99 : d) + (c.ally || 0) * Math.max(1, 5 - b.turn);
        else if (style === 'trust') { if (c.dmg || (c.anger > 0 && c.blk && need < 8) || c.en) return; v += (c.trust || 0) * 4 + (c.promise < 0 && b.run.promise ? 4 : 0); }
        else v += d * 1.2 + (c.en ? 6 : 0) - (c.trust && !c.blk ? 9 : 0);
        v /= Math.max(.5, c.c);
      }
      if (v > top) { top = v; best = i; }
    });
    if (best < 0 || (style !== 'random' && top <= 0)) return; C.play(b, best); if (b.over) return;
  }
}
const N = 3000;
for (const style of ['trust', 'crush', 'random']) for (const rule of ['open', 'ally', 'fee']) {
  const lost = [0, 0, 0], end = {}; let turns = 0, done = 0, n4 = 0;
  for (let k = 0; k < N; k++) {
    const run = C.newRun(); let ok = true;
    for (; run.stage < 3; run.stage++) {
      const b = C.battle(run); while (!b.over) { turn(b, style); if (!b.over) C.endTurn(b); if (b.turn > 60) b.over = 'lose'; }
      turns += b.turn; if (b.over === 'lose') { lost[run.stage]++; ok = false; break; }
      run.deck.push(C.rewards(run)[0]); if (run.stage < 2) run.hp = Math.min(run.max, run.hp + 15);
    }
    if (!ok) continue; done++; run.rule = rule; run.hp = Math.max(run.hp, 1);
    const b = C.battle(run); while (!b.over) { turn(b, style); if (!b.over) C.endTurn(b); if (b.turn > 60) b.over = 'lose'; }
    end[b.over] = (end[b.over] || 0) + 1; n4 += b.turn;
  }
  console.log(style, rule, '1막 패배', lost.map(x => (x / N * 100).toFixed(0) + '%').join(' '), '| 1막 평균 턴', (turns / N).toFixed(1), '| 2막', Object.entries(end).map(([k, v]) => k + ' ' + (v / done * 100).toFixed(0) + '%').join(', '), '턴', (n4 / Math.max(1, done)).toFixed(1));
}

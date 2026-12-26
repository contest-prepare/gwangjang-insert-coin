/* 광장의 정의 - 규칙. 화면과 분리해 두어 Node에서도 돌려 볼 수 있다. */
(function (root) {
  'use strict';
  // dmg 밀기 / blk 막기 / ally 동료 / draw 뽑기 / en 행동력 / heal 결속 회복 / hurt 결속 잃기 / weak 상대 약화
  // promise 약속 / trust 신뢰 / anger 불신 / per 동료 1명당 추가 밀기 / once 한 번 쓰면 사라짐
  const CARDS = {
    push: { n: '함께 밀기', c: 1, dmg: 6 },
    shield: { n: '방패 세우기', c: 1, blk: 6 },
    talk: { n: '말 걸기', c: 1, ally: 1, draw: 1 },
    loot: { n: '전리품 약속', c: 0, ally: 2, promise: 1, once: 1 },
    flag: { n: '깃발 들기', c: 2, ally: 3, blk: 4 },
    charge: { n: '총공세', c: 2, dmg: 7, per: 2 },
    rumor: { n: '소문 퍼뜨리기', c: 1, weak: 4, draw: 1 },
    help: { n: '옆 광장 원군', c: 1, blk: 6, ally: 1 },
    block: { n: '길목 막기', c: 1, dmg: 5, blk: 5 },
    night: { n: '밤샘 토론', c: 0, draw: 2, once: 1 },
    draft: { n: '강제로 데려오기', c: 0, ally: 3, hurt: 4, once: 1 },
    deal: { n: '사냥터 선약', c: 1, dmg: 15, promise: 1 },
    share: { n: '나눠 먹기', c: 1, heal: 6, blk: 3 },
    tax: { n: '밀린 세금', c: 1, once: 1, junk: 1 },
    // 2막: 광장 주인의 카드
    crack: { n: '단속', c: 1, dmg: 12, anger: 1 },
    close: { n: '성문 닫기', c: 1, blk: 10, anger: 1 },
    listen: { n: '귀 기울이기', c: 1, trust: 2 },
    keep: { n: '약속 지키기', c: 1, promise: -1, trust: 2 },
    fix: { n: '규칙 고치기', c: 2, trust: 4, anger: -1 },
    seat: { n: '대화 자리', c: 1, blk: 5, trust: 1 },
    levy: { n: '세금 걷기', c: 0, en: 2, anger: 2 },
    banish: { n: '추방', c: 2, dmg: 26, anger: 2 },
  };
  const START = ['push', 'push', 'push', 'push', 'shield', 'shield', 'shield', 'talk', 'talk', 'loot'];
  const REWARDS = ['flag', 'charge', 'rumor', 'help', 'block', 'night', 'draft', 'deal', 'share'];
  const RULER = ['crack', 'crack', 'close', 'close', 'listen', 'listen', 'keep', 'keep', 'seat', 'seat', 'fix', 'levy', 'banish'];
  const TRUST_GOAL = 24;
  const FOES = [
    { n: '입구 경비대', hp: 46, moves: [{ n: '밀쳐 내기', dmg: 8 }, { n: '창 겨누기', dmg: 11 }, { n: '줄 세우기', dmg: 7, blk: 6 }] },
    { n: '세금 징수대', hp: 84, moves: [{ n: '입장료 인상', dmg: 8, junk: 1 }, { n: '장부 휘두르기', dmg: 14 }, { n: '돈으로 회유', dmg: 6, ally: -2 }, { n: '벽 쌓기', dmg: 9, blk: 10 }] },
    { n: '길드장', hp: 95, moves: [{ n: '검 뽑기', dmg: 10 }, { n: '갈라놓기', dmg: 8, ally: -3, junk: 1 }, { n: '성벽 뒤로', blk: 14, dmg: 8 }, { n: '힘 모으기', blk: 8 }, { n: '일제 공격', dmg: 20 }] },
  ];
  const RULES = {
    open: { n: '모두에게 개방', d: '신뢰 3으로 시작. 대신 연합원들이 몫을 달라며 약속이 2 늘어난다.' },
    ally: { n: '연합원만 무료', d: '결속이 12 늘어난다. 대신 불신 1로 시작한다.' },
    fee: { n: '우리도 입장료 10%', d: '매 턴 행동력이 1 늘어난다. 대신 불신 2로 시작한다.' },
  };
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function newRun(rnd) { return { rnd: rnd || Math.random, deck: START.slice(), hp: 45, max: 45, promise: 0, startAlly: 0, used: {}, rule: null, kept: 0, stage: 0 }; }
  function rewards(run) { return shuffle(REWARDS.slice(), run.rnd).slice(0, 3); }

  // 2막 상대는 1막에서 내가 가장 많이 쓴 카드를 그대로 쓴다
  function mirror(run) {
    const top = f => Object.keys(run.used).filter(k => f(CARDS[k])).sort((a, b) => run.used[b] - run.used[a])[0];
    const a = top(c => c.dmg) || 'push', g = top(c => c.ally) || 'talk', b = top(c => c.blk && c !== CARDS[a] && c !== CARDS[g]) || 'shield';
    return { n: run.rule === 'open' ? '몫을 달라는 옛 동료들' : '광장 밖의 사람들', hp: 58, mirror: true,
      moves: [{ n: CARDS[g].n, power: 1, dmg: 4, from: g }, { n: CARDS[a].n, dmg: 10, from: a }, { n: CARDS[b].n, blk: 8, dmg: 6, from: b }, { n: CARDS[a].n, dmg: 13, from: a }] };
  }
  function battle(run) {
    const ruler = run.stage === 3, foe = ruler ? mirror(run) : FOES[run.stage];
    const b = { run, ruler, foe, foeHp: foe.hp, foeMax: foe.hp, foeBlk: 0, step: 0, power: 0, weak: 0, blk: 0, ally: ruler ? 0 : run.startAlly, trust: 0, anger: 0,
      energy: 0, perTurn: 3, turn: 0, hand: [], pile: shuffle((ruler ? RULER : run.deck).slice(), run.rnd), off: [], over: null };
    if (ruler) {
      run.hp = Math.min(run.max, Math.max(run.hp, 40));
      if (run.rule === 'open') { b.trust = 3; run.promise += 2; }
      if (run.rule === 'ally') { run.max += 12; run.hp += 12; b.anger = 1; }
      if (run.rule === 'fee') { b.perTurn = 4; b.anger = 2; }
    }
    begin(b); return b;
  }
  function draw(b, n) {
    while (n-- > 0 && b.hand.length < 8) {
      if (!b.pile.length) { if (!b.off.length) return; b.pile = shuffle(b.off, b.run.rnd); b.off = []; }
      b.hand.push(b.pile.pop());
    }
  }
  function begin(b) { b.turn++; b.blk = 0; b.energy = b.perTurn; draw(b, 5); }
  const intent = b => b.foe.moves[b.step % b.foe.moves.length];
  function intentDmg(b) { const m = intent(b); if (!m.dmg) return 0; return Math.max(0, m.dmg + b.power + (b.ruler ? b.anger + b.run.promise : 0) - b.weak); }
  function cardDmg(b, id) { const c = CARDS[id]; return c.dmg ? c.dmg + (b.ruler ? 0 : b.ally * (1 + (c.per || 0))) : 0; }
  function canPlay(b, i) { const c = CARDS[b.hand[i]]; return !b.over && !!c && c.c <= b.energy; }
  function play(b, i) {
    if (!canPlay(b, i)) return null;
    const id = b.hand[i], c = CARDS[id], run = b.run, ev = { id, dmg: 0 };
    b.hand.splice(i, 1); b.energy -= c.c;
    if (!b.ruler && !c.junk) run.used[id] = (run.used[id] || 0) + 1;
    if (c.dmg) { let d = cardDmg(b, id); const s = Math.min(d, b.foeBlk); b.foeBlk -= s; d -= s; b.foeHp = Math.max(0, b.foeHp - d); ev.dmg = d; }
    if (c.blk) b.blk += c.blk;
    if (c.ally) b.ally += c.ally;
    if (c.weak) b.weak += c.weak;
    if (c.en) b.energy += c.en;
    if (c.heal) run.hp = Math.min(run.max, run.hp + c.heal);
    if (c.hurt) run.hp = Math.max(1, run.hp - c.hurt);
    if (c.promise > 0) run.promise += c.promise;
    if (c.promise < 0) { if (run.promise > 0) { run.promise--; run.kept++; b.trust += c.trust; } else b.trust += 1; } else if (c.trust) b.trust += c.trust;
    if (c.anger) b.anger = Math.max(0, b.anger + c.anger);
    if (c.once) { /* 이번 싸움에서 사라진다 */ } else b.off.push(id);
    if (c.draw) draw(b, c.draw);
    if (b.foeHp <= 0) b.over = b.ruler ? 'crush' : 'win';
    else if (b.ruler && b.trust >= TRUST_GOAL) b.over = 'trust';
    return ev;
  }
  function endTurn(b) {
    if (b.over) return null;
    const m = intent(b), dmg = intentDmg(b), run = b.run;
    b.off.push(...b.hand); b.hand = []; b.foeBlk = 0;
    const s = Math.min(b.blk, dmg), hit = dmg - s;
    run.hp = Math.max(0, run.hp - hit);
    if (m.blk) b.foeBlk = m.blk;
    if (m.power) b.power += m.power;
    if (m.ally) b.ally = Math.max(0, b.ally + m.ally);
    if (m.junk) b.off.push('tax');
    b.weak = 0; b.step++;
    if (run.hp <= 0) b.over = 'lose'; else begin(b);
    return { move: m, dmg: hit, blocked: s };
  }
  const api = { CARDS, RULES, FOES, TRUST_GOAL, newRun, rewards, mirror, battle, play, endTurn, canPlay, intent, intentDmg, cardDmg };
  if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);

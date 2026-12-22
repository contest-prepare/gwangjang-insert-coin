/* 광장의 정의 - 화면과 이야기. 규칙은 core.js에 있다.
 * 중앙대학교 K-MOOC 「게임 인문학」 9주차(인간은 선한가 악한가)와 13주차(FPS게임과 세계시민)를 카드 전략으로 옮겼다.
 * 등장 상황과 인물은 모두 창작이다. 그림과 소리는 생성형 AI로 만들었다.
 */
(() => {
  'use strict';
  const COURSE_URL = 'https://www.kmooc.kr/view/course/detail/20000';
  const C = window.Core, app = document.getElementById('app'), sayBox = document.getElementById('say');
  const IMG = {}; ['plaza'].forEach(n => { const im = new Image(); im.onload = () => { IMG[n] = im; }; im.src = 'assets/img/' + n + '.jpg'; });

  const SFX_NAMES = ['coin', 'join', 'push', 'cheer', 'hit', 'switch', 'gavel', 'march', 'click'];
  const BGM_NAMES = ['bgm_title', 'bgm_act1', 'bgm_act2', 'bgm_end'];
  // 소리는 Web Audio로 튼다. 휴대폰 사파리도 첫 터치 때 한 번만 풀어 주면 이후 소리가 모두 난다.
  const RAW = {}, BUF = {};
  [...SFX_NAMES, ...BGM_NAMES].forEach(n => {
    fetch('assets/sfx/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => { RAW[n] = b; if (actx) decode(n); }).catch(() => {});
  });
  function decode(n) {
    const raw = RAW[n]; if (!raw) return;
    delete RAW[n];
    actx.decodeAudioData(raw, b => { BUF[n] = b; if (bgmName === n && !bgm) startBgm(); }, () => {});
  }

  // ---------- 소리 ----------
  let soundOn = true, actx = null, bgm = null, bgmName = '';
  function audio() {
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
      if (actx) Object.keys(RAW).forEach(decode);
    }
    if (actx && actx.state !== 'running' && !document.hidden) actx.resume().catch(() => {});
    return actx;
  }
  function beep(freq, dur, type = 'square', vol = 0.06, slide = 0) {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, a.currentTime);
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), a.currentTime + dur);
    g.gain.setValueAtTime(vol, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + dur);
  }
  const SYN = {
    coin: () => { beep(988, .08); setTimeout(() => beep(1319, .25), 80); },
    join: () => { beep(660, .06, 'triangle', .07); setTimeout(() => beep(880, .1, 'triangle', .07), 60); },
    push: () => beep(140, .25, 'sawtooth', .07, -60),
    cheer: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .18, 'triangle', .07), i * 110)),
    hit: () => beep(90, .5, 'sawtooth', .09, -50),
    switch: () => { beep(300, .3, 'sine', .07, 500); },
    gavel: () => beep(180, .15, 'square', .08),
    march: () => [0, 1, 2].forEach(i => setTimeout(() => beep(110, .12, 'square', .06), i * 180)),
    click: () => beep(1200, .03, 'square', .04),
  };
  function play(n, vol, loop) {
    const src = actx.createBufferSource(), g = actx.createGain();
    src.buffer = BUF[n]; src.loop = loop; g.gain.value = vol;
    src.connect(g); g.connect(actx.destination); src.start();
    return src;
  }
  function sfx(n) {
    if (!soundOn) return;
    if (actx && BUF[n]) { play(n, 0.8, false); return; }
    if (actx && SYN[n]) SYN[n]();
  }
  function stopBgm() { if (bgm) { try { bgm.stop(); } catch (e) {} bgm = null; } }
  function startBgm() { if (soundOn && actx && bgmName && BUF[bgmName] && !bgm) bgm = play(bgmName, 0.35, true); }
  function music(n) {
    if (bgmName === n) return;
    stopBgm(); bgmName = n; startBgm();
  }
  function setSound(on) { soundOn = on; if (on) startBgm(); else stopBgm(); }
  // 다른 화면으로 가면 소리를 멈추고, 돌아오면 이어서 튼다
  document.addEventListener('visibilitychange', () => {
    if (!actx) return;
    if (document.hidden) actx.suspend().catch(() => {}); else actx.resume().catch(() => {});
  });


  ['pointerdown', 'pointerup', 'click', 'keydown'].forEach(ev => window.addEventListener(ev, () => audio()));

  // ---------- 도구 ----------
  let run, B, seen = {}, busy = false, sayT = 0, timer = 0;
  try { seen = JSON.parse(localStorage.getItem('gwangjang-ends')) || {}; } catch (e) {}
  const el = html => { app.innerHTML = html; app.scrollTop = 0; };
  const on = (sel, fn) => app.querySelectorAll(sel).forEach((n, i) => n.addEventListener('click', () => fn(n.dataset.k, i, n)));
  function say(s, ms = 1500) { sayBox.textContent = s; sayBox.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => sayBox.classList.remove('on'), ms); }
  function effect(id, b) {
    const c = C.CARDS[id], o = [];
    if (c.dmg) { const d = b ? C.cardDmg(b, id) : c.dmg; o.push('밀기 ' + d); if (c.per && !b) o.push('동료마다 +3'); }
    if (c.blk) o.push('막기 ' + c.blk); if (c.ally) o.push('동료 +' + c.ally); if (c.weak) o.push('상대 공격 -' + c.weak);
    if (c.heal) o.push('결속 +' + c.heal); if (c.hurt) o.push('결속 -' + c.hurt); if (c.en) o.push('행동력 +' + c.en); if (c.draw) o.push('카드 ' + c.draw + '장');
    if (c.promise > 0) o.push('약속 +1'); if (c.promise < 0) { o.push(b && !b.run.promise ? '신뢰 +1' : '약속 -1'); if (!b || b.run.promise) o.push('신뢰 +2'); } else if (c.trust) o.push('신뢰 +' + c.trust);
    if (c.anger > 0) o.push('불신 +' + c.anger); if (c.anger < 0) o.push('불신 -1'); if (c.junk) o.push('효과 없음'); if (c.once) o.push('싸움마다 1번');
    return o.join('<br>');
  }
  const kind = id => { const c = C.CARDS[id]; return c.junk ? 'x' : c.dmg ? 'a' : c.blk && !c.trust ? 'b' : 'g'; };
  const cardHtml = (id, i, b, off) => `<button class="card ${kind(id)}" data-k="${id}" ${off ? 'disabled' : ''}><b>${C.CARDS[id].n}</b><em>${C.CARDS[id].c}</em><span>${effect(id, b)}</span></button>`;

  // ---------- 이야기 화면 ----------
  function page(html, bg) { B = null; el(`<section class="page" ${bg ? `style="background-image:linear-gradient(rgba(20,19,31,.72),rgba(20,19,31,.9)),url(assets/img/${bg}.jpg)"` : ''}>${html}</section>`); }
  function title() {
    music('bgm_title'); B = null;
    const n = Object.keys(seen).length;
    el(`<section class="page" style="background-image:linear-gradient(rgba(20,19,31,.35),rgba(20,19,31,.05) 45%,rgba(20,19,31,.92) 78%),url(assets/img/title.jpg)">
      <h1>광장의 정의</h1><p><b>내가 쓴 카드가 나를 겨눈다</b></p>
      <div class="push" style="display:grid;gap:10px"><p>카드로 광장을 되찾고, 그 광장의 주인이 되어 보세요. 약 7분, 결말 3개${n ? ` (본 결말 ${n}개)` : ''}</p>
      <button class="btn" data-k="go">시작하기</button><button class="btn sub" data-k="snd">${soundOn ? '소리 켜짐' : '소리 꺼짐'}</button></div></section>`);
    on('.btn', (k, i, n2) => { if (k === 'snd') { setSound(!soundOn); n2.textContent = soundOn ? '소리 켜짐' : '소리 꺼짐'; } else { sfx('coin'); run = C.newRun(); intro(); } });
  }
  function intro() {
    page(`<h2>광장 입장료 15%</h2><p>한 길드가 광장 입구를 막고 입장료를 받기 시작했습니다. 못 내는 사람은 쫓겨납니다.</p><p>당신은 흩어진 사람들을 모아 입구를 되찾으려 합니다.</p>
      <div class="lecture" style="display:grid;gap:8px"><p><b>밀기</b> 상대의 지배력을 깎습니다. 0이 되면 이깁니다.</p><p><b>막기</b> 이번 턴에 받을 공격을 줄입니다.</p><p><b>동료</b> 모을수록 밀기가 세집니다.</p><p><b>약속</b> 지금은 공짜로 힘이 됩니다. 나중에 돌아옵니다.</p></div>
      <button class="btn push">광장으로 가기</button>`, 'plaza');
    on('.btn', () => { sfx('click'); map(); });
  }
  function map() {
    B = null; music('bgm_act1');
    const names = C.FOES.map(f => f.n), top = [31, 49, 67];
    el(`<section id="map"><div class="gate">광장 입구</div>${names.map((n, i) => { const k = 2 - i; return `<div class="stop ${k < run.stage ? 'done' : k === run.stage ? 'now' : ''}" style="top:${top[i]}%">${k + 1}. ${names[k]}${k < run.stage ? ' (통과)' : ''}</div>`; }).join('')}
      <div class="stop here" style="top:79%;min-width:0">우리 연합</div>
      <div class="bar"><p>${['입구까지 세 무리를 지나야 합니다. 먼저 경비대입니다.', '경비대가 물러났습니다. 다음은 입장료를 걷는 징수대입니다.', '입구가 눈앞입니다. 길드장이 직접 나왔습니다.'][run.stage]}</p><button class="btn">${names[run.stage]}${run.stage === 2 ? '과' : '와'} 맞서기</button></div></section>`);
    on('.btn', () => { sfx('march'); start(); });
  }

  // ---------- 싸움 ----------
  function start() { B = C.battle(run); if (B.ruler) music('bgm_act2'); render(true); say(B.ruler ? '이제 당신이 광장을 지킵니다' : '아래 카드를 눌러 쓰세요', 2000); }
  const HELP = {
    ally: '동료: 밀기 카드가 동료 수만큼 세집니다.', promise: '약속: 지키지 않은 약속만큼 2막에서 상대의 공격이 세집니다.', blk: '막기: 이번 턴에만 공격을 막습니다.',
    anger: '불신: 불신만큼 상대의 공격이 세집니다.', deck: '뽑을 카드가 떨어지면 쓴 카드를 섞어 다시 뽑습니다.', weak: '이번 턴 상대의 공격이 약해집니다.', power: '사람들이 모일수록 공격이 세집니다.' };
  function render(first) {
    const b = B, m = C.intent(b), d = C.intentDmg(b), acts = [];
    if (m.dmg) acts.push('공격 ' + d); if (m.blk) acts.push('막기 ' + m.blk); if (m.ally) acts.push('동료 ' + m.ally); if (m.junk) acts.push('밀린 세금 카드 넣기'); if (m.power) acts.push('사람 모으기');
    const tag = (k, s) => `<button data-k="${k}">${s}</button>`;
    el(`<section class="fight"><div class="head"><span>${b.ruler ? '2막 광장을 지켜라' : '1막 광장을 되찾아라 ' + (run.stage + 1) + '/3'}</span><button data-k="snd">${soundOn ? '소리 켜짐' : '소리 꺼짐'}</button></div>
      <div class="who foe"><span>${b.foe.n}</span><span>${b.ruler ? '분노' : '지배력'} ${b.foeHp}</span><div class="hp"><i style="width:${b.foeHp / b.foeMax * 100}%"></i></div>
      <div class="next">다음 행동: ${b.ruler ? '내가 쓰던 ' : ''}「${m.n}」 ${acts.join(', ')}</div>${b.foeBlk || b.weak || b.power ? `<div class="tags">${b.foeBlk ? tag('blk', '막기 ' + b.foeBlk) : ''}${b.weak ? tag('weak', '약해짐 ' + b.weak) : ''}${b.power ? tag('power', '모인 힘 ' + b.power) : ''}</div>` : ''}</div>
      <canvas id="stage" aria-hidden="true"></canvas>
      <div class="who me"><span>${b.ruler ? '내 자리' : '우리의 결속'}</span><span>${run.hp}/${run.max}</span><div class="hp"><i style="width:${run.hp / run.max * 100}%"></i></div>
      ${b.ruler ? `<span>사람들의 신뢰</span><span>${Math.min(b.trust, C.TRUST_GOAL)}/${C.TRUST_GOAL}</span><div class="hp trust"><i style="width:${Math.min(100, b.trust / C.TRUST_GOAL * 100)}%"></i></div>` : ''}
      <div class="tags">${tag('blk', '막기 ' + b.blk)}${b.ruler ? tag('anger', '불신 ' + b.anger) : tag('ally', '동료 ' + b.ally)}${tag('promise', '약속 ' + run.promise)}${tag('deck', '남은 카드 ' + b.pile.length)}</div></div>
      <div class="hand">${b.hand.map((id, i) => cardHtml(id, i, b, !C.canPlay(b, i))).join('')}</div>
      <div class="foot"><strong>행동력 ${b.energy}/${b.perTurn}</strong><button class="btn" id="end">턴 넘기기</button></div></section>`);
    on('.card', (id, i) => use(i)); on('.tags button', k => say(HELP[k], 2600)); app.querySelector('#end').onclick = endTurn;
    on('.head button', (k, i, n) => { setSound(!soundOn); n.textContent = soundOn ? '소리 켜짐' : '소리 꺼짐'; });
    if (first && b.ruler) app.querySelector('.fight').classList.add('flip');
    paint();
  }
  function use(i) {
    if (busy || !B) return; const r = C.play(B, i); if (!r) return;
    const c = C.CARDS[r.id]; sfx(c.dmg ? 'push' : c.ally || c.trust ? 'join' : 'click');
    render(); if (r.dmg) { app.querySelector('.foe').classList.add('shake'); say('밀기 ' + r.dmg, 700); }
    if (B.over) finish();
  }
  function endTurn() {
    if (busy || !B || B.over) return; const r = C.endTurn(B); if (!r) return;
    sfx(r.dmg ? 'hit' : 'switch'); render(); if (r.dmg) app.querySelector('.me').classList.add('shake');
    say(`${B.foe.n}: 「${r.move.n}」` + (r.move.dmg ? (r.dmg ? ` ${r.dmg} 밀렸습니다` : ' 모두 막았습니다') : ''), 1700);
    if (B.over) finish();
  }
  function finish() { busy = true; const o = B.over; clearTimeout(timer); timer = setTimeout(() => { busy = false; sayBox.classList.remove('on'); if (B && B.ruler) ending(o); else if (o === 'win') won(); else lost(); }, 900); }
  document.addEventListener('keydown', e => { if (!B || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (/^[1-8]$/.test(e.key)) use(+e.key - 1); else if (e.key.toLowerCase() === 'e') endTurn(); });

  function won() {
    sfx('cheer'); const three = C.rewards(run), last = run.stage === 2;
    if (last) { run.stage = 3; return rule(); }
    page(`<h2>${C.FOES[run.stage].n}가 물러났습니다</h2><p>다음 싸움에 가져갈 카드를 한 장 고르세요.</p><div class="cards3">${three.map((id, i) => cardHtml(id, i)).join('')}</div><p class="small">「사냥터 선약」처럼 약속이 붙은 카드는 강한 대신 나중에 갚아야 합니다.</p>`, 'plaza');
    on('.card', id => { sfx('click'); run.deck.push(id); run.stage++; run.stage === 1 ? camp() : bargain(); });
  }
  function lost() {
    page(`<h2>연합이 흩어졌습니다</h2><p>소문을 들은 사람 둘이 더 찾아왔습니다. 결속을 모두 회복하고 같은 상대에게 다시 도전합니다.</p><button class="btn push">다시 모이기</button>`, 'plaza');
    run.hp = run.max; run.startAlly = Math.min(6, run.startAlly + 2); on('.btn', () => { sfx('join'); start(); });
  }
  function choose(head, text, opts) {
    page(`<h2>${head}</h2><p>${text}</p>${opts.map((o, i) => `<button class="pick" data-k="${i}"><b>${o[0]}</b>${o[1]}</button>`).join('')}`, 'plaza');
    on('.pick', (k, i) => { sfx('gavel'); opts[i][2](); });
  }
  function camp() {
    choose('지친 사람들', '첫 싸움을 이겼지만 다들 지쳤습니다. 오늘 밤을 어떻게 보낼까요?', [
      ['함께 쉰다', '결속을 25 회복합니다.', () => { run.hp = Math.min(run.max, run.hp + 25); map(); }],
      ['밤새 사람을 모은다', '결속을 8 회복하고, 남은 싸움을 동료 1명과 시작합니다.', () => { run.hp = Math.min(run.max, run.hp + 8); run.startAlly++; map(); }]]);
  }
  function bargain() {
    choose('사냥터 지분을 달라는 사람들', '힘센 무리가 합류하겠다고 합니다. 조건은 이긴 뒤 사냥터를 먼저 쓰는 것입니다.', [
      ['약속한다', '결속 15 회복, 길드장과의 싸움을 동료 3명 더 데리고 시작합니다. 약속이 2 늘어납니다.', () => { run.hp = Math.min(run.max, run.hp + 15); run.startAlly += 3; run.promise += 2; map(); }],
      ['모두의 것이라고 설득한다', '무리는 떠납니다. 남은 사람들의 마음이 모여 결속을 30 회복합니다.', () => { run.hp = Math.min(run.max, run.hp + 30); map(); }]]);
  }
  function rule() {
    choose('광장을 되찾았습니다', `이제 광장의 규칙은 당신이 정합니다.${run.promise ? ` 싸우는 동안 한 약속이 ${run.promise}개 남아 있습니다.` : ''}`, Object.keys(C.RULES).map(k => [C.RULES[k].n, C.RULES[k].d, () => { run.rule = k; turnover(); }]));
  }
  function turnover() {
    const list = Object.keys(run.used).sort((a, b) => run.used[b] - run.used[a]).slice(0, 3).map(k => `「${C.CARDS[k].n}」 ${run.used[k]}번`).join(', ');
    const line = { open: '문은 모두에게 열렸습니다. 그런데 함께 싸운 이들이 묻습니다. "깃발은 우리가 꽂았는데 왜 똑같이 나눠?"', ally: '입구에 새 간판이 걸렸습니다. "연합원만 무료." 들어가지 못한 사람들이 중얼거립니다. "주인만 바뀌었네."', fee: '입구에 새 간판이 걸렸습니다. "입장료 10%." 돌아선 사람들이 중얼거립니다. "5% 깎아 준 게 해방이야?"' }[run.rule];
    music(''); sfx('switch');
    page(`<h2>자리가 뒤집혔습니다</h2><p>${line}</p><p>사람들이 다시 입구로 모여듭니다. 이번에 문을 막고 선 사람은 <b>당신</b>입니다.</p><p>그들은 당신에게 배운 방법을 씁니다.<br><b>${list}</b></p>
      <div class="lecture" style="display:grid;gap:8px"><p><b>신뢰 ${C.TRUST_GOAL}</b>를 쌓으면 싸움을 멈출 수 있습니다.</p><p><b>분노를 0</b>으로 눌러도 자리는 지킵니다. 대신 누를수록 불신이 쌓입니다.</p>${run.promise ? '<p><b>약속 지키기</b> 카드로 남은 약속을 갚으면 공격이 약해집니다.</p>' : ''}</div><button class="btn push">입구에 서기</button>`, 'plaza');
    on('.btn', () => { sfx('march'); start(); });
  }
  const ENDS = {
    trust: ['열린 광장', '사람들이 손을 내렸습니다. 당신은 이긴 사람의 몫보다 규칙을 먼저 고쳤습니다. 광장에는 문지기가 필요 없어졌습니다.'],
    crush: ['새 독점자', '광장은 조용해졌습니다. 입구에는 당신의 간판이 걸려 있습니다. 멀리서 누군가 흩어진 사람들을 모으기 시작합니다. 처음의 당신처럼.'],
    lose: ['다시 뒤집힌 광장', '사람들이 입구를 열었습니다. 환호 속에서 누군가 새 규칙을 적기 시작합니다. 그 손에는 당신이 쓰던 카드가 들려 있습니다.'] };
  function ending(o) {
    seen[o] = 1; try { localStorage.setItem('gwangjang-ends', JSON.stringify(seen)); } catch (e) {}
    music('bgm_end'); sfx(o === 'trust' ? 'cheer' : 'gavel');
    page(`<p class="dim">결말 ${Object.keys(seen).length}/3</p><h2>${ENDS[o][0]}</h2><p>${ENDS[o][1]}</p><p class="dim">광장의 규칙: ${C.RULES[run.rule].n}<br>지킨 약속 ${run.kept}개, 남은 약속 ${run.promise}개</p>
      <div class="lecture" style="display:grid;gap:10px"><span class="week">9주차 「인간은 선한가 악한가」</span><p>강의 속 리니지2 바츠 해방 전쟁의 혁명군도 승리 뒤 전리품을 두고 갈라졌고, 사냥터를 통제하며 스스로 명분을 저버렸습니다.</p>
      <span class="week">13주차 「FPS게임과 미국패권주의, 세계시민으로」</span><p>강의 속 〈배틀필드 V〉는 쓰러진 병사 대신 다른 진영 병사의 눈으로 전쟁을 보여 줍니다. 조금 전 당신도 반대편에 섰습니다.</p></div>
      <button class="btn push" data-k="more">강의에 남은 질문 보기</button><button class="btn sub" data-k="again">다른 결말 보기</button>`, 'ending');
    on('.btn', k => { sfx('click'); k === 'more' ? course() : title(); });
  }
  function course() {
    const q = [['9주', '이긴 쪽은 왜 같은 잘못을 되풀이할까?'], ['13주', '총구가 향할 곳은 누가 정했을까?'], ['6주', '만리장성은 정말 중화를 지켰을까?'], ['11주', '왜 3~40대는 레트로 게임에 돈을 쓸까?'], ['5주', '게임 속 표준 전쟁의 승자는?']];
    page(`<h2>이 질문들의 답은 강의 안에 있습니다</h2><div class="ask">${q.map(x => `<b>${x[0]}</b><span>${x[1]}</span>`).join('')}</div>
      <div class="lecture"><p><b>중앙대학교 K-MOOC 「게임 인문학」</b></p><p class="dim">게임 속에 비친 사람과 사회를 읽는 강좌<br>15주, 학습인정 15시간, 이수증 발급</p></div>
      <a class="btn push" href="${COURSE_URL}" target="_blank" rel="noopener">강좌 보러 가기</a><button class="btn sub">처음부터 다시 하기</button>
      <p class="small">게임 인문학 수강생이 강의를 듣고 만든 게임입니다. 등장 상황과 인물은 창작이며, 제작에 생성형 AI를 썼습니다.</p>`, 'ending');
    on('button.btn', () => { sfx('coin'); title(); });
  }

  // ---------- 무대 그림 ----------
  function person(g, x, y, s, body, hair, guard) {
    const r = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x + a * s), Math.round(y + b * s), Math.ceil(w * s), Math.ceil(h * s)); };
    r(-6, 2, 12, 3, 'rgba(0,0,0,.28)'); r(-4, -14, 8, 7, '#f1c27d'); r(-5, -16, 10, 3, hair); r(-5, -7, 10, 8, body); r(-4, 1, 3, 3, '#222'); r(1, 1, 3, 3, '#222');
    r(-3, -11, 1, 2, guard ? '#d33' : '#222'); r(2, -11, 1, 2, guard ? '#d33' : '#222'); if (guard) r(6, -17, 1, 20, '#c9c9d6');
  }
  function paint() {
    const cv = app.querySelector('#stage'); if (!cv || !B) return;
    const dpr = Math.min(devicePixelRatio || 1, 3), w = cv.clientWidth, h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr); g.imageSmoothingEnabled = false;
    if (IMG.plaza) { const im = IMG.plaza, sh = Math.min(im.height, im.width * h / w); g.drawImage(im, 0, im.height * .035, im.width, sh, 0, 0, w, h); } else { g.fillStyle = '#b9ad94'; g.fillRect(0, 0, w, h); }
    const s = Math.max(1.5, Math.min(2.3, h / 92)), hair = ['#2a1d12', '#555', '#6b3e1f', '#1a1a1a'], row = (n, y, color, guard, x0, x1) => { for (let i = 0; i < n; i++) { const k = n === 1 ? .5 : i / (n - 1); person(g, x0 + (x1 - x0) * k, y + (i % 2) * 7, s, typeof color === 'string' ? color : color[i % color.length], hair[i % 4], guard); } };
    const crowd = ['#7a8597', '#8c7a6b', '#4f8f7a', '#a06a5a'];
    // 문 앞(위)은 언제나 광장을 쥔 쪽이다. 2막에서는 내가 위에 선다
    const top = h * .5, low = h - 14;
    if (B.ruler) { row(1, top, '#ffd23f', true, w / 2, w / 2); row(4, top, '#2f6fb5', true, w * .22, w * .78); row(Math.max(2, Math.ceil(B.foeHp / 9)), low, crowd, false, w * .12, w * .88); }
    else { row(Math.max(1, Math.ceil(B.foeHp / B.foeMax * 5)), top, '#2b2233', true, w * .25, w * .75); row(1 + Math.min(9, B.ally), low, ['#ffd23f', ...crowd], false, w / 2 - Math.min(9, B.ally) * w * .042, w / 2 + Math.min(9, B.ally) * w * .042); }
    const label = (s2, y, c) => { g.font = '800 13px "Pretendard","Malgun Gothic",sans-serif'; g.textAlign = 'center'; const tw = g.measureText(s2).width + 14; g.fillStyle = c; g.fillRect(w / 2 - tw / 2, y - 11, tw, 22); g.fillStyle = '#1b1a29'; g.textBaseline = 'middle'; g.fillText(s2, w / 2, y + 1); };
    label(B.ruler ? '광장 입구: 내가 지키는 중' : '광장 입구', 15, B.ruler ? '#8fdca4' : '#ffd23f');
  }
  window.addEventListener('resize', paint);
  if (location.hash.startsWith('#debug')) window.__game = { get B() { return B; }, get run() { return run; }, set run(v) { run = v; }, C, start, rule, ending, course, render };
  title();
})();

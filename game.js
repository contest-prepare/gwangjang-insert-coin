/* 광장의 정의 - 화면과 이야기. 규칙은 core.js에 있다.
 * 중앙대학교 K-MOOC 「게임 인문학」 9주차(인간은 선한가 악한가)와 13주차(FPS게임과 세계시민)를 카드 전략으로 옮겼다.
 * 등장 상황과 인물은 모두 창작이다. 그림과 소리는 생성형 AI로 만들었다.
 */
(() => {
  'use strict';
  const COURSE_URL = 'https://www.kmooc.kr/view/course/detail/20000';
  const C = window.Core, app = document.getElementById('app'), sayBox = document.getElementById('say');
  const IMG = {}; ['plaza'].forEach(n => { const im = new Image(); im.onload = () => { IMG[n] = im; }; im.src = 'assets/img/' + n + '.jpg'; });

  const T = window.TEXT, LINES = window.LINES || {};
  const SFX_NAMES = ['coin', 'join', 'cheer', 'switch', 'gavel', 'march', 'click', ...Object.keys(C.CARDS).map(k => 'c_' + k),
    'u_draw', 'u_pick', 'u_no', 'u_turn', 'u_end', 'f_slam', 'f_guard', 'f_tax', 'f_boss', 'f_crowd', 'f_wall', 'f_power', 'blocked', 'hurt', 'foe_down', 'trust_up', 'anger_up', 'reward', 'flip'];
  const BGM_NAMES = ['bgm_title', 'bgm_act1', 'bgm_act2', 'bgm_end'];
  // 소리는 Web Audio로 튼다. 휴대폰 사파리도 첫 터치 때 한 번만 풀어 주면 이후 소리가 모두 난다.
  const RAW = {}, BUF = {}, asked = {};
  // 그림을 먼저 받고, 소리는 3개씩 차례로 받는다. 바로 필요한 소리는 줄 앞에 세운다
  const line = []; let going = 0, ready = false;
  function load(n, now) {
    if (asked[n]) return; asked[n] = 1;
    if (now) line.unshift(n); else line.push(n); pump();
  }
  function pump() {
    while (ready && going < 3 && line.length) {
      const n = line.shift(); going++;
      fetch('assets/' + (LINES[n] ? 'voice/' : 'sfx/') + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => { RAW[n] = b; if (actx) decode(n); }).catch(() => {}).then(() => { going--; pump(); });
    }
  }
  const PICS = [...Object.keys(C.CARDS), 'p_me', 'p_guard', 'p_tax', 'p_boss', 'p_crowd'].map(n => { const im = new Image(); im.src = 'assets/card/' + n + '.jpg'; return im; });
  const go = () => { if (!ready) { ready = true; pump(); } };
  Promise.all(PICS.slice(-5).concat(PICS.slice(0, 6)).map(im => im.decode().catch(() => {}))).then(go); setTimeout(go, 2500);
  ['bgm_title', 'coin', 'click'].forEach(n => load(n)); SFX_NAMES.forEach(n => load(n)); BGM_NAMES.forEach(n => load(n));
  function decode(n) {
    const raw = RAW[n]; if (!raw) return;
    delete RAW[n];
    actx.decodeAudioData(raw, b => { BUF[n] = b; if (bgmName === n && !bgm) startBgm(); if (want && want.n === n && Date.now() - want.t < 1200) voice(n); }, () => {});
  }

  // ---------- 소리 ----------
  let soundOn = true, actx = null, bgm = null, bgmName = '', want = null, talk = null;
  function audio() {
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
      if (actx) Object.keys(RAW).forEach(decode);
    }
    if (actx && actx.state !== 'running' && !document.hidden) actx.resume().catch(() => {});
    return actx;
  }
  function play(n, vol, loop) {
    const src = actx.createBufferSource(), g = actx.createGain();
    src.buffer = BUF[n]; src.loop = loop; g.gain.value = vol;
    src.connect(g); g.connect(actx.destination); src.start();
    return { src, g, stop() { const t = actx.currentTime; g.gain.setTargetAtTime(0, t, .03); src.stop(t + .15); } };
  }
  function sfx(n, vol = .7, wait = 0) {
    if (!soundOn || !actx) return;
    if (wait) { setTimeout(() => sfx(n, vol), wait); return; }
    if (BUF[n]) play(n, vol, false);
  }
  // 목소리는 한 번에 하나만. 말하는 동안 배경음을 낮춘다. 소리가 꺼져 있어도 말풍선은 나온다
  let voiceT = 0;
  function voice(n) {
    want = null; if (!soundOn || !actx) return;
    if (!BUF[n]) { want = { n, t: Date.now() }; if (line.includes(n)) { line.splice(line.indexOf(n), 1); line.unshift(n); } load(n, true); return; }
    if (talk) { try { talk.stop(); } catch (e) {} }
    const me = talk = play(n, 1, false);
    if (bgm) bgm.g.gain.setTargetAtTime(.13, actx.currentTime, .08);
    me.src.onended = () => { if (talk === me) { talk = null; if (bgm) bgm.g.gain.setTargetAtTime(BGM_VOL, actx.currentTime, .3); } };
  }
  function speak(n, who, wait = 0, polite) {
    if (!LINES[n]) return;
    clearTimeout(voiceT);
    voiceT = setTimeout(() => { if (polite && talk) return; voice(n); if (who) bubble(who, LINES[n]); }, wait);
  }
  const BGM_VOL = .32;
  function stopBgm() { if (bgm) { try { bgm.stop(); } catch (e) {} bgm = null; } }
  function startBgm() { if (soundOn && actx && bgmName && BUF[bgmName] && !bgm) bgm = play(bgmName, BGM_VOL, true); }
  function music(n) {
    if (bgmName === n) return;
    stopBgm(); bgmName = n; startBgm();
  }
  function setSound(on) { soundOn = on; if (on) startBgm(); else { stopBgm(); if (talk) { talk.stop(); talk = null; } } }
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
  const LONG = { a: '밀기 카드', b: '막기 카드', g: '사람 카드', x: '짐 카드' };
  const cardHtml = (id, b, off, st = '') => `<button class="card ${kind(id)} ${off ? 'off' : ''}" data-k="${id}" style="${st}" aria-label="${C.CARDS[id].n}, 행동력 ${C.CARDS[id].c}. ${T.CARD[id].do}"><i class="art" style="background-image:url(assets/card/${id}.jpg)"></i><em>${C.CARDS[id].c}</em><b>${C.CARDS[id].n}</b><span>${effect(id, b)}</span></button>`;
  const info = id => `<i class="art ${kind(id)}" style="background-image:url(assets/card/${id}.jpg)"></i><div><h3>${C.CARDS[id].n}<small class="${kind(id)}">${LONG[kind(id)]}</small></h3><p>${T.CARD[id].do}</p><p class="mean">${T.CARD[id].mean}</p></div>`;

  // ---------- 화면 위 연출 ----------
  const fx = document.getElementById('fx');
  function pop(cls, html, ms) { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; fx.appendChild(d); setTimeout(() => d.remove(), ms); return d; }
  function bubble(who, text) { fx.querySelectorAll('.bub').forEach(n => n.remove()); pop('bub ' + who, text, Math.max(1700, 900 + text.length * 95)); }
  const float = (who, text, cls = '') => pop(`num ${who} ${cls}`, text, 1100);
  const clearFx = () => { fx.innerHTML = ''; clearTimeout(voiceT); };

  // ---------- 카드 도감 ----------
  function book() {
    if (document.querySelector('.sheet')) return;
    const deck = run && B && !B.ruler ? [...new Set(run.deck)] : [], all = Object.keys(C.CARDS), rest = all.filter(k => !deck.includes(k)), act2 = rest.filter(k => all.indexOf(k) > all.indexOf('tax')), act1 = rest.filter(k => !act2.includes(k));
    const list = (t, a) => a.length ? `<h3 class="sec">${t}</h3>${a.map(k => `<div class="row">${info(k)}</div>`).join('')}` : '';
    const d = document.createElement('div'); d.className = 'sheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', '카드 도감');
    d.innerHTML = `<div class="in"><h2>카드 도감</h2><h3 class="sec">용어</h3><dl>${T.TERM.map(t => `<dt>${t[0]}</dt><dd>${t[1]}</dd>`).join('')}</dl>${list('지금 내 카드', deck)}${list('1막, 되찾는 사람의 카드', act1)}${list('2막, 광장 주인의 카드', act2)}</div><button class="btn">닫기</button>`;
    app.appendChild(d); sfx('u_draw'); const x = d.querySelector('.btn'), back = document.activeElement; x.focus({ preventScroll: true }); x.onclick = () => { d.remove(); sfx('click'); if (back && back.focus) back.focus(); };
  }

  // ---------- 이야기 화면 ----------
  function page(html, bg) { B = null; fx.innerHTML = ''; el(`<section class="page" ${bg ? `style="background-image:linear-gradient(rgba(20,19,31,.72),rgba(20,19,31,.9)),url(assets/img/${bg}.jpg)"` : ''}>${html}</section>`); }
  function title() {
    music('bgm_title'); B = null; run = null; clearFx();
    const n = Object.keys(seen).length;
    el(`<section class="page" style="background-image:linear-gradient(rgba(20,19,31,.55),rgba(20,19,31,0) 30%,rgba(20,19,31,0) 52%,rgba(20,19,31,.95) 80%),url(assets/img/title.jpg)">
      <h1>광장의 정의</h1><p><b>내가 쓴 카드가 나를 겨눈다</b></p>
      <div class="push" style="display:grid;gap:10px"><p>카드로 광장을 되찾고, 그 광장의 주인이 되어 보세요. 약 7분, 결말 3개${n ? ` (본 결말 ${n}개)` : ''}</p>
      <button class="btn" data-k="go">시작하기</button><div class="two"><button class="btn sub" data-k="book">카드 도감</button><button class="btn sub" data-k="snd">${soundOn ? '소리 켜짐' : '소리 꺼짐'}</button></div></div></section>`);
    on('.btn', (k, i, n2) => { if (k === 'book') book(); else if (k === 'snd') { setSound(!soundOn); n2.textContent = soundOn ? '소리 켜짐' : '소리 꺼짐'; } else { sfx('coin'); run = C.newRun(); intro(); } });
  }
  function intro() {
    page(`<h2>광장 입장료 15%</h2><p>한 길드가 광장 입구를 막고 입장료를 받기 시작했습니다. 못 내는 사람은 쫓겨납니다.</p><p>당신은 흩어진 사람들을 모아 입구를 되찾으려 합니다.</p>
      <div class="lecture" style="display:grid;gap:8px"><p><b>밀기</b> 상대의 지배력을 깎습니다. 0이 되면 이깁니다.</p><p><b>막기</b> 이번 턴에 받을 공격을 줄입니다.</p><p><b>동료</b> 모을수록 밀기가 세집니다.</p><p><b>약속</b> 지금은 공짜로 힘이 됩니다. 나중에 돌아옵니다.</p></div>
      <button class="btn push">광장으로 가기</button>`, 'plaza');
    speak('n_intro', '', 500);
    on('.btn', () => { sfx('click'); map(); });
  }
  function map() {
    B = null; clearFx(); music('bgm_act1');
    const names = C.FOES.map(f => f.n), top = [31, 49, 67];
    el(`<section id="map"><div class="gate">광장 입구</div>${names.map((n, i) => { const k = 2 - i; return `<div class="stop ${k < run.stage ? 'done' : k === run.stage ? 'now' : ''}" style="top:${top[i]}%">${k + 1}. ${names[k]}${k < run.stage ? ' (통과)' : ''}</div>`; }).join('')}
      <div class="stop here" style="top:79%;min-width:0">우리 연합</div>
      <div class="bar"><p>${['입구까지 세 무리를 지나야 합니다. 먼저 경비대입니다.', '경비대가 물러났습니다. 다음은 입장료를 걷는 징수대입니다.', '입구가 눈앞입니다. 길드장이 직접 나왔습니다.'][run.stage]}</p><button class="btn">${names[run.stage]}${run.stage === 2 ? '과' : '와'} 맞서기</button></div></section>`);
    on('.btn', () => { sfx('march'); start(); });
  }

  // ---------- 싸움 ----------
  const WHO = ['g', 't', 'b'], FACE = ['guard', 'tax', 'boss'], HITS = ['f_guard', 'f_tax', 'f_boss'];
  const foeKey = () => B.ruler ? 'cr' : WHO[run.stage], face = () => B.ruler ? 'crowd' : FACE[run.stage];
  let sel = -1, tip = 0;
  function start() {
    B = C.battle(run); sel = -1; clearFx(); if (B.ruler) music('bgm_act2');
    const k = foeKey(); Object.keys(LINES).filter(n => n.startsWith(k + '_') || n.startsWith('me_')).forEach(n => load(n));
    render(true); if (B.ruler) sfx('flip'); else sfx('u_draw'); speak(k + '_intro', 'foe', 500);
    if (!B.ruler && run.stage === 0 && !tip) { tip = 1; setTimeout(() => { if (B && sel < 0 && !Object.keys(run.used).length) say('카드를 누르면 뜻이 보입니다. 한 번 더 누르거나 위로 끌면 씁니다', 4200); }, 2300); }
  }
  const HELP = {
    ally: '동료: 밀기 카드가 동료 수만큼 세집니다.', promise: '약속: 지키지 않은 약속만큼 2막에서 상대의 공격이 세집니다.', blk: '막기: 이번 턴에만 공격을 막습니다.',
    anger: '불신: 불신만큼 상대의 공격이 세집니다.', deck: '뽑을 카드가 떨어지면 쓴 카드를 섞어 다시 뽑습니다.', weak: '이번 턴 상대의 공격이 약해집니다.', power: '사람들이 모일수록 공격이 세집니다.' };
  function render(first) {
    const b = B, m = C.intent(b), d = C.intentDmg(b), acts = [];
    if (m.dmg) acts.push('공격 ' + d); if (m.blk) acts.push('막기 ' + m.blk); if (m.ally) acts.push('동료 ' + m.ally); if (m.junk) acts.push('밀린 세금 카드 넣기'); if (m.power) acts.push('사람 모으기');
    const tag = (k, s) => `<button data-k="${k}">${s}</button>`;
    const n = b.hand.length, W = Math.min(app.clientWidth, 460) - 16, cw = n > 5 ? Math.min(86, W / 4.6) : Math.min(92, (W - (n - 1) * 5) / Math.max(n, 1)), gap = n > 1 ? Math.min(cw + 5, (W - cw) / (n - 1)) : 0, x0 = (W - cw - gap * (n - 1)) / 2;
    el(`<section class="fight"><div class="head"><span>${b.ruler ? '2막 광장을 지켜라' : '1막 광장을 되찾아라 ' + (run.stage + 1) + '/3'}</span><span class="hb"><button data-k="book">카드 도감</button><button data-k="snd">${soundOn ? '소리 켜짐' : '소리 꺼짐'}</button></span></div>
      <div class="who foe"><i class="face" style="background-image:url(assets/card/p_${face()}.jpg)"></i><span>${b.foe.n}</span><span>${b.ruler ? '분노' : '지배력'} ${b.foeHp}</span><div class="hp"><i style="width:${b.foeHp / b.foeMax * 100}%"></i></div>
      <div class="next">다음 행동: ${b.ruler ? '내가 쓰던 ' : ''}「${m.n}」<br><b>${acts.join(', ')}</b></div>${b.foeBlk || b.weak || b.power ? `<div class="tags">${b.foeBlk ? tag('blk', '막기 ' + b.foeBlk) : ''}${b.weak ? tag('weak', '약해짐 ' + b.weak) : ''}${b.power ? tag('power', '모인 힘 ' + b.power) : ''}</div>` : ''}</div>
      <canvas id="stage" aria-hidden="true"></canvas>
      <div class="who me"><i class="face" style="background-image:url(assets/card/p_me.jpg)"></i><span>${b.ruler ? '내 자리' : '우리의 결속'}</span><span>${run.hp}/${run.max}</span><div class="hp"><i style="width:${run.hp / run.max * 100}%"></i></div>
      ${b.ruler ? `<span>사람들의 신뢰</span><span>${Math.min(b.trust, C.TRUST_GOAL)}/${C.TRUST_GOAL}</span><div class="hp trust"><i style="width:${Math.min(100, b.trust / C.TRUST_GOAL * 100)}%"></i></div>` : ''}
      <div class="tags">${tag('blk', '막기 ' + b.blk)}${b.ruler ? tag('anger', '불신 ' + b.anger) : tag('ally', '동료 ' + b.ally)}${tag('promise', '약속 ' + run.promise)}${tag('deck', '남은 카드 ' + b.pile.length)}</div></div>
      <div class="hand ${first ? 'deal' : ''}"><div id="detail" hidden></div>${b.hand.map((id, i) => cardHtml(id, b, !C.canPlay(b, i), `width:${cw}px;left:${8 + x0 + gap * i}px;z-index:${i + 1};--d:${i * 60}ms`)).join('')}</div>
      <div class="foot"><strong class="gems" aria-label="행동력 ${b.energy}">${Array.from({ length: Math.max(b.energy, b.perTurn) }, (_, i) => `<i class="${i < b.energy ? 'on' : ''}"></i>`).join('')}<span>행동력 ${b.energy}</span></strong><button class="btn ${b.hand.some((_, i) => C.canPlay(b, i)) ? '' : 'glow'}" id="end">턴 넘기기</button></div></section>`);
    app.querySelectorAll('.hand .card').forEach(hold); on('.tags button', k => say(HELP[k], 2600)); app.querySelector('#end').onclick = endTurn;
    app.querySelector('#stage').onclick = () => pick(-1);
    on('.head button', (k, i, n) => { if (k === 'book') return book(); setSound(!soundOn); n.textContent = soundOn ? '소리 켜짐' : '소리 꺼짐'; });
    if (first && b.ruler) app.querySelector('.fight').classList.add('flip');
    paint();
  }
  // 누르면 뜻을 보여 주고, 다시 누르거나 위로 끌어 올리면 쓴다
  function hold(n, i) {
    let y0 = 0, x0 = 0, moved = false, id = null;
    n.onpointerdown = e => { if (busy) return; y0 = e.clientY; x0 = e.clientX; moved = false; id = e.pointerId; };
    n.onpointermove = e => { if (id !== e.pointerId) return; const dy = e.clientY - y0, dx = e.clientX - x0; if (!moved && dy < -14) { moved = true; try { n.setPointerCapture(id); } catch (x) {} n.classList.add('drag'); } if (moved) { n.style.transform = `translate(${dx}px,${dy}px) scale(1.12)`; n.classList.toggle('ready', dy < -80); } };
    const end = (e, ok) => { if (id !== e.pointerId) return; id = null; if (!moved) return; const go = ok && e.clientY - y0 < -80; n.style.transform = ''; n.classList.remove('drag', 'ready'); if (go) use(i); };
    n.onpointerup = e => end(e, true); n.onpointercancel = e => end(e, false);
    n.onclick = () => { if (moved) { moved = false; return; } sel === i ? use(i) : pick(i); };
  }
  function pick(i) {
    if (busy || !B) return; const d = app.querySelector('#detail'), cards = app.querySelectorAll('.hand .card'); sel = i;
    cards.forEach((n, k) => n.classList.toggle('sel', k === i));
    if (i < 0) { d.hidden = true; return; }
    sayBox.classList.remove('on'); fx.querySelectorAll('.bub').forEach(n => n.remove()); sfx('u_pick', .6); const id = B.hand[i], ok = C.canPlay(B, i), now = C.CARDS[id].dmg ? `지금 쓰면 ${C.cardDmg(B, id)}` : '';
    d.className = kind(id); d.innerHTML = info(id) + `<button class="btn" ${ok ? '' : 'disabled'}>${ok ? '쓰기' : '행동력이 모자랍니다'}${ok && now ? ` (${now})` : ''}</button>`; d.hidden = false; d.querySelector('.btn').onclick = () => use(i);
  }
  function use(i) {
    if (busy || !B || B.over) return;
    if (!C.canPlay(B, i)) { if (B.hand[i]) { sfx('u_no'); say('행동력이 모자랍니다', 900); } return; }
    const t0 = B.trust, a0 = B.anger, h0 = run.hp, l0 = B.ally, k0 = B.blk, p0 = run.promise, r = C.play(B, i), id = r.id, c = C.CARDS[id]; sel = -1; sayBox.classList.remove('on');
    sfx('c_' + id, .8); const alt = LINES['me_' + id + '2'] && Math.random() < .5 ? '2' : '';
    speak('me_' + id + alt, 'me', 120);
    fx.querySelectorAll('.ghost').forEach(n => n.remove()); pop('ghost', cardHtml(id, null, false), 800);
    render(); if (c.draw) sfx('u_draw', .5, 350);
    if (r.dmg) { app.querySelector('.foe').classList.add('shake'); float('foe', '-' + r.dmg, r.dmg >= 15 ? 'big' : ''); } else if (c.dmg) { sfx('blocked', .7, 200); float('foe', '막힘', 'soft'); }
    const g = []; if (B.blk > k0) g.push('막기 +' + (B.blk - k0)); if (B.ally > l0) g.push('동료 +' + (B.ally - l0)); if (B.trust > t0) g.push('신뢰 +' + (B.trust - t0)); if (run.hp > h0) g.push('결속 +' + (run.hp - h0)); if (run.promise > p0) g.push('약속 +1'); if (B.anger > a0) g.push('불신 +' + (B.anger - a0));
    if (g.length) float('me', g.join('<br>'), B.anger > a0 || run.promise > p0 ? 'warn' : 'good');
    if (B.trust > t0) sfx('trust_up', .5, 450); if (B.anger > a0) sfx('anger_up', .6, 450);
    if (B.over) return finish();
    if (r.dmg >= 15 || (r.dmg && Math.random() < .2)) { const k = foeKey(); setTimeout(() => { if (B && !B.over && !busy && !talk) { voice(k + '_hit'); bubble('foe', LINES[k + '_hit']); } }, 1500); }
  }
  // 상대 차례: 카드를 내려놓고, 말하고, 부딪친다
  function endTurn() {
    if (busy || !B || B.over) return; busy = true; sayBox.classList.remove('on'); pick2(); const m = C.intent(B), k = foeKey(), idx = B.step % B.foe.moves.length, art = m.from ? m.from : 'p_' + face();
    clearTimeout(voiceT); sfx('u_end'); app.querySelector('.fight').classList.add('wait');
    const txt = []; if (m.dmg) txt.push('공격 ' + C.intentDmg(B)); if (m.blk) txt.push('막기 ' + m.blk); if (m.ally) txt.push('동료 ' + m.ally); if (m.junk) txt.push('밀린 세금'); if (m.power) txt.push('모인 힘 +' + m.power);
    pop('foecard', `<div class="card x"><i class="art" style="background-image:url(assets/card/${art}.jpg)"></i><b>${m.n}</b><span>${txt.join('<br>')}</span></div>${m.from ? '<p>당신이 쓰던 카드</p>' : ''}`, 1500);
    sfx('f_slam', .8, 260); if (m.from) sfx('c_' + m.from, .5, 380); speak(m.from ? 'cr_' + m.from : k + '_' + idx, 'foe', 380);
    clearTimeout(timer); timer = setTimeout(() => {
      const a0 = B.ally, r = C.endTurn(B); busy = false;
      if (m.dmg) sfx(B.ruler ? 'f_crowd' : HITS[run.stage], .8); else sfx(m.power ? 'f_power' : 'f_wall', .8);
      if (r.dmg) sfx('hurt', .8, 120); else if (r.blocked) sfx('blocked', .8, 120);
      render(true); if (r.dmg) { app.querySelector('.me').classList.add('shake'); app.querySelector('#stage').classList.add('shake'); float('me', '-' + r.dmg, r.dmg >= 12 ? 'big' : ''); } else if (m.dmg) float('me', '모두 막음', 'good');
      if (B.ally < a0) setTimeout(() => float('me', '동료 ' + (B.ally - a0), 'warn'), 350);
      if (m.junk) setTimeout(() => float('me', '밀린 세금 카드가 섞였습니다', 'warn'), 600);
      if (B.over) return finish(); sfx('u_turn', .45, 650); sfx('u_draw', .5, 750);
    }, 1250);
  }
  const pick2 = () => { const d = app.querySelector('#detail'); if (d) d.hidden = true; sel = -1; app.querySelectorAll('.hand .sel').forEach(n => n.classList.remove('sel')); };
  function finish() {
    busy = true; const o = B.over, k = foeKey(), win = o === 'win' || o === 'crush'; clearTimeout(timer);
    if (win) sfx('foe_down', .9, 300); else if (o === 'trust') sfx('cheer', .8, 300);
    speak(k + (win ? '_down' : o === 'trust' ? '_trust' : '_win'), 'foe', 1000);
    timer = setTimeout(() => { busy = false; sayBox.classList.remove('on'); if (B && B.ruler) ending(o); else if (o === 'win') won(); else lost(); }, 3400);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const x = document.querySelector('.sheet .btn'); if (x) x.click(); else if (B) pick(-1); return; } if (!B || document.querySelector('.sheet') || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (/^[1-8]$/.test(e.key)) use(+e.key - 1); else if (e.key.toLowerCase() === 'e') endTurn(); });

  function won() {
    const three = C.rewards(run), last = run.stage === 2;
    if (last) { run.stage = 3; sfx('cheer'); return rule(); }
    page(`<h2>${C.FOES[run.stage].n}가 물러났습니다</h2><p>카드를 눌러 뜻을 읽고, 다음 싸움에 가져갈 한 장을 고르세요.</p><div class="cards3">${three.map((id, i) => cardHtml(id, null, false, `--d:${i * 160}ms`)).join('')}</div><div id="detail" class="still">약속이 붙은 카드는 지금 강한 대신 2막에서 갚아야 합니다.</div><button class="btn push" id="take" disabled>카드를 고르세요</button>`, 'plaza');
    sfx('reward', .8); const take = app.querySelector('#take'), d = app.querySelector('#detail'); let got = null;
    on('.card', (id, i, n) => { got = id; sfx('u_pick'); app.querySelectorAll('.cards3 .card').forEach(x => x.classList.toggle('sel', x === n)); d.className = 'still ' + kind(id); d.innerHTML = info(id); take.disabled = false; take.textContent = `「${C.CARDS[id].n}」 가져가기`; });
    take.onclick = () => { if (!got) return; sfx('c_' + got, .8); speak('me_' + got, '', 150); run.deck.push(got); run.stage++; run.stage === 1 ? camp() : bargain(); };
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
    music(''); sfx('flip', .9); speak('n_turn', '', 1200);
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
    music('bgm_end'); sfx(o === 'trust' ? 'cheer' : 'gavel'); speak('n_' + o, '', 900);
    const top = Object.keys(run.used).sort((a, b) => run.used[b] - run.used[a]).slice(0, 3);
    page(`<p class="dim">결말 ${Object.keys(seen).length}/3</p><h2>${ENDS[o][0]}</h2><p>${ENDS[o][1]}</p><p class="dim">광장의 규칙: ${C.RULES[run.rule].n}<br>지킨 약속 ${run.kept}개, 남은 약속 ${run.promise}개</p>
      <h3 class="sec">당신이 가장 많이 쓴 카드</h3>${top.map(k => `<div class="row">${info(k)}</div>`).join('')}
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
  if (location.hash.startsWith('#debug')) window.__game = { get busy() { return busy; }, BUF, get B() { return B; }, get run() { return run; }, set run(v) { run = v; }, C, start, rule, ending, course, render };
  title();
})();

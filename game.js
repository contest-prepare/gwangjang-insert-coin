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
  const principles = { open: '모두 무료', ally: '연합원만 무료', fee: '모두 10%씩' };
  const courseLink = (label, cls = 'course-link') =>
    `<a class="${cls}" href="${COURSE_URL}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
  const lesson = (unit, body) =>
    `<aside class="lecture"><strong>게임 인문학 · ${unit}</strong><p>${body}</p></aside>`;
  function title() {
    music('bgm_title'); B = null; run = null; clearFx();
    const n = Object.keys(seen).length;
    el(`<section class="page cover">
      ${courseLink('중앙대 K-MOOC  ·  게임 인문학')}
      <h1>광장의 정의</h1>
      <p>입장료를 없애려 싸운 내가<br>광장의 주인이 된다면?</p>
      <div class="push menu">
        <p>9주차의 바츠 해방 전쟁과 13주차의 시점 전환을 두 번의 선택으로 만나 보세요.</p>
        <button class="btn" data-k="go">카드 게임 시작하기 · 약 7분</button>
        <button class="btn sub" data-k="quick">두 선택만 체험하기 · 30초</button>
        <div class="two"><button data-k="book">카드 도감</button><button data-k="snd">${soundOn ? '소리 켜짐' : '소리 꺼짐'}</button></div>
        ${n ? `<small>카드 게임 결말 ${n} / 3</small>` : ''}
        <small class="credit">등장 상황과 인물은 강의를 바탕으로 한 창작입니다. 그림과 소리, 코드 제작에 생성형 AI를 활용했습니다.</small>
      </div></section>`);
    on('button', (k, i, button) => {
      if (k === 'book') return book();
      if (k === 'snd') { setSound(!soundOn); button.textContent = soundOn ? '소리 켜짐' : '소리 꺼짐'; return; }
      sfx('coin'); run = C.newRun(); run.quick = k === 'quick'; intro();
    });
  }
  function intro() {
    page(`<span class="week">첫 선택 · 문밖의 나</span><h2>“벌이의 15%를 내야 들여보내 주지.”</h2>
      <p>빈손인 당신은 광장에서 쫓겨났습니다. 함께 문을 열자는 사람들이 모입니다.</p>
      ${lesson('9주차 2강', '〈리니지2〉 바츠 서버에서는 한 세력이 사냥터를 독점하자 다른 서버의 이용자들까지 달려왔습니다. 입장료 15%와 광장 설정은 이 사례를 옮긴 창작 비유입니다.')}
      <h3>광장을 되찾으면 어떤 규칙이 공정할까요?</h3>
      ${Object.entries(principles).map(([k, name]) => `<button class="pick" data-k="${k}"><b>${name}</b></button>`).join('')}
      <p class="dim note">첫 생각을 기억해 둡니다. 나중에 바꿔도 됩니다.</p>`, 'plaza');
    speak('n_intro', '', 400);
    on('.pick', k => { run.first = k; clearFx(); sfx('click'); run.quick ? rule() : howTo(); });
  }
  function howTo() {
    page(`<span class="week">1막 · 광장을 되찾아라</span><h2>“${principles[run.first]}”</h2>
      <p>당신이 바라는 광장입니다. 이 뜻에 함께할 동료를 모으세요.</p>
      <div class="lecture"><p><b>밀기</b>로 상대의 지배력을 0으로 만드세요. <b>동료</b>가 많으면 더 세게 밉니다.</p><p><b>막기</b>로 이번 턴의 공격을 줄이세요.</p><p><b>약속</b>으로 동료를 모으면 이긴 뒤에 몫을 나눠 줘야 합니다.</p></div>
      <p>카드를 한 번 누르면 뜻이 보이고 두 번 누르면 씁니다. 행동력이 떨어지면 턴을 넘기세요.</p>
      <button class="btn push">광장으로 가기</button>`, 'plaza');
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
      <div class="next">다음 행동: ${run.used[m.from] ? '내가 쓰던 ' : ''}「${m.n}」<br><b>${acts.join(', ')}</b></div>${b.foeBlk || b.weak || b.power ? `<div class="tags">${b.foeBlk ? tag('blk', '막기 ' + b.foeBlk) : ''}${b.weak ? tag('weak', '약해짐 ' + b.weak) : ''}${b.power ? tag('power', '모인 힘 ' + b.power) : ''}</div>` : ''}</div>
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
    pop('foecard', `<div class="card x"><i class="art" style="background-image:url(assets/card/${art}.jpg)"></i><b>${m.n}</b><span>${txt.join('<br>')}</span></div>${run.used[m.from] ? '<p>당신이 쓰던 카드</p>' : ''}`, 1500);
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
    choose('광장 지분을 달라는 사람들', '힘센 무리가 합류하겠다고 합니다. 조건은 이긴 뒤 광장을 먼저 쓰는 것입니다.', [
      ['약속한다', '결속 15 회복, 길드장과의 싸움을 동료 3명 더 데리고 시작합니다. 약속이 2 늘어납니다.', () => { run.hp = Math.min(run.max, run.hp + 15); run.startAlly += 3; run.promise += 2; map(); }],
      ['모두의 것이라고 설득한다', '무리는 떠납니다. 남은 사람들의 마음이 모여 결속을 30 회복합니다.', () => { run.hp = Math.min(run.max, run.hp + 30); map(); }]]);
  }
  function rule() {
    const costs = {
      open: '누구나 들어옵니다. 앞장서 싸운 동료들이 몫을 요구합니다.',
      ally: '동료들은 기뻐합니다. 싸우지 못한 사람들은 여전히 문밖에 남습니다.',
      fee: '문을 고칠 돈이 생깁니다. 빈손인 사람은 또 돌아갑니다.'
    };
    page(`<span class="week">두 번째 선택 · 문 안의 나</span><h2>광장을 되찾았습니다</h2>
      <p>함께 싸운 동료가 속삭입니다. “우리가 다쳤잖아. 적어도 우린 돈을 안 내도 되겠지?”</p>
      ${lesson('9주차 2강 · 승리 이후', '바츠 해방군은 승리 뒤 전리품을 두고 갈라졌습니다. 일부는 자신들이 되찾은 사냥터를 다시 통제했습니다. 아래 세 가지 규칙은 그 질문을 체험하도록 만든 창작 선택지입니다.')}
      <h3>이제 당신이 입장료를 정합니다.</h3>
      ${!run.quick && run.promise ? `<p>아직 지키지 못한 약속이 ${run.promise}개입니다.</p>` : ''}
      ${Object.keys(principles).map(k => `<button class="pick" data-k="${k}"><b>${principles[k]}</b>${run.quick ? costs[k] : C.RULES[k].d}</button>`).join('')}`, 'plaza');
    on('.pick', k => { run.rule = k; turnover(); });
  }
  function reflection() {
    const same = run.first === run.rule;
    return `<div class="record"><div><small>문밖에서 원한 규칙</small><b>${principles[run.first]}</b></div><span aria-hidden="true">→</span><div><small>문 안에서 정한 규칙</small><b>${principles[run.rule]}</b></div></div>
      <p>${same ? '처음 생각을 지켰습니다. 그 규칙으로 손해 본 사람도 공정하다고 느낄까요?' : '자리가 바뀌자 답도 바뀌었습니다. 처음의 당신에게 지금의 결정을 어떻게 설명할까요?'}</p>`;
  }
  function turnover() {
    const voice = { open: '“다 같이 쓸 거라면, 다친 우리 몫은 누가 챙겨 줘요?”', ally: '“그날 아파서 못 싸운 저는 왜 돈을 내야 하죠?”', fee: '“15%든 10%든, 빈손인 저는 못 들어가잖아요.”' }[run.rule];
    music(''); sfx('flip', .9);
    const opponent = run.rule === 'open' ? '옛 동료' : '문밖의 사람';
    const mirror = run.quick ? '' : C.mirror(run).moves.find(m => run.used[m.from]);
    page(`<span class="week">시점 전환 · ${opponent}의 눈으로</span>
      <h2>${voice}</h2>${reflection()}
      ${lesson('13주차 3강', '〈배틀필드 V〉에서는 병사가 쓰러지면 다른 진영의 눈으로 전장을 보게 됩니다. 조금 전 당신이 서 있던 자리에서 보면 지금 누가 길을 막고 있나요?')}
      ${run.quick ? `${lesson('강좌에서 바로 찾기', '9주차 2강 · 26분 59초부터(바츠 해방 전쟁 이후의 분열) / 13주차 3강 · 11분 59초부터(〈배틀필드 V〉의 시점 전환)')}${courseLink('K-MOOC에서 게임 인문학 보기', 'btn push')}<button class="btn sub" data-k="play">첫 선택으로 카드 게임 시작</button><button class="back" data-k="home">처음으로</button>` :
        `${mirror ? `<p>상대도 당신이 ${run.used[mirror.from]}번 쓴 <b>「${mirror.n}」</b> 카드를 꺼냅니다.</p>` : ''}
        <p>신뢰 ${C.TRUST_GOAL}을 쌓아 화해하거나 분노를 0으로 눌러 자리를 지키세요. 남은 약속은 상대의 공격을 키웁니다.</p>
        <button class="btn push" data-k="fight">2막 · 광장의 주인으로 맞서기</button>${courseLink('게임 인문학 강좌 소개')}`}`, 'plaza');
    if (!run.quick) speak('n_turn', '', 650);
    on('button', k => {
      if (k === 'home') return title();
      if (k === 'play') { run.quick = false; run.rule = null; return howTo(); }
      sfx('march'); start();
    });
  }
  const ENDS = {
    trust: ['열린 광장', '사람들이 손을 내렸습니다. 당신은 이긴 사람의 몫보다 규칙을 먼저 고쳤습니다. 광장에는 문지기가 필요 없어졌습니다.'],
    crush: ['새 독점자', '광장은 조용해졌습니다. 입구에는 당신의 간판이 걸려 있습니다. 멀리서 누군가 흩어진 사람들을 모으기 시작합니다. 처음의 당신처럼.'],
    lose: ['다시 뒤집힌 광장', '사람들이 입구를 열었습니다. 환호 속에서 누군가 새 규칙을 적기 시작합니다. 그 손에는 당신이 쓰던 카드가 들려 있습니다.'] };
  function ending(o, revisit = false) {
    seen[o] = 1; try { localStorage.setItem('gwangjang-ends', JSON.stringify(seen)); } catch (e) {}
    music('bgm_end'); if (!revisit) { sfx(o === 'trust' ? 'cheer' : 'gavel'); speak('n_' + o, '', 900); }
    const top = Object.keys(run.used).sort((a, b) => run.used[b] - run.used[a]).slice(0, 3);
    const question = {
      trust: '광장을 열어 둔 건 좋은 마음이었을까요, 상대를 믿을 수 있게 만든 규칙이었을까요?',
      crush: '사람들이 조용해졌습니다. 바츠의 해방군은 왜 이긴 뒤에 지지를 잃었을까요?',
      lose: '당신을 몰아낸 사람의 눈으로 보면 이 결말은 패배일까요, 해방일까요?'
    }[o];
    page(`<p class="dim">결말 ${Object.keys(seen).length}/3 · 지킨 약속 ${run.kept}개 · 남은 약속 ${run.promise}개</p>
      <h2>${ENDS[o][0]}</h2><p>${ENDS[o][1]}</p>${reflection()}
      ${lesson(o === 'lose' ? '13주차 3강 · 미국이 아닌 다양한 시각을 제공' : '9주차 2강 · 게임 속에서 인간의 선악에 대해 주목했던 두 사건', question)}
      ${courseLink('K-MOOC에서 게임 인문학 보기', 'btn')}
      <button class="btn sub" data-k="more">내 선택과 연결된 강의 찾기</button>
      <button class="back" data-k="again">다른 결말 보기</button>
      <details><summary>내가 자주 쓴 카드</summary>${top.map(k => `<div class="row">${info(k)}</div>`).join('')}</details>`, 'ending');
    on('button', k => { sfx('click'); k === 'more' ? course(o) : title(); });
  }
  function course(o) {
    const units = [
      lesson('9주차 2강 · 26분 59초부터', '당신은 ‘' + principles[run.rule] + '’를 택했습니다. 바츠 해방군이 승리한 뒤 일부 혈맹이 사냥터를 다시 통제한 장면과 비교해 보세요.'),
      lesson('13주차 3강 · 11분 59초부터', '문밖에 섰던 내가 문을 지켰듯이, 〈배틀필드 V〉에서 시점이 바뀌는 순간을 찾아보세요. 적을 정한 건 나일까요, 게임일까요?')
    ];
    if (o === 'lose') units.reverse();
    page(`<span class="week">중앙대학교 K-MOOC</span><h2>게임 인문학</h2>
      <p>게임 속 규칙과 시선에 어떤 사회가 비치는지 읽는 15주 강좌입니다. 이번 판과 이어지는 두 장면을 골랐습니다.</p>
      ${units.join('')}${courseLink('강좌 소개와 수강 일정 보기', 'btn push')}
      <button class="btn sub">내 결말로 돌아가기</button>
      <p class="small">수강생이 강의를 바탕으로 창작한 게임입니다. 등장 상황과 인물은 창작입니다. 그림과 소리, 코드 제작에 생성형 AI를 활용했습니다.</p>`, 'ending');
    on('button', () => ending(o, true));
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

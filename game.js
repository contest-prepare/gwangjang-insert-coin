/* 광장의 정의 - INSERT COIN
 * 중앙대학교 K-MOOC 「게임 인문학」 9주차(인간은 선한가 악한가)와 13주차(FPS게임과 세계시민)를 플레이로 옮긴 미니게임.
 * 등장 상황과 인물은 모두 창작이다. 그림(Gemini)과 소리(ElevenLabs)는 assets/ 에 있으면 쓰고, 없으면 코드로 그린다.
 */
(() => {
  'use strict';
  const W = 360, H = 640;
  const COURSE_URL = 'https://www.kmooc.kr/view/course/detail/20000';
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';

  // ---------- 화면 크기 ----------
  let scale = 1;
  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    scale = Math.min(vw / W, vh / H);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.style.width = Math.floor(W * scale) + 'px';
    cv.style.height = Math.floor(H * scale) + 'px';
    cv.width = Math.floor(W * scale * dpr);
    cv.height = Math.floor(H * scale * dpr);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- 에셋 ----------
  const IMG = {};
  // 배경은 jpg, 투명 배경이 필요한 인물은 png (Gemini 생성)
  [['title', 'jpg'], ['plaza', 'jpg'], ['range', 'jpg'], ['ending', 'jpg'], ['blue', 'png'], ['red', 'png'], ['flag', 'png']].forEach(([n, ext]) => {
    const im = new Image();
    im.onload = () => { IMG[n] = im; };
    im.src = 'assets/img/' + n + '.' + ext;
  });
  const SFX_NAMES = ['coin', 'join', 'push', 'cheer', 'shot', 'hit', 'switch', 'gavel', 'march', 'click'];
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
    shot: () => beep(220, .12, 'square', .08, -180),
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

  // ---------- 입력 ----------
  const input = { keys: {}, down: false, x: W / 2, y: H / 2, tapped: null };
  function toLocal(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  // 브라우저는 첫 터치 전에는 소리를 막는다. 사파리는 손을 뗄 때 풀리므로 pointerup과 click도 듣는다
  ['pointerdown', 'pointerup', 'click', 'keydown'].forEach(ev => window.addEventListener(ev, () => audio()));
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); audio();
    const p = toLocal(e); input.down = true; input.x = p.x; input.y = p.y; input.tapped = p;
  });
  cv.addEventListener('pointermove', e => { const p = toLocal(e); input.x = p.x; input.y = p.y; });
  window.addEventListener('pointerup', () => { input.down = false; });
  window.addEventListener('pointercancel', () => { input.down = false; });
  window.addEventListener('keydown', e => {
    input.keys[e.key.toLowerCase()] = true; audio();
    if (e.key === ' ' || e.key === 'Enter') input.tapped = { x: -1, y: -1, key: true };
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
  });
  window.addEventListener('keyup', e => { input.keys[e.key.toLowerCase()] = false; });

  // ---------- 그리기 도구 ----------
  function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function text(s, x, y, size = 16, color = '#fff', align = 'center', weight = 700) {
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
  function wrap(s, maxW, size, weight = 600) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const out = [];
    s.split('\n').forEach(par => {
      let line = '';
      for (const word of par.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (ctx.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t;
      }
      out.push(line);
    });
    return out;
  }
  function para(s, x, y, maxW, size = 15, color = '#e8e8f0', lh = 1.5, align = 'center', weight = 600) {
    const lines = wrap(s, maxW, size, weight);
    lines.forEach((l, i) => text(l, x, y + i * size * lh, size, color, align, weight));
    return lines.length * size * lh;
  }
  function panel(x, y, w, h, fill = 'rgba(10,10,24,.88)', stroke = '#4a4a7a') {
    rect(x, y, w, h, fill); ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
  function bubble(s, x, y, color = '#fff', bg = '#1a1a2e') {
    ctx.font = `700 11px ${FONT}`;
    const w = Math.min(200, ctx.measureText(s).width + 12), h = 20;
    let bx = Math.max(4, Math.min(W - w - 4, x - w / 2));
    rect(bx, y - h, w, h, bg); ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.strokeRect(bx + .5, y - h + .5, w - 1, h - 1);
    rect(x - 3, y, 6, 3, bg);
    text(s, bx + w / 2, y - h / 2 + 1, 11, color);
  }
  // 버튼
  let buttons = [];
  function button(id, label, x, y, w, h, color = '#ffd23f', textColor = '#111') {
    const hot = input.x > x && input.x < x + w && input.y > y && input.y < y + h;
    rect(x, y + 4, w, h, 'rgba(0,0,0,.5)');
    rect(x, y + (hot ? 2 : 0), w, h, color);
    text(label, x + w / 2, y + h / 2 + (hot ? 2 : 0), 15, textColor, 'center', 800);
    buttons.push({ id, x, y, w, h });
  }
  function clicked() {
    const t = input.tapped; if (!t) return null;
    input.tapped = null;
    if (t.key) return '__key';
    for (const b of buttons) if (t.x > b.x && t.x < b.x + b.w && t.y > b.y && t.y < b.y + b.h) return b.id;
    return '__any';
  }

  // 사람 픽셀 그림 (그림 에셋이 없을 때)
  function person(x, y, body, opts = {}) {
    const s = opts.s || 1, img = opts.img && IMG[opts.img];
    if (img) { const w = 24 * s, h = 28 * s; ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - h + 4 * s), w, h); return; }
    const bob = opts.bob ? Math.round(Math.sin(opts.bob) * 1) : 0;
    rect(x - 6 * s, y + 2 * s, 12 * s, 3 * s, 'rgba(0,0,0,.25)');
    rect(x - 4 * s, y - 14 * s + bob, 8 * s, 7 * s, opts.skin || '#f1c27d');
    rect(x - 5 * s, y - 16 * s + bob, 10 * s, 3 * s, opts.hair || '#3b2a1a');
    rect(x - 5 * s, y - 7 * s + bob, 10 * s, 8 * s, body);
    rect(x - 4 * s, y + 1 * s, 3 * s, 3 * s, '#222'); rect(x + 1 * s, y + 1 * s, 3 * s, 3 * s, '#222');
    if (opts.eyes) { rect(x - 3 * s, y - 11 * s + bob, 2 * s, 1 * s, opts.eyes); rect(x + 1 * s, y - 11 * s + bob, 2 * s, 1 * s, opts.eyes); }
    else { rect(x - 3 * s, y - 11 * s + bob, 1 * s, 2 * s, '#222'); rect(x + 2 * s, y - 11 * s + bob, 1 * s, 2 * s, '#222'); }
  }

  // ---------- 상태 ----------
  let scene = 'title', t = 0, sceneT = 0, last = performance.now();
  const memory = { rule: null, rangeChoice: null, shots: 0 };
  let fade = 0;
  // 강좌 버튼은 캔버스 위에 겹친 진짜 링크다. 팝업 차단에 걸리지 않는다
  const course = document.getElementById('course');
  course.href = COURSE_URL;
  course.addEventListener('click', () => sfx('click'));
  function go(s) { course.hidden = s !== 'ending'; scene = s; sceneT = 0; fade = 1; input.tapped = null; SCENES[s].enter && SCENES[s].enter(); }

  // ---------- 장면: 타이틀 ----------
  const title = {
    enter() { music('bgm_title'); },
    draw() {
      if (IMG.title) ctx.drawImage(IMG.title, 0, 0, W, H);
      else {
        rect(0, 0, W, H, '#0b0b14');
        for (let i = 0; i < 40; i++) rect((i * 97) % W, (i * 53 + t * 8) % H, 2, 2, '#22224a');
        // 오락실 기계
        rect(70, 120, 220, 330, '#2b1d4e'); rect(80, 130, 200, 160, '#05050c');
        rect(86, 136, 188, 148, '#0f1a2e');
        rect(110, 300, 140, 50, '#3b2a6e'); rect(130, 315, 14, 14, '#ff4d6d'); rect(160, 318, 10, 10, '#4dd2ff');
        rect(160, 380, 40, 40, '#1a1030'); rect(176, 388, 8, 24, '#ffd23f');
      }
      panel(40, 40, 280, 64, 'rgba(10,10,24,.75)');
      text('광장의 정의', W / 2, 64, 28, '#ffd23f', 'center', 900);
      text('게임 인문학 플레이 2분', W / 2, 90, 13, '#b8b8d8');
      text('게임 속에는 사람이 있다', W / 2, 236, 14, '#e8e8f0');
      if (Math.floor(t * 2) % 2 === 0) text('INSERT COIN', W / 2, 270, 20, '#ff4d6d', 'center', 900);
      button('start', '동전 넣기', 90, 480, 180, 48);
      button('sound', soundOn ? '소리 켜짐' : '소리 꺼짐', 120, 545, 120, 34, '#3a3a5e', '#fff');
      text('PC: 방향키와 마우스  모바일: 터치', W / 2, 605, 11, '#8888aa', 'center', 500);
    },
    update() {
      const c = clicked();
      if (c === 'sound') { setSound(!soundOn); sfx('click'); }
      else if (c === 'start' || c === '__key') { sfx('coin'); go('act1intro'); }
    }
  };

  // ---------- 장면: 막 소개 ----------
  function intro(kicker, name, week, lines, next) {
    return {
      draw() {
        rect(0, 0, W, H, '#0b0b14');
        text(kicker, W / 2, 170, 14, '#ff4d6d', 'center', 800);
        text(name, W / 2, 210, 26, '#ffd23f', 'center', 900);
        text(week, W / 2, 246, 12, '#8888aa', 'center', 600);
        para(lines, W / 2, 300, 290, 15, '#e8e8f0', 1.6);
        if (sceneT > 0.8) text('화면을 누르면 시작', W / 2, 560, 13, Math.floor(t * 2) % 2 ? '#fff' : '#666');
      },
      update() { const c = clicked(); if (c && sceneT > 0.8) { sfx('click'); go(next); } }
    };
  }

  // ---------- 장면: 1막 광장 ----------
  const GATE = { x: W / 2, y: 104 };
  const NEED = 8;
  const CIT_LINES = [
    '입장료가 또 올랐어', '물약값이 너무 비싸', '광장 사냥터는 저 길드 차지야', '혼자서는 못 이겨',
    '나도 끼워 줘', '세금 15%라니', '저레벨만 힘들어', '한번 해볼 만하지 않아?', '광장은 모두의 것',
    '같이 가자', '오늘은 다르다'];
  const HELP_LINES = ['다른 광장에서 왔어요!', '장비는 없지만 같이 싸워요', '소문 듣고 달려왔어요'];
  let A1;
  function act1Reset() {
    const cits = [];
    const spots = [[50, 300], [310, 290], [80, 420], [280, 430], [180, 360], [40, 540], [320, 560], [150, 480], [230, 520], [110, 250], [260, 240]];
    spots.forEach((p, i) => cits.push({ x: p[0], y: p[1], hx: p[0], hy: p[1], joined: false, line: CIT_LINES[i], say: 0, ph: i, color: ['#7a8597', '#8c7a6b', '#6b7f8c', '#8b8b6b'][i % 4], hair: ['#2a1d12', '#555', '#6b3e1f', '#1a1a1a'][i % 4] }));
    A1 = {
      px: W / 2, py: 540, trail: [], cits, helpers: false, msg: '흩어진 사람들에게 다가가 말을 걸어 보세요',
      msgT: 4, blocked: 0, won: false, wonT: 0, flee: 0,
      guild: [-48, -16, 16, 48].map(dx => ({ x: GATE.x + dx, y: GATE.y + 40 })),
    };
  }
  function allies() { return A1.cits.filter(c => c.joined).length; }
  const act1 = {
    enter() { act1Reset(); music('bgm_act1'); },
    update(dt) {
      clicked();
      const a = A1;
      if (a.won) {
        a.wonT += dt; a.flee += dt;
        a.guild.forEach((g, i) => { g.y -= (60 + i * 10) * dt; });
        if (a.wonT > 2.6) go('rule');
        return;
      }
      // 이동
      let dx = 0, dy = 0;
      const k = input.keys;
      if (k.arrowleft || k.a) dx -= 1; if (k.arrowright || k.d) dx += 1;
      if (k.arrowup || k.w) dy -= 1; if (k.arrowdown || k.s) dy += 1;
      if (!dx && !dy && input.down) {
        const vx = input.x - a.px, vy = input.y - a.py, d = Math.hypot(vx, vy);
        if (d > 6) { dx = vx / d; dy = vy / d; }
      }
      const len = Math.hypot(dx, dy) || 1, sp = 120;
      a.px = Math.max(14, Math.min(W - 14, a.px + dx / len * sp * dt));
      a.py = Math.max(170, Math.min(625, a.py + dy / len * sp * dt));
      if (dx || dy) { a.trail.unshift({ x: a.px, y: a.py }); if (a.trail.length > 400) a.trail.pop(); }
      // 합류
      a.cits.forEach(c => {
        c.say = Math.max(0, c.say - dt);
        if (!c.joined && Math.hypot(c.x - a.px, c.y - a.py) < 32) {
          c.joined = true; c.say = 2.2; sfx('join');
          const n = allies();
          a.msg = n >= NEED ? '이제 광장 입구로!' : `연합 ${n}/${NEED}`; a.msgT = 2;
          if (n >= 4 && !a.helpers) {
            a.helpers = true; sfx('march');
            HELP_LINES.forEach((l, i) => a.cits.push({ x: i % 2 ? W + 20 : -20, y: 470 + i * 40, hx: 0, hy: 0, joined: false, helper: true, line: l, say: 3, ph: i, color: '#c9c9d6', hair: '#444' }));
            a.msg = '소문을 들은 다른 광장 사람들이 달려옵니다'; a.msgT = 3;
          }
        }
        if (c.helper && !c.joined) { // 원군은 플레이어에게 달려온다
          const vx = a.px - c.x, vy = a.py - c.y, d = Math.hypot(vx, vy) || 1;
          c.x += vx / d * 90 * dt; c.y += vy / d * 90 * dt;
        }
      });
      // 따라오기
      let idx = 0;
      a.cits.filter(c => c.joined).forEach(c => {
        idx += 1;
        const p = a.trail[Math.min(a.trail.length - 1, idx * 9)] || { x: a.px, y: a.py + idx * 10 };
        c.x += (p.x - c.x) * Math.min(1, dt * 8); c.y += (p.y - c.y) * Math.min(1, dt * 8);
      });
      // 입구
      a.blocked = Math.max(0, a.blocked - dt);
      if (a.py < GATE.y + 80) {
        if (allies() >= NEED) { a.won = true; sfx('cheer'); a.msg = '광장 해방!'; a.msgT = 3; }
        else { a.py += 70; a.trail = []; a.blocked = 1.6; sfx('push'); a.msg = `혼자서는 못 이깁니다. 사람을 더 모으세요 (${allies()}/${NEED})`; a.msgT = 3; }
      }
      a.msgT = Math.max(0, a.msgT - dt);
    },
    draw() {
      const a = A1;
      if (IMG.plaza) ctx.drawImage(IMG.plaza, 0, 0, W, H);
      else {
        rect(0, 0, W, H, '#3d5a3a');
        for (let y = 130; y < H; y += 20) for (let x = 0; x < W; x += 20) rect(x, y, 19, 19, ((x + y) / 20) % 2 ? '#b9ad94' : '#ada188');
        rect(0, 100, W, 30, '#2a2a3a');
        rect(GATE.x - 70, 70, 140, 60, '#4a3b2a'); rect(GATE.x - 30, 90, 60, 40, a.won ? '#6b8f5a' : '#1a1410');
      }
      // 입장료 간판
      if (!a.won) { panel(GATE.x - 64, 34, 128, 28, '#2a0a0a', '#ff4d6d'); text('광장 입장료 15%', GATE.x, 50, 13, '#ff8fa3', 'center', 800); }
      else { panel(GATE.x - 64, 36, 128, 28, '#0a2a12', '#6bff9e'); text('광장 해방', GATE.x, 50, 14, '#9effc0', 'center', 900); }
      // 길드
      a.guild.forEach((g, i) => person(g.x, g.y, '#141414', { img: 'guild', eyes: '#ff3b3b', hair: '#000', skin: '#d9b48f', bob: t * 6 + i, s: 1.8 }));
      if (a.blocked > 0) bubble('혼자 뭘 하겠다고?', GATE.x, GATE.y - 2, '#ff8fa3', '#2a0a0a');
      // 시민
      a.cits.forEach(c => {
        person(c.x, c.y, c.joined ? '#3fa7ff' : c.color, { img: c.joined ? 'player' : 'citizen', hair: c.hair, bob: t * 5 + c.ph, s: 1.6 });
        if (c.say > 0) bubble(c.line, c.x, c.y - 30);
      });
      person(a.px, a.py, '#ffd23f', { img: 'player', hair: '#1a1a1a', bob: t * 8, s: 1.9 });
      rect(a.px - 3, a.py - 44, 6, 6, '#ffd23f');
      // HUD
      rect(0, 0, W, 28, 'rgba(0,0,0,.6)');
      text('1막  광장을 되찾아라', 10, 14, 13, '#ffd23f', 'left', 800);
      text(`연합 ${allies()}/${NEED}`, W - 10, 14, 13, allies() >= NEED ? '#6bff9e' : '#fff', 'right', 800);
      if (a.msgT > 0) { panel(20, 586 - 0, W - 40, 34, 'rgba(10,10,24,.85)'); text(a.msg, W / 2, 603, 12, '#fff'); }
      if (a.won) { rect(0, 0, W, H, `rgba(255,210,63,${Math.max(0, .3 - a.wonT * .1)})`); text('광장 해방!', W / 2, 300, 34, '#ffd23f', 'center', 900); }
    }
  };

  // ---------- 장면: 규칙 고르기 ----------
  const RULES = { open: '모두에게 개방', ally: '연합원만 무료', fee: '우리도 입장료 10%' };
  const rule = {
    draw() {
      if (IMG.plaza) { ctx.drawImage(IMG.plaza, 0, 0, W, H); rect(0, 0, W, H, 'rgba(0,0,0,.6)'); } else rect(0, 0, W, H, '#14142a');
      text('광장의 새 규칙을 정하세요', W / 2, 140, 20, '#ffd23f', 'center', 900);
      para('승리한 연합이 광장을 맡았습니다.\n이제 규칙은 당신이 정합니다.', W / 2, 190, 290, 14);
      button('open', RULES.open, 50, 290, 260, 54, '#6bff9e');
      button('ally', RULES.ally, 50, 360, 260, 54, '#ffd23f');
      button('fee', RULES.fee, 50, 430, 260, 54, '#ff8fa3');
    },
    update() {
      const c = clicked();
      if (RULES[c]) { memory.rule = c; sfx('gavel'); go('aftermath'); }
    }
  };

  // ---------- 장면: 그 뒤 ----------
  const aftermath = {
    draw() {
      rect(0, 0, W, H, '#0b0b14');
      const r = memory.rule, s = sceneT;
      text('그 뒤의 광장', W / 2, 60, 20, '#ffd23f', 'center', 900);
      const beats = r === 'open' ? [
        '광장이 열리고 사람들이 돌아왔습니다.',
        '그런데 연합 안에서 다툼이 시작됩니다.\n"깃발은 우리가 꽂았는데 왜 똑같이 나눠?"',
        '흩어진 틈을 타 쫓겨났던 길드가 힘을 모아 돌아옵니다.',
      ] : [
        r === 'ally' ? '입구에 새 간판이 걸렸습니다. "연합원만 무료"' : '입구에 새 간판이 걸렸습니다. "입장료 10%"',
        '연합에 들지 못한 사람들이 중얼거립니다.\n"주인만 바뀌었네."',
        '사람들이 떠난 틈을 타 쫓겨났던 길드가 돌아옵니다.',
      ];
      let y = 120;
      beats.forEach((b, i) => { if (s > i * 1.6) y += para(b, W / 2, y, 300, 15, i === 2 ? '#ff8fa3' : '#e8e8f0', 1.55) + 22; });
      if (s > 5) {
        panel(24, 400, W - 48, 150, 'rgba(255,210,63,.08)', '#ffd23f');
        para('강의 속 리니지2 바츠 해방 전쟁의 혁명군도 승리 뒤 전리품을 두고 갈라졌고, 사냥터를 통제하며 스스로 명분을 저버렸습니다.', W / 2, 425, 290, 13, '#ffe9a8', 1.55);
        para('9주차 「인간은 선한가 악한가」', W / 2, 525, 290, 12, '#b8b8d8');
      }
      if (s > 6.2) text('화면을 누르면 다음 질문', W / 2, 590, 13, Math.floor(t * 2) % 2 ? '#fff' : '#666');
    },
    enter() { sfx('march'); },
    update() { const c = clicked(); if (c && sceneT > 1.5) { if (sceneT < 6.2) sceneT = 6.2; else go('q1'); } }
  };
  function question(q, sub, next) {
    return {
      draw() {
        const ask = typeof q === 'function' ? q() : q, hint = typeof sub === 'function' ? sub() : sub;
        rect(0, 0, W, H, '#05050c');
        text('?', W / 2, 200, 80, '#ffd23f', 'center', 900);
        para(ask, W / 2, 290, 290, 18, '#fff', 1.55, 'center', 800);
        para(hint, W / 2, 420, 290, 13, '#8888aa', 1.5);
        if (sceneT > 1.2) text('화면을 누르면 계속', W / 2, 580, 13, Math.floor(t * 2) % 2 ? '#fff' : '#666');
      },
      update() { const c = clicked(); if (c && sceneT > 1.2) { sfx('click'); go(next); } }
    };
  }

  // ---------- 장면: 2막 사격장 ----------
  const SOLDIER_NAMES = ['한서진, 19세', '이도윤, 20세', '박하람, 18세'];
  let A2;
  function act2Reset(side) {
    A2 = { side, targets: [], spawn: 0.3, time: side === 'blue' ? 14 : 12, hits: 0, flash: 0, over: false, overT: 0, thought: 0 };
  }
  function spawnTarget() {
    const lanes = [150, 250, 350];
    const lane = lanes[Math.floor(Math.random() * 3)];
    A2.targets.push({ x: 40 + Math.random() * (W - 80), y: lane, up: 0, life: 1.6 + Math.random() * .8, hit: 0, dead: false });
  }
  const THOUGHTS_RED = ['우리 마을을 지키라는 명령을 받았다', '저쪽도 누군가의 동생일까', '집에 보낼 편지를 아직 못 썼다'];
  function act2Scene(side) {
    return {
      enter() { act2Reset(side); music('bgm_act2'); },
      update(dt) {
        const a = A2;
        if (a.over) { a.overT += dt; clicked(); if (a.overT > (side === 'blue' ? 1.2 : 2.4)) go(side === 'blue' ? 'down' : 'last'); return; }
        a.time -= dt; a.flash = Math.max(0, a.flash - dt); a.thought += dt;
        a.spawn -= dt;
        if (a.spawn <= 0) { spawnTarget(); a.spawn = 0.55 + Math.random() * 0.4; }
        a.targets.forEach(tg => { tg.up = Math.min(1, tg.up + dt * 5); tg.life -= dt; if (tg.dead) tg.hit += dt; });
        a.targets = a.targets.filter(tg => tg.life > 0 && tg.hit < .4);
        const c = clicked();
        if (c) {
          const p = c === '__key' ? { x: input.x, y: input.y } : null;
          const x = p ? p.x : input.x, y = p ? p.y : input.y;
          sfx('shot'); memory.shots++;
          for (const tg of a.targets) {
            if (!tg.dead && Math.abs(x - tg.x) < 22 && y > tg.y - (IMG.red ? 84 : 60) && y < tg.y + 4) { tg.dead = true; a.hits++; break; }
          }
        }
        if (a.time <= 0) { a.over = true; if (side === 'blue') { a.flash = 1; sfx('hit'); } else music(''); } // 붉은 진영의 끝은 피격이 아니라 정적
      },
      draw() {
        const a = A2, enemy = side === 'blue' ? 'red' : 'blue';
        if (IMG.range) { ctx.drawImage(IMG.range, 0, 0, W, H); rect(0, 0, W, H, side === 'blue' ? 'rgba(20,40,90,.28)' : 'rgba(90,20,20,.28)'); }
        else { rect(0, 0, W, H, side === 'blue' ? '#1d2a3a' : '#3a1d1d'); rect(0, 420, W, 220, '#2a2016'); }
        [150, 250, 350].forEach(y => { rect(0, y + 2, W, 10, '#5a4630'); rect(0, y + 12, W, 4, '#3a2c1c'); });
        a.targets.forEach(tg => {
          const h = 56 * tg.up;
          ctx.save(); ctx.globalAlpha = tg.dead ? Math.max(0, 1 - tg.hit * 2.5) : 1;
          const col = enemy === 'red' ? '#c0392b' : '#2e6fd1';
          if (IMG[enemy]) { const ih = 84 * tg.up; ctx.drawImage(IMG[enemy], 0, 0, IMG[enemy].width, IMG[enemy].height * tg.up, tg.x - 16, tg.y - ih, 32, ih); }
          else {
            rect(tg.x - 14, tg.y - h, 28, h, col);
            if (h > 30) { rect(tg.x - 8, tg.y - h - 14, 16, 16, col); rect(tg.x - 5, tg.y - h - 8, 10, 3, '#111'); }
          }
          ctx.restore();
        });
        // 조준선
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        if (!a.over) {
        ctx.beginPath(); ctx.arc(input.x, input.y, 12, 0, Math.PI * 2); ctx.stroke();
        rect(input.x - 1, input.y - 18, 2, 8, '#fff'); rect(input.x - 1, input.y + 10, 2, 8, '#fff'); }
        // 총
        rect(W / 2 + 20, 520, 50, 120, '#222'); rect(W / 2 + 30, 470, 20, 60, '#333');
        // HUD
        rect(0, 0, W, 28, 'rgba(0,0,0,.6)');
        text(side === 'blue' ? '2막  반대편의 사격장' : '2막  시점이 넘어갔다', 10, 14, 13, '#ffd23f', 'left', 800);
        text(`${Math.max(0, a.time).toFixed(1)}초`, W - 10, 14, 13, '#fff', 'right', 800);
        panel(10, 36, W - 20, 30, side === 'blue' ? 'rgba(46,111,209,.25)' : 'rgba(192,57,43,.25)', side === 'blue' ? '#2e6fd1' : '#c0392b');
        text(side === 'blue' ? '나는 푸른 진영. 붉은 표적을 맞혀라' : THOUGHTS_RED[Math.floor(a.thought / 4) % 3], W / 2, 51, 12, '#fff');
        text(`명중 ${a.hits}`, W / 2, 610, 14, '#fff');
        if (a.flash > 0) rect(0, 0, W, H, `rgba(200,0,0,${a.flash * .6})`);
        if (a.over && side === 'red') { rect(0, 0, W, H, `rgba(0,0,0,${Math.min(.8, a.overT)})`); if (a.overT > .7) text('총성이 멎었습니다', W / 2, 300, 20, '#fff', 'center', 800); }
      }
    };
  }
  const down = {
    enter() { music(''); },
    draw() {
      rect(0, 0, W, H, '#000');
      if (sceneT > .6) text('당신은 쓰러졌습니다', W / 2, 220, 20, '#fff', 'center', 800);
      if (sceneT > 1.4) { text(SOLDIER_NAMES[0], W / 2, 270, 16, '#b8b8d8'); text('(가상의 인물)', W / 2, 296, 11, '#666'); }
      if (sceneT > 2.4) para('다른 병사의 시점으로 넘어갑니다.\n이번에는 붉은 진영입니다.', W / 2, 370, 290, 15, '#ffd23f', 1.6);
      if (sceneT > 3.2) text('화면을 누르면 계속', W / 2, 560, 13, Math.floor(t * 2) % 2 ? '#fff' : '#666');
    },
    update() { const c = clicked(); if (c && sceneT > 3.2) { sfx('switch'); go('act2b'); } }
  };
  const lastScene = {
    draw() {
      if (IMG.range) { ctx.drawImage(IMG.range, 0, 0, W, H); rect(0, 0, W, H, 'rgba(0,0,0,.35)'); } else rect(0, 0, W, H, '#3a1d1d');
      // 무기를 내린 병사
      const x = W / 2, y = IMG.flag ? 392 : 330;
      if (IMG.flag) { const fh = 240, fw = fh * IMG.flag.width / IMG.flag.height; ctx.drawImage(IMG.flag, x - fw / 2, y - fh, fw, fh); }
      else {
        rect(x - 16, y - 70, 32, 70, '#2e6fd1'); rect(x - 10, y - 92, 20, 22, '#f1c27d'); rect(x - 11, y - 96, 22, 6, '#2e6fd1');
        rect(x - 30, y - 110, 6, 50, '#f1c27d'); rect(x + 24, y - 110, 6, 50, '#f1c27d');
        rect(x - 40, y - 8, 30, 6, '#333');
      }
      if (sceneT > .8) bubble('더는 못 싸우겠어. 집에 가고 싶어', x, IMG.flag ? y - 252 : y - 118);
      // 조준선
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, IMG.flag ? y - 150 : y - 60, 14, 0, Math.PI * 2); ctx.stroke();
      panel(20, 410, W - 40, 60, 'rgba(10,10,24,.85)');
      para('푸른 진영 병사가 무기를 내려놓았습니다.\n방금 전까지 당신이 서 있던 그 자리입니다.', W / 2, 428, 300, 13, '#e8e8f0', 1.5);
      if (sceneT > 1.5) { button('shoot', '쏜다', 40, 490, 130, 52, '#ff8fa3'); button('lower', '총을 내린다', 190, 490, 130, 52, '#6bff9e'); }
    },
    update() {
      const c = clicked();
      if (c === 'shoot' || c === 'lower') { memory.rangeChoice = c; sfx(c === 'shoot' ? 'shot' : 'click'); go('after2'); }
    }
  };
  const after2 = {
    draw() {
      rect(0, 0, W, H, '#0b0b14');
      const shot = memory.rangeChoice === 'shoot';
      text(shot ? '총성이 울렸습니다' : '당신은 총을 내렸습니다', W / 2, 120, 20, shot ? '#ff8fa3' : '#6bff9e', 'center', 900);
      if (sceneT > 1) para(shot ? '쓰러진 사람에게도 이름과 나이가 있었습니다.\n조금 전의 당신처럼.' : '명령과 사람 사이에서 당신은 사람을 골랐습니다.\n그 선택이 언제나 쉬운 것은 아닙니다.', W / 2, 180, 300, 14, '#e8e8f0', 1.6);
      if (sceneT > 2.4) {
        panel(24, 300, W - 48, 190, 'rgba(255,210,63,.08)', '#ffd23f');
        para('강의에서 다룬 <배틀필드 V>는 쓰러지면 다른 장소, 다른 진영 병사의 시점으로 넘어갑니다. 마지막 이야기에서는 전차 지휘관이 철십자를 떼고 항복하려 합니다.', W / 2, 325, 290, 13, '#ffe9a8', 1.55);
        para('13주차 「FPS게임과 미국패권주의, 세계시민으로」', W / 2, 465, 290, 12, '#b8b8d8');
      }
      if (sceneT > 3.4) text('화면을 누르면 다음 질문', W / 2, 580, 13, Math.floor(t * 2) % 2 ? '#fff' : '#666');
    },
    update() { const c = clicked(); if (c && sceneT > 1) { if (sceneT < 3.4) sceneT = 3.4; else go('q2'); } }
  };

  // ---------- 장면: 엔딩 ----------
  const ending = {
    enter() { music('bgm_end'); sfx('cheer'); },
    draw() {
      if (IMG.ending) { ctx.drawImage(IMG.ending, 0, 0, W, H); rect(0, 0, W, H, 'rgba(5,5,12,.72)'); } else rect(0, 0, W, H, '#0b0b14');
      text('GAME CHANGER', W / 2, 50, 26, '#ffd23f', 'center', 900);
      text('당신이 고른 것', W / 2, 88, 13, '#8888aa');
      panel(24, 102, W - 48, 62);
      text(`광장의 규칙: ${RULES[memory.rule] || '-'}`, W / 2, 122, 13, '#fff');
      text(`마지막 과녁 앞에서: ${memory.rangeChoice === 'shoot' ? '쏜다' : '총을 내린다'}`, W / 2, 146, 13, '#fff');
      text('이 질문들의 답은 강의 안에 있습니다', W / 2, 192, 14, '#ffd23f', 'center', 800);
      const qs = [
        ['9주', '이긴 쪽은 왜 같은 잘못을 되풀이할까?'],
        ['13주', '총구가 향할 곳은 누가 정했을까?'],
        ['6주', '만리장성은 정말 중화를 지켰을까?'],
        ['11주', '왜 3~40대는 레트로 게임에 돈을 쓸까?'],
        ['5주', '게임 속 표준 전쟁의 승자는?'],
      ];
      qs.forEach((q, i) => {
        const y = 222 + i * 34;
        rect(24, y, 44, 26, '#2a2a4a'); text(q[0], 46, y + 13, 12, '#ffd23f', 'center', 800);
        text(q[1], 78, y + 13, 13, '#e8e8f0', 'left', 600);
      });
      text('중앙대학교 K-MOOC 「게임 인문학」', W / 2, 408, 15, '#fff', 'center', 800);
      text('게임 속에 비친 사람과 사회를 읽는 강좌', W / 2, 430, 12, '#b8b8d8');
      text('15주 · 학습인정 15시간 · 이수증 발급', W / 2, 451, 13, '#ffd23f', 'center', 800);
      button('course', '강좌 보러 가기', 50, 470, 260, 52);
      button('again', '다시 하기', 110, 534, 140, 36, '#3a3a5e', '#fff');
      text('게임 인문학 수강생이 강의를 듣고 만든 게임입니다.', W / 2, 592, 12, '#c4c4d8', 'center', 500);
      text('등장 상황과 인물은 창작이며, 제작에 생성형 AI를 썼습니다.', W / 2, 612, 12, '#c4c4d8', 'center', 500);
    },
    update() {
      const c = clicked();
      if (c === 'again') { sfx('coin'); memory.rule = null; memory.rangeChoice = null; go('title'); }
    }
  };

  const SCENES = {
    title,
    act1intro: intro('1막', '광장을 되찾아라', '9주차 「인간은 선한가 악한가」에서', '한 길드가 광장 입구를 막고\n입장료를 15%로 올렸습니다.\n혼자서는 이길 수 없습니다.\n흩어진 사람들을 모으세요.', 'act1'),
    act1, rule, aftermath,
    q1: question(
      () => memory.rule === 'open' ? '모두에게 광장을 열었습니다.\n그런데 왜 연합은\n갈라졌을까요?' : '광장을 되찾았습니다.\n그런데 왜 어떤 사람들은\n새 독점자가 나타났다고 할까요?',
      () => memory.rule === 'open' ? '함께 싸운 사람들이 바란 것은 서로 달랐습니다.' : '이긴 쪽에는 더 높은 기준이 매겨집니다.', 'act2intro'),
    act2intro: intro('2막', '반대편의 사격장', '13주차 「FPS게임과 미국패권주의, 세계시민으로」에서', '당신은 푸른 진영의 병사입니다.\n붉은 표적이 나타나면 눌러서 맞히세요.\n시간이 끝나면 무슨 일이 일어날까요?', 'act2'),
    act2: act2Scene('blue'), down, act2b: act2Scene('red'), last: lastScene, after2,
    q2: question('총구가 향할 곳은\n누가 정했을까요?', '같은 장면도 어느 편에 서느냐에 따라 다르게 보입니다.', 'ending'),
    ending,
  };

  // ---------- 루프 ----------
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; sceneT += dt;
    buttons = [];
    const S = SCENES[scene];
    S.draw();
    if (fade > 0) { rect(0, 0, W, H, `rgba(0,0,0,${fade})`); fade = Math.max(0, fade - dt * 3); }
    S.update(dt);
    requestAnimationFrame(frame);
  }
  if (location.hash.startsWith('#debug')) { window.__game = { go, memory, A1: () => A1, A2: () => A2 }; const s = location.hash.split('=')[1]; if (s && SCENES[s]) { if (s === 'rule' || s === 'aftermath') memory.rule = 'ally'; if (s === 'after2') memory.rangeChoice = 'lower'; go(s); } }
  if (!bgmName) music('bgm_title');
  requestAnimationFrame(frame);
})();

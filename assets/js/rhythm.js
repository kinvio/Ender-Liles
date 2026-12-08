/* ══════════════════════════════════════════════════════════
   rhythm.js —— 《净化之律》四键节奏小游戏
   音乐与谱面由同一份数据生成（Web Audio 现场合成，无音频文件）
   ══════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const stage = document.getElementById('rhythmStage');
  const canvas = document.getElementById('rhythmCanvas');
  if (!stage || !canvas) return;

  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('rhScore');
  const comboEl = document.getElementById('rhCombo');
  const judgeEl = document.getElementById('rhJudge');
  const overlay = document.getElementById('rhOverlay');
  const startBtn = document.getElementById('rhStart');
  const bestEl = document.getElementById('rhBest');
  const accEl = document.getElementById('rhAcc');

  const LANES = 4;
  const KEYS = ['d', 'f', 'j', 'k'];
  const BPM = 92;
  const BEAT = 60 / BPM;
  const BARS = 16;
  const PROG = [
    [57, 60, 64],   // Am
    [53, 57, 60],   // F
    [48, 55, 64],   // C
    [55, 59, 62],   // G
  ];
  const LANE_COLOR = ['#84d6cd', '#a98ec9', '#c9b58c', '#7fb3d1'];

  const BEST_KEY = 'el_rhythm_best';

  /* ---------- 谱面 ---------- */
  const chart = [];
  for (let bar = 0; bar < BARS; bar++) {
    const chord = PROG[bar % PROG.length];
    for (let i = 0; i < 8; i++) {
      const beat = bar * 4 + i * 0.5;
      const tone = chord[(i + bar) % 3] + (i % 2 ? 12 : 0);
      const lane = ((tone % 4) + 4) % 4;
      chart.push({ time: beat * BEAT, lane, midi: tone, hit: false, missed: false });
    }
    // 每两个小节收尾加一个和弦音，撑一下节奏
    if (bar % 2 === 1) {
      chart.push({
        time: (bar * 4 + 3.5) * BEAT,
        lane: 3 - (bar % 4),
        midi: chord[0] + 12,
        hit: false, missed: false,
      });
    }
  }
  chart.sort((a, b) => a.time - b.time);

  const LEAD = 2.2;          // 开场留白
  const TOTAL = chart[chart.length - 1].time + 2.4;

  /* ---------- 状态 ---------- */
  let W = 0, H = 0, dpr = 1;
  let state = 'idle';        // idle | playing | over
  let raf = 0;
  let startAt = 0;           // audioContext.currentTime 起点
  let audio = null, master = null;
  let score = 0, combo = 0, maxCombo = 0, perfect = 0, good = 0, miss = 0;
  let judgment = null, judgeTimer = 0;
  let laneFlash = [0, 0, 0, 0];
  let lastFrame = 0;

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 尺寸 ---------- */
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = stage.clientWidth;
    H = stage.clientHeight;
    canvas.width = Math.max(1, Math.floor(W * dpr));
    canvas.height = Math.max(1, Math.floor(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const hitY = () => H * 0.82;

  /* ---------- 音频 ---------- */
  const buildAudio = () => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio = new Ctx();
    master = audio.createGain();
    master.gain.value = 0.5;
    const comp = audio.createDynamicsCompressor();
    master.connect(comp).connect(audio.destination);

    // 一点房间混响，让八音盒不干
    const conv = audio.createConvolver();
    const len = audio.sampleRate * 1.6;
    const buf = audio.createBuffer(2, len, audio.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    conv.buffer = buf;
    const wet = audio.createGain();
    wet.gain.value = 0.22;
    conv.connect(wet).connect(master);
    return { wet: conv };
  };

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const bell = (freq, when, gain = 0.16, dur = 0.9) => {
    const o1 = audio.createOscillator();
    const o2 = audio.createOscillator();
    const g = audio.createGain();
    o1.type = 'sine';
    o2.type = 'sine';
    o1.frequency.value = freq;
    o2.frequency.value = freq * 2.01;
    const g2 = audio.createGain();
    g2.gain.value = 0.28;
    o2.connect(g2).connect(g);
    o1.connect(g);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    g.connect(master);
    o1.start(when); o2.start(when);
    o1.stop(when + dur + 0.05); o2.stop(when + dur + 0.05);
  };

  const pad = (freq, when, dur, gain = 0.05) => {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + dur * 0.35);
    g.gain.linearRampToValueAtTime(0.0001, when + dur);
    o.connect(g).connect(master);
    o.start(when); o.stop(when + dur + 0.05);
  };

  const scheduleMusic = () => {
    const t0 = startAt;
    // 低音铺底
    for (let bar = 0; bar < BARS; bar++) {
      const chord = PROG[bar % PROG.length];
      const at = t0 + bar * 4 * BEAT;
      pad(mtof(chord[0] - 12), at, 4 * BEAT, 0.035);
    }
    // 旋律 = 谱面
    chart.forEach((n) => {
      bell(mtof(n.midi), t0 + LEAD + n.time, 0.13, n.midi > 70 ? 0.7 : 1.0);
    });
  };

  /* ---------- 判定 ---------- */
  const showJudge = (text, kind) => {
    judgment = text;
    judgeEl.textContent = text;
    judgeEl.className = `rhythm__judge is-on ${kind}`;
    judgeTimer = 0.45;
  };

  const updateHud = () => {
    scoreEl.textContent = String(score);
    if (combo >= 3) {
      comboEl.textContent = `${combo} COMBO`;
      comboEl.classList.add('is-on');
    } else {
      comboEl.classList.remove('is-on');
    }
  };

  const judge = (lane) => {
    if (state !== 'playing') return;
    const now = audio.currentTime - startAt - LEAD;
    let best = null;
    let bestDiff = Infinity;
    for (const n of chart) {
      if (n.hit || n.missed || n.lane !== lane) continue;
      const d = Math.abs(n.time - now);
      if (d < bestDiff) { bestDiff = d; best = n; }
    }
    if (!best || bestDiff > 0.16) {
      // 空打不惩罚，只是没反应
      return;
    }
    best.hit = true;
    laneFlash[lane] = 1;

    if (bestDiff < 0.06) {
      perfect += 1; combo += 1; score += 120 + combo * 3;
      showJudge('PERFECT', 'perfect');
    } else {
      good += 1; combo += 1; score += 65 + combo * 2;
      showJudge('GOOD', 'good');
    }
    maxCombo = Math.max(maxCombo, combo);
    updateHud();
  };

  /* ---------- 循环 ---------- */
  const draw = (dt) => {
    ctx.clearRect(0, 0, W, H);

    // 背景
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0e1520');
    bg.addColorStop(0.6, '#090d15');
    bg.addColorStop(1, '#05080d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const laneW = W / LANES;
    const hy = hitY();

    // 轨道
    for (let i = 0; i < LANES; i++) {
      const x = i * laneW;
      const g = ctx.createLinearGradient(x, 0, x + laneW, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, `rgba(255,255,255,${0.014 + laneFlash[i] * 0.1})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, laneW, H);

      ctx.strokeStyle = 'rgba(214,226,240,.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, H);
      ctx.stroke();

      // 命中光
      if (laneFlash[i] > 0) {
        const lg = ctx.createRadialGradient(x + laneW / 2, hy, 0, x + laneW / 2, hy, laneW * 0.7);
        lg.addColorStop(0, `rgba(132,214,205,${laneFlash[i] * 0.35})`);
        lg.addColorStop(1, 'rgba(132,214,205,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(x, hy - laneW, laneW, laneW * 2);
      }

      // 判定线
      ctx.strokeStyle = `rgba(132,214,205,${0.22 + laneFlash[i] * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 8, hy);
      ctx.lineTo(x + laneW - 8, hy);
      ctx.stroke();

      // 键位
      ctx.fillStyle = 'rgba(242,238,229,.28)';
      ctx.font = '600 11px ui-monospace,monospace';
      ctx.textAlign = 'center';
      ctx.fillText(KEYS[i].toUpperCase(), x + laneW / 2, H - 14);
    }

    // 音符
    const now = state === 'playing' ? audio.currentTime - startAt - LEAD : 0;
    const speed = H * 0.62;
    ctx.textAlign = 'center';
    for (const n of chart) {
      if (n.hit) continue;
      const dy = (n.time - now) * speed;
      const y = hy - dy;
      if (y < -40 || y > H + 40) continue;
      const cx = n.lane * laneW + laneW / 2;
      const alpha = n.missed ? 0.16 : 1;
      ctx.globalAlpha = alpha;
      ctx.shadowColor = LANE_COLOR[n.lane];
      ctx.shadowBlur = 16;
      ctx.fillStyle = LANE_COLOR[n.lane];
      ctx.beginPath();
      ctx.ellipse(cx, y, laneW * 0.22, laneW * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    // 顶部进度
    if (state === 'playing') {
      const p = Math.min(1, Math.max(0, (now + LEAD) / (TOTAL)));
      ctx.fillStyle = 'rgba(132,214,205,.5)';
      ctx.fillRect(0, 0, W * p, 2);
    }
  };

  let stageVisible = true;
  const kick = () => {
    if (!raf && stageVisible) { lastFrame = 0; raf = requestAnimationFrame(loop); }
  };

  const loop = (ts) => {
    raf = (state === 'playing' && stageVisible) ? requestAnimationFrame(loop) : 0;
    const dt = lastFrame ? Math.min(0.05, (ts - lastFrame) / 1000) : 0.016;
    lastFrame = ts;

    for (let i = 0; i < LANES; i++) laneFlash[i] = Math.max(0, laneFlash[i] - dt * 4);
    if (judgeTimer > 0) {
      judgeTimer -= dt;
      if (judgeTimer <= 0) judgeEl.className = 'rhythm__judge';
    }

    if (state === 'playing') {
      const now = audio.currentTime - startAt - LEAD;
      for (const n of chart) {
        if (!n.hit && !n.missed && now > n.time + 0.16) {
          n.missed = true;
          miss += 1;
          combo = 0;
          showJudge('MISS', 'miss');
          updateHud();
        }
      }
      if (now > TOTAL) finish();
    }

    draw(dt);
  };

  const finish = () => {
    state = 'over';
    const total = perfect + good + miss || 1;
    const acc = ((perfect * 1 + good * 0.6) / total) * 100;
    const rank = acc >= 97 ? 'S' : acc >= 90 ? 'A' : acc >= 78 ? 'B' : acc >= 60 ? 'C' : 'D';

    const prev = Number(localStorage.getItem(BEST_KEY) || 0);
    const isNew = score > prev;
    if (isNew) localStorage.setItem(BEST_KEY, String(score));
    if (bestEl) bestEl.textContent = `最佳 ${Math.max(prev, score)}`;

    overlay.querySelector('.overlay__tag').textContent = isNew ? 'NEW RECORD' : 'TRIAL 03';
    overlay.querySelector('h4').textContent = `${rank} 净化完成`;
    overlay.querySelector('.overlay__desc').innerHTML =
      `PERFECT <b style="color:#bff5ee">${perfect}</b> · GOOD <b style="color:#d9c79a">${good}</b> · MISS <b style="color:#b07a7a">${miss}</b><br>
       最大连击 ${maxCombo} · 准确率 ${acc.toFixed(1)}% · 得分 ${score}`;
    startBtn.textContent = '再来一次';
    if (accEl) accEl.textContent = `${acc.toFixed(1)}%`;
    overlay.classList.remove('is-hidden');
    startBtn.focus({ preventScroll: true });
  };

  const start = async () => {
    if (!audio) {
      const r = buildAudio();
      if (!audio) return;
      if (r) { /* 混响已接好 */ }
    }
    await audio.resume();
    chart.forEach((n) => { n.hit = false; n.missed = false; });
    score = 0; combo = 0; maxCombo = 0; perfect = 0; good = 0; miss = 0;
    updateHud();
    judgeEl.className = 'rhythm__judge';
    state = 'playing';
    overlay.classList.add('is-hidden');
    startAt = audio.currentTime + 0.25;
    scheduleMusic();
    lastFrame = 0;
    kick();
  };

  /* ---------- 输入 ---------- */
  const press = (lane) => { if (state === 'playing') judge(lane); };
  const keyMap = (e) => {
    const k = e.key.toLowerCase();
    const byKey = KEYS.indexOf(k);
    if (byKey >= 0) return byKey;
    if (k === 'arrowleft') return 0;
    if (k === 'arrowdown') return 1;
    if (k === 'arrowup') return 2;
    if (k === 'arrowright') return 3;
    return -1;
  };

  window.addEventListener('keydown', (e) => {
    if (state !== 'playing') return;
    const lane = keyMap(e);
    if (lane < 0) return;
    const r = stage.getBoundingClientRect();
    if (r.top > window.innerHeight || r.bottom < 0) return;
    e.preventDefault();
    if (e.repeat) return;
    press(lane);
  });

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    if (state !== 'playing') return;
    const r = stage.getBoundingClientRect();
    const lane = Math.min(LANES - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * LANES)));
    press(lane);
  });

  startBtn.addEventListener('click', start);
  window.addEventListener('resize', resize, { passive: true });

  resize();
  if (bestEl) {
    const b = Number(localStorage.getItem(BEST_KEY) || 0);
    bestEl.textContent = b ? `最佳 ${b}` : '最佳 —';
  }
  kick();

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { stageVisible = e.isIntersecting; if (stageVisible) kick(); });
    }, { threshold: 0.05 });
    io.observe(stage);
  }

  if (reduceMotion) { /* 仍然渲染，只是没有额外粒子 */ }
})();

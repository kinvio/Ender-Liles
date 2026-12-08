/* ══════════════════════════════════════════════════════════
   games.js —— 《雨中之祈》躲雨小游戏 + 《骑士的记忆》记忆配对
   ══════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ══════════════════════════════════════════════════════════
     一、《雨中之祈》
     ══════════════════════════════════════════════════════════ */
  const stage = $('#stage');
  const canvas = $('#rainCanvas');

  if (stage && canvas) {
    const ctx = canvas.getContext('2d');
    const hudHp = $('#hudHp');
    const hudScore = $('#hudScore');
    const hudTime = $('#hudTime');
    const purifyFill = $('#purifyFill');
    const purifyTxt = $('#purifyTxt');
    const purifyBtn = $('#purifyBtn');
    const overlay = $('#rainOverlay');
    const startBtn = $('#rainStart');
    const bestEl = $('#rainBest');

    const BEST_KEY = 'el_rain_best';
    let W = 0, H = 0, dpr = 1;
    let state = 'idle';           // idle | playing | over
    let drops = [], petals = [], rings = [];
    let player = { x: 0, y: 0, vx: 0, targetX: 0, hitW: 26, hitH: 88 };
    let time = 0, score = 0, hp = 3, purify = 0;
    let spawnAcc = 0, petalAcc = 0, invuln = 0, shake = 0, flash = 0;
    let lastT = 0, rafId = 0;
    const keys = { left: false, right: false };
    let pointerActive = false;

    const lily = new Image();
    lily.src = 'assets/img/chars/lily.webp';
    let lilyReady = false;
    lily.addEventListener('load', () => { lilyReady = true; });

    /* ---------- 尺寸 ---------- */
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = stage.clientWidth;
      H = stage.clientHeight;
      canvas.width = Math.max(1, Math.floor(W * dpr));
      canvas.height = Math.max(1, Math.floor(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      player.y = H - 18;
      if (state === 'idle') player.x = W / 2;
      player.x = clamp(player.x || W / 2, 30, Math.max(30, W - 30));
      player.targetX = player.x;
    };

    /* ---------- HUD ---------- */
    const renderHp = () => {
      hudHp.innerHTML = '';
      for (let i = 0; i < 3; i++) {
        const el = document.createElement('i');
        if (i >= hp) el.classList.add('is-lost');
        hudHp.appendChild(el);
      }
    };

    const updateBar = () => {
      const p = clamp(purify, 0, 100);
      purifyFill.style.width = `${p}%`;
      purifyTxt.textContent = `圣光 ${Math.floor(p)}%`;
      purifyBtn.disabled = p < 100 || state !== 'playing';
    };

    const best = () => Number(localStorage.getItem(BEST_KEY) || 0);
    const showBest = () => {
      const b = best();
      bestEl.textContent = b > 0 ? String(b) : '—';
    };
    showBest();

    /* ---------- 生成物 ---------- */
    const spawnDrop = () => {
      const speed = Math.min(150 + time * 12, 660);
      drops.push({
        x: rand(-20, W + 20),
        y: -30,
        vy: speed * rand(0.85, 1.2),
        vx: rand(-28, 28),
        len: rand(16, 46),
        w: rand(1.2, 2.6),
        a: rand(0.45, 0.9),
      });
    };

    const spawnPetal = () => {
      petals.push({
        x: rand(20, Math.max(40, W - 20)),
        y: -20,
        vy: rand(48, 96),
        sw: rand(0, Math.PI * 2),
        sws: rand(1.2, 2.6),
        s: rand(4.5, 8),
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.9, 0.9),
      });
    };

    /* ---------- 逻辑 ---------- */
    const reset = () => {
      drops = []; petals = []; rings = [];
      time = 0; score = 0; hp = 3; purify = 0;
      spawnAcc = 0; petalAcc = 0; invuln = 0; shake = 0; flash = 0;
      player.x = W / 2; player.targetX = player.x; player.vx = 0;
      renderHp(); updateBar();
      hudScore.textContent = '0';
      hudTime.textContent = '0.0s';
    };

    const gameOver = () => {
      state = 'over';
      const finalScore = Math.floor(score);
      const b = best();
      if (finalScore > b) {
        localStorage.setItem(BEST_KEY, String(finalScore));
        showBest();
        overlay.querySelector('.overlay__tag').textContent = 'NEW RECORD';
      } else {
        overlay.querySelector('.overlay__tag').textContent = 'TRIAL 01';
      }
      overlay.querySelector('h4').textContent = '雨还在下';
      overlay.querySelector('.overlay__desc').innerHTML =
        `你祈祷了 <b style="color:#84d6cd">${Math.floor(score)}</b> 分。<br>
         莉莉还有很长的路要走——再来一次？`;
      startBtn.textContent = '再次祈祷';
      overlay.classList.remove('is-hidden');
      startBtn.focus({ preventScroll: true });
    };

    const start = () => {
      reset();
      state = 'playing';
      overlay.classList.add('is-hidden');
      lastT = 0;
      kick();
    };

    const doPurify = () => {
      if (state !== 'playing' || purify < 100) return;
      purify = 0;
      updateBar();
      invuln = 1.6;
      flash = 1;
      rings.push({ r: 0, a: 1, x: player.x, y: player.y - 50 });
      drops.forEach((d) => { score += 4; });
      drops = [];
      // 净化清场的同时送两片花瓣，作为呼吸感
      for (let i = 0; i < 2; i++) spawnPetal();
      if (navigator.vibrate) navigator.vibrate(30);
    };

    const hit = () => {
      if (invuln > 0 || state !== 'playing') return;
      hp -= 1;
      invuln = 1.25;
      shake = 1;
      renderHp();
      if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
      if (hp <= 0) gameOver();
    };

    /* ---------- 输入 ---------- */
    const onKey = (e, down) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = down;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = down;
      if (down && (e.key === ' ' || e.key === 'Spacebar')) {
        if (state === 'idle' || state === 'over') { e.preventDefault(); start(); }
        else { e.preventDefault(); doPurify(); }
      }
    };
    window.addEventListener('keydown', (e) => {
      const inView = stage.getBoundingClientRect().top < window.innerHeight * 0.95;
      if (!inView) return;
      if (['ArrowLeft', 'ArrowRight', ' ', 'Spacebar'].includes(e.key)) e.preventDefault();
      onKey(e, true);
    });
    window.addEventListener('keyup', (e) => onKey(e, false));

    const pointerTo = (clientX) => {
      const r = stage.getBoundingClientRect();
      player.targetX = clamp(clientX - r.left, 26, W - 26);
    };
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      pointerActive = true;
      stage.setPointerCapture?.(e.pointerId);
      pointerTo(e.clientX);
    });
    stage.addEventListener('pointermove', (e) => {
      if (pointerActive) pointerTo(e.clientX);
      else if (e.pointerType === 'mouse') pointerTo(e.clientX);
    });
    stage.addEventListener('pointerup', () => { pointerActive = false; });
    stage.addEventListener('pointercancel', () => { pointerActive = false; });
    stage.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

    startBtn.addEventListener('click', start);
    purifyBtn.addEventListener('click', doPurify);

    /* ---------- 绘制 ---------- */
    const drawBackground = () => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#101826');
      g.addColorStop(0.55, '#0a0f18');
      g.addColorStop(1, '#05080d');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // 地面微光
      const gl = ctx.createRadialGradient(player.x, H + 30, 0, player.x, H + 30, Math.max(W * 0.42, 220));
      gl.addColorStop(0, 'rgba(120,200,193,.16)');
      gl.addColorStop(1, 'rgba(120,200,193,0)');
      ctx.fillStyle = gl;
      ctx.fillRect(0, H * 0.45, W, H * 0.55);
    };

    const drawDrop = (d) => {
      const g = ctx.createLinearGradient(d.x, d.y, d.x - d.vx * 0.16, d.y + d.len);
      g.addColorStop(0, 'rgba(255,150,160,0)');
      g.addColorStop(0.55, `rgba(236,116,132,${d.a})`);
      g.addColorStop(1, `rgba(160,58,74,${d.a * 0.55})`);
      ctx.save();
      ctx.shadowColor = 'rgba(220,90,110,.55)';
      ctx.shadowBlur = 7;
      ctx.strokeStyle = g;
      ctx.lineWidth = d.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.vx * 0.16, d.y + d.len);
      ctx.stroke();
      ctx.restore();
    };

    const drawPetal = (p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.shadowColor = 'rgba(210,245,242,.9)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = 'rgba(240,252,250,.92)';
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.ellipse(0, -p.s * 0.62, p.s * 0.3, p.s * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawPlayer = () => {
      ctx.save();
      ctx.translate(player.x, player.y);
      const bob = Math.sin(time * 2.2) * 2.4;
      const blink = invuln > 0 && Math.floor(time * 18) % 2 === 0;

      // 圣光
      const aura = ctx.createRadialGradient(0, -44, 4, 0, -44, 64);
      aura.addColorStop(0, 'rgba(160,235,228,.28)');
      aura.addColorStop(1, 'rgba(160,235,228,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -44, 64, 0, Math.PI * 2);
      ctx.fill();

      if (lilyReady) {
        const hgt = 96;
        const wid = hgt * (lily.naturalWidth / lily.naturalHeight);
        if (!blink) {
          ctx.globalAlpha = invuln > 0 ? 0.55 : 1;
          ctx.drawImage(lily, -wid / 2, -hgt + bob, wid, hgt);
        }
        ctx.globalAlpha = 1;
      } else {
        if (!blink) {
          ctx.fillStyle = 'rgba(240,252,250,.9)';
          ctx.beginPath();
          ctx.arc(0, -46 + bob, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const drawRings = (dt) => {
      rings = rings.filter((r) => r.a > 0.01);
      rings.forEach((r) => {
        r.r += Math.max(W, H) * 1.6 * dt;
        r.a -= dt * 0.9;
        ctx.beginPath();
        ctx.strokeStyle = `rgba(190,248,242,${r.a})`;
        ctx.lineWidth = 3;
        ctx.shadowColor = 'rgba(150,235,228,.9)';
        ctx.shadowBlur = 24;
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      });
    };

    /* ---------- 主循环 ---------- */
    let stageVisible = true;
    const kick = () => {
      if (!rafId && stageVisible) { lastT = 0; rafId = requestAnimationFrame(loop); }
    };

    const loop = (ts) => {
      // 只有正在游玩时才持续跑；待机/结束时画完一帧就交还 CPU
      rafId = (state === 'playing' && stageVisible) ? requestAnimationFrame(loop) : 0;
      if (!lastT) lastT = ts;
      let dt = (ts - lastT) / 1000;
      lastT = ts;
      if (dt > 0.05) dt = 0.05;

      if (state !== 'playing') {
        // 待机时也画背景，避免黑屏
        ctx.save();
        drawBackground();
        drawPlayer();
        ctx.restore();
        return;
      }

      time += dt;
      score += dt * 10;
      invuln = Math.max(0, invuln - dt);
      shake = Math.max(0, shake - dt * 3);
      flash = Math.max(0, flash - dt * 2.2);

      /* 玩家移动 */
      if (keys.left) player.targetX -= 460 * dt;
      if (keys.right) player.targetX += 460 * dt;
      player.targetX = clamp(player.targetX, 26, Math.max(26, W - 26));
      player.x += (player.targetX - player.x) * Math.min(1, dt * 12);

      /* 生成 */
      spawnAcc += dt;
      const interval = Math.max(0.055, 0.42 - time * 0.0042);
      while (spawnAcc > interval) {
        spawnAcc -= interval;
        spawnDrop();
        if (time > 18 && Math.random() < 0.35) spawnDrop();
      }
      petalAcc += dt;
      if (petalAcc > rand(0.95, 1.6)) {
        petalAcc = 0;
        spawnPetal();
      }

      /* 雨的位移与碰撞 */
      const px = player.x;
      const py = player.y - player.hitH;
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.y += d.vy * dt;
        d.x += d.vx * dt;
        if (d.y > H + 60) { drops.splice(i, 1); continue; }
        if (invuln > 0) continue;
        if (d.x > px - player.hitW && d.x < px + player.hitW &&
            d.y + d.len > py && d.y < player.y) {
          drops.splice(i, 1);
          hit();
        }
      }

      /* 花瓣 */
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.sw += p.sws * dt;
        p.x += Math.sin(p.sw) * 42 * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.y > H + 30) { petals.splice(i, 1); continue; }
        const dx = p.x - px, dy = p.y - (player.y - 52);
        if (dx * dx + dy * dy < 34 * 34) {
          petals.splice(i, 1);
          purify = clamp(purify + 13, 0, 100);
          score += 12;
          updateBar();
        }
      }

      /* 绘制 */
      ctx.save();
      if (shake > 0) {
        ctx.translate(rand(-1, 1) * 8 * shake, rand(-1, 1) * 8 * shake);
      }
      drawBackground();
      drops.forEach(drawDrop);
      petals.forEach(drawPetal);
      drawPlayer();
      drawRings(dt);
      ctx.restore();

      if (flash > 0) {
        ctx.fillStyle = `rgba(220,255,252,${flash * 0.35})`;
        ctx.fillRect(0, 0, W, H);
      }

      /* HUD 数值 */
      hudScore.textContent = String(Math.floor(score));
      hudTime.textContent = `${time.toFixed(1)}s`;
    };

    window.addEventListener('resize', resize, { passive: true });

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => { stageVisible = e.isIntersecting; if (stageVisible) kick(); });
      }, { threshold: 0.05 });
      io.observe(stage);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'playing') {
        state = 'over';
        overlay.classList.remove('is-hidden');
        overlay.querySelector('.overlay__tag').textContent = 'PAUSED';
        overlay.querySelector('h4').textContent = '雨停了一下';
        overlay.querySelector('.overlay__desc').innerHTML = '页面离开了视线，祈祷中断。<br>回来的时候，可以从头再来。';
        startBtn.textContent = '再次祈祷';
      }
    });

    resize();
    reset();
    kick();
  }

  /* ══════════════════════════════════════════════════════════
     二、《骑士的记忆》
     ══════════════════════════════════════════════════════════ */
  const board = $('#memoryBoard');

  if (board) {
    const movesEl = $('#memMoves');
    const timeEl = $('#memTime');
    const bestEl = $('#memBest');
    const resetBtn = $('#memoryReset');

    const MEM_BEST = 'el_mem_best';
    const POOL = [
      { key: 'umbral', name: '黑衣骑士', img: 'assets/img/chars/umbral.webp' },
      { key: 'siegrid', name: '西丽德', img: 'assets/img/chars/siegrid.webp' },
      { key: 'gerrod', name: '格落特', img: 'assets/img/chars/gerrod.webp' },
      { key: 'julius', name: '尤利乌斯', img: 'assets/img/chars/julius.webp' },
    ];

    let first = null, second = null, lock = false;
    let moves = 0, matched = 0, timer = null, t0 = 0;

    const PETAL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1.6 3.2 3.3 5.2 5.6 6.4-1 2.3-2.9 4.1-5.6 5.4-2.7-1.3-4.6-3.1-5.6-5.4C8.7 7.2 10.4 5.2 12 2z"/><path d="M12 13.8V22" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

    const shuffle = (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } };

    const startTimer = () => {
      if (timer) return;
      t0 = performance.now();
      timer = setInterval(() => {
        timeEl.textContent = `${((performance.now() - t0) / 1000).toFixed(1)}s`;
      }, 100);
    };

    const showBestMem = () => {
      const b = localStorage.getItem(MEM_BEST);
      bestEl.textContent = b ? `${b} 步` : '—';
    };

    const build = () => {
      stopTimer();
      board.innerHTML = '';
      first = second = null;
      lock = false;
      moves = 0; matched = 0;
      movesEl.textContent = '0';
      timeEl.textContent = '0.0s';

      const deck = shuffle([...POOL, ...POOL]);

      deck.forEach((c) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mcard';
        btn.dataset.key = c.key;
        btn.setAttribute('aria-label', '翻开卡片');
        btn.innerHTML = `
          <span class="mcard__inner">
            <span class="mcard__face mcard__back">${PETAL_SVG}</span>
            <span class="mcard__face mcard__front">
              <img src="${c.img}" alt="${c.name}" loading="lazy">
              <span class="mcard__name">${c.name}</span>
            </span>
          </span>`;
        btn.addEventListener('click', () => flip(btn));
        board.appendChild(btn);
      });
    };

    const flip = (card) => {
      if (lock || card.classList.contains('is-flip') || card.classList.contains('is-done')) return;
      startTimer();
      card.classList.add('is-flip');

      if (!first) { first = card; return; }

      second = card;
      moves += 1;
      movesEl.textContent = String(moves);
      lock = true;

      const same = first.dataset.key === second.dataset.key;
      const a = first, b = second;

      if (same) {
        setTimeout(() => {
          a.classList.add('is-done');
          b.classList.add('is-done');
          a.setAttribute('aria-label', '已配对');
          b.setAttribute('aria-label', '已配对');
          first = second = null;
          lock = false;
          matched += 1;
          if (matched === POOL.length) finish();
        }, 380);
      } else {
        a.classList.add('is-wrong');
        b.classList.add('is-wrong');
        setTimeout(() => {
          a.classList.remove('is-flip', 'is-wrong');
          b.classList.remove('is-flip', 'is-wrong');
          first = second = null;
          lock = false;
        }, 760);
      }
    };

    const finish = () => {
      stopTimer();
      const prev = Number(localStorage.getItem(MEM_BEST) || 0);
      if (!prev || moves < prev) {
        localStorage.setItem(MEM_BEST, String(moves));
        showBestMem();
      }
      const t = ((performance.now() - t0) / 1000).toFixed(1);
      setTimeout(() => {
        const box = document.createElement('div');
        box.className = 'mem-win';
        box.innerHTML = `<p>全部记住了。<b>${moves}</b> 步 · <b>${t}</b> 秒</p>`;
        board.after(box);
      }, 420);
    };

    resetBtn.addEventListener('click', () => {
      const old = board.parentElement.querySelector('.mem-win');
      if (old) old.remove();
      build();
    });

    showBestMem();
    build();
  }
})();

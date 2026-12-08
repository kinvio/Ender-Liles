/* ══════════════════════════════════════════════════════════
   main.js —— 导航 / 花瓣 / 弹窗 / 灯箱 / 雨声
   ══════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------- 年份 */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------------------------------------------------------- 导航 */
  const nav = $('#nav');
  const scrollBar = $('#scrollBar');
  const sections = $$('section[id]');
  const navLinks = $$('.nav__links a');

  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle('is-stuck', y > 40);

    const h = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollBar) scrollBar.style.width = `${h > 0 ? (y / h) * 100 : 0}%`;

    // 首屏视差
    const heroBg = $('[data-parallax]');
    if (heroBg && !reduceMotion && y < window.innerHeight * 1.2) {
      heroBg.style.transform = `translate3d(0, ${y * 0.18}px, 0)`;
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // 当前区块高亮
  if ('IntersectionObserver' in window) {
    const navIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const id = e.target.id;
        navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${id}`));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => navIO.observe(s));
  }

  /* ---------------------------------------------------------- 移动端菜单 */
  const burger = $('#navBurger');
  if (burger && nav) {
    const closeMenu = () => {
      nav.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', '打开菜单');
    };
    burger.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    });
    nav.querySelectorAll('.nav__links a').forEach((a) => a.addEventListener('click', closeMenu));
    document.addEventListener('click', (e) => {
      if (nav.classList.contains('is-open') && !e.target.closest('.nav__links') && !e.target.closest('#navBurger')) {
        closeMenu();
      }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
    window.addEventListener('resize', () => { if (window.innerWidth > 760) closeMenu(); }, { passive: true });
  }

  /* ---------------------------------------------------------- 逐段显现 */
  const revealEls = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach((el, i) => {
      el.style.transitionDelay = `${Math.min(i % 4, 3) * 60}ms`;
      io.observe(el);
    });
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------------------------------------------------------- 花瓣粒子 */
  const petalCanvas = $('#petals');
  if (petalCanvas && !reduceMotion) {
    const ctx = petalCanvas.getContext('2d');
    let w = 0, h = 0, dpr = 1;
    let petals = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      petalCanvas.width = Math.floor(w * dpr);
      petalCanvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = w < 700 ? 16 : w < 1200 ? 26 : 38;
      petals = Array.from({ length: count }, () => spawn(true));
    };

    const spawn = (randomY = false) => ({
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -20 - Math.random() * 120,
      r: 2 + Math.random() * 4.5,
      vy: 0.18 + Math.random() * 0.55,
      vx: -0.25 + Math.random() * 0.5,
      rot: Math.random() * Math.PI * 2,
      vr: (-0.5 + Math.random()) * 0.012,
      alpha: 0.12 + Math.random() * 0.34,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.004 + Math.random() * 0.01,
    });

    const drawPetal = (p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = '#eef6f4';
      ctx.beginPath();
      // 一片细长的百合花瓣
      ctx.moveTo(0, -p.r * 1.5);
      ctx.quadraticCurveTo(p.r * 1.15, -p.r * 0.3, 0, p.r * 1.5);
      ctx.quadraticCurveTo(-p.r * 1.15, -p.r * 0.3, 0, -p.r * 1.5);
      ctx.fill();
      ctx.restore();
    };

    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.sway += p.swaySpeed;
        p.x += p.vx + Math.sin(p.sway) * 0.35;
        p.y += p.vy;
        p.rot += p.vr;
        if (p.y > h + 30 || p.x < -40 || p.x > w + 40) petals[i] = spawn(false);
        drawPetal(p);
      }
      raf = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else raf = requestAnimationFrame(tick);
    });
    raf = requestAnimationFrame(tick);
  }

  /* ---------------------------------------------------------- 剧透块 */
  const spoiler = $('.spoiler');
  const spoilerBtn = $('#spoilerBtn');
  if (spoiler && spoilerBtn) {
    spoilerBtn.addEventListener('click', () => {
      const open = spoiler.classList.toggle('is-open');
      spoilerBtn.setAttribute('aria-expanded', String(open));
      spoilerBtn.textContent = open ? '收起' : '揭示';
    });
  }

  /* ---------------------------------------------------------- 角色数据 */
  const CHARS = {
    lily: {
      role: 'Protagonist · 第九位',
      name: '莉莉',
      en: 'Lily',
      quote: '「我不能战斗。但是——我可以为你们祈祷。」',
      lore: '她不是「白巫女」，她是九个实验体里最小的那一个，也是唯一活下来的。姐妹们逃向悬崖村、魔术协会、双生堡垒、地牢，没有一个回来。她在白教区醒来时，记忆和声音都不在了，只记得一个名字的发音——那是别人留给她的。',
      tags: ['净化之仪', '统御不死之灵', '人造白巫女'],
      img: 'assets/img/chars/lily.webp',
      src: '官方设定 + 剧情补完整理',
      official: true,
    },
    umbral: {
      role: 'First Spirit · 最后的古老民族',
      name: '黑色骑士',
      en: 'Faelin / Umbral Knight',
      quote: '「跟紧我。别回头——回头的人，会变成雨的一部分。」',
      lore: '古老民族最后的战士，本名费林。族灭、爱人倒下、女儿被掳走，他自己也失去了身体。从囚困中解脱后，眼前只剩契约仅存的血脉——一个失去记忆与言语的少女。他终究没能把剑刺向那个孩子，于是选择陪她走完这条路。',
      tags: ['大剑', '契约骑士', '古老民族'],
      img: 'assets/img/chars/umbral.webp',
      src: '官方设定 + 剧情补完整理',
      official: true,
    },
    eleine: {
      role: 'The Witch · 黑魔女',
      name: '伊莱恩',
      en: 'Dark Witch Eleine',
      quote: '「我只是想让她也能像普通人一样，走到阳光下而已。」',
      lore: '生于魔术协会的天才魔术师，小时候就被称作神童。在被孤独与他人的期待逼到边缘时，她遇见了泉之白巫女芙莉缇亚——那是她此生第一位、也是唯一一位朋友。后来她为这份友谊违反协会规定，日夜研究宝具与护符，直到最后在协会地下室拼死施法。',
      tags: ['魔术协会', '宝具修复', '芙莉缇亚的挚友'],
      img: 'assets/img/chars/eleine.webp',
      src: '官方设定 + 剧情补完整理',
      official: true,
    },
    siegrid: {
      role: 'Guardian · 守护者',
      name: '西丽德',
      en: 'Guardian Siegrid',
      quote: '「只要我还站得起来，这座圣堂就不算失守。」',
      lore: '守护者西丽亚的妹妹。她一心憧憬泉之白巫女，想做她的护卫，却在竞争里输给了姐姐，从此把姐姐送的七彩羽毛丢在一边，也把自己关进了怨怼里。是莉莉把她从那里带出来的。雨落下那天，她让莉莉跑回房间，自己留在大教堂迎战到最后。',
      tags: ['白教区', '莉莉的守护者', '被狂气吞噬'],
      img: 'assets/img/chars/siegrid.webp',
      src: '官方设定 + 剧情补完整理',
      official: true,
    },
    gerrod: {
      role: 'Elder Warrior · 老战士',
      name: '格落特',
      en: 'Gerrod',
      quote: '「这条命我本来就没打算留着。拿去用吧，孩子。」',
      lore: '曾被称为都城第一骑士的高大男人，悬崖村年轻骑士的偶像。双生堡垒防御战时自愿化为不死战士，战后返乡，却发现村人开始怕他。他还是照旧守着——守一座桥、守一段路、守到身体在雨里一寸寸烂掉。英雄的结局总是寂寞的。',
      tags: ['巨锤', '双生堡垒', '悬崖村的英雄'],
      img: 'assets/img/chars/gerrod.webp',
      src: '官方设定 + 剧情补完整理',
      official: true,
    },
    julius: {
      role: 'Knight Captain · 骑士长',
      name: '尤利乌斯',
      en: 'Julius',
      quote: '「我要的从来不是王座。我只是想让他看我一眼。」',
      lore: '国王与暗部之女的私生子，由深渊守卫海尼尔在双生堡垒抚养长大，靠自己爬上了骑士长的位置。他率领不死骑士团打完了最苦的一仗。雨落下后，他走进王座厅，看见父亲暴露出最自私的那一面——那一剑里既有同胞的愤恨，也有私生子的一生。',
      tags: ['长枪', '不死骑士团', '王之血脉'],
      img: 'assets/img/chars/julius.webp',
      src: '官方设定 + 剧情补完整理',
      official: true,
    },
    silva: {
      role: 'Guardian · 守护者',
      name: '西丽亚',
      en: 'Guardian Silva',
      quote: '「被你讨厌也没关系。只要你活着。」',
      lore: '西丽德的姐姐，泉之白巫女的护卫。她深爱妹妹，爱到偏执——为了让妹妹远离战场，她抢下了那个位置；不被理解、被厌恶，她也认。为了得到守护的力量，她自愿接受污秽实验，却在其中看见了国家魔术师团真正的样子。雨落下后，她带着幸存者退入地下墓穴。',
      tags: ['泉之白巫女', '西丽德的姐姐', '地下墓穴'],
      img: 'assets/img/chars/silva.webp',
      src: '官方设定 + 剧情补完整理',
      official: true,
    },
    hoenir: {
      role: 'Keeper · 深渊守卫',
      name: '海尼尔',
      en: 'Hoenir',
      quote: '「跑。别回头看我。」',
      lore: '暗部执行部队的头目，一生见不到光。妹妹被国王相中带进王城，他无从得知她是否恨过自己，只能把她临终的愿望守到底——让她的孩子过上普通的人生。于是他抚养了尤利乌斯。污秽自地底涌出时，他在地牢刑场替一位白巫女挡下了追兵。',
      tags: ['暗部', '刑场', '尤利乌斯的养父'],
      img: 'assets/img/chars/hoenir.webp',
      src: '官方设定 + 剧情补完整理',
      official: true,
    },
    knight2000: {
      role: 'Nameless · 无名骑士',
      name: '无名骑士',
      en: 'Knight 2000',
      quote: '「……」（他举起了盾。）',
      lore: '盾上刻着一朵白百合——这说明他曾属于那支以「白」为记号的骑士团。编号 2000 是我们唯一还能确认的事。名字早就在雨里泡烂了，连同他的脸、他的故乡、他答应过谁要回去。',
      tags: ['白百合纹章', '骑士团', '无名者'],
      img: 'assets/img/chars/knight2000.webp',
      src: '同人补完（官方仅存立绘）',
      official: false,
    },
  };

  const modal     = $('#modal');
  const modalImg  = $('#modalImg');
  const modalName = $('#modalName');
  const modalRole = $('#modalRole');
  const modalEn   = $('#modalEn');
  const modalQuote= $('#modalQuote');
  const modalLore = $('#modalLore');
  const modalTags = $('#modalTags');
  const modalSrc  = $('#modalSrc');
  let lastFocus = null;

  const openChar = (key) => {
    const c = CHARS[key];
    if (!c) return;
    lastFocus = document.activeElement;

    modalImg.src = c.img;
    modalImg.alt = c.name;
    modalName.textContent = c.name;
    modalRole.textContent = c.role;
    modalEn.textContent = c.en;
    modalQuote.textContent = c.quote;
    modalLore.textContent = c.lore;
    modalTags.innerHTML = c.tags.map((t) => `<span>${t}</span>`).join('');
    modalSrc.innerHTML = c.official
      ? `${c.src}`
      : `<span class="fan">${c.src}</span>`;

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => $('.modal__close').focus({ preventScroll: true }));
  };

  const closeChar = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  };

  $$('.char').forEach((btn) => {
    btn.addEventListener('click', () => openChar(btn.dataset.char));
  });
  $$('[data-close]').forEach((el) => el.addEventListener('click', closeChar));

  /* ---------------------------------------------------------- 灯箱（支持动态生成的图） */
  const lightbox = $('#lightbox');
  const lbImg = $('#lbImg');
  const lbCap = $('#lbCap');
  let lbList = [];
  let lbIndex = 0;

  const showLb = (i) => {
    if (!lbList.length) return;
    lbIndex = (i + lbList.length) % lbList.length;
    const item = lbList[lbIndex];
    lbImg.src = item.dataset.src || item.querySelector('img')?.src || '';
    lbImg.alt = item.querySelector('img')?.alt || item.dataset.cap || '';
    const cap = item.dataset.cap || '';
    lbCap.textContent = cap ? `${cap}  ·  ${lbIndex + 1}/${lbList.length}` : `${lbIndex + 1}/${lbList.length}`;
  };

  const openLb = (i) => {
    lastFocus = document.activeElement;
    showLb(i);
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => $('.lightbox__close')?.focus({ preventScroll: true }));
  };

  const closeLb = () => {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  };

  document.addEventListener('click', (e) => {
    const item = e.target.closest('[data-src]');
    if (!item || e.target.closest('.lightbox')) return;
    lbList = [...document.querySelectorAll('[data-src]')];
    const idx = lbList.indexOf(item);
    if (idx >= 0) openLb(idx);
  });

  if (lightbox) {
    $('[data-lb-close]')?.addEventListener('click', closeLb);
    $('[data-lb-prev]')?.addEventListener('click', () => showLb(lbIndex - 1));
    $('[data-lb-next]')?.addEventListener('click', () => showLb(lbIndex + 1));
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLb(); });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeLb(); closeChar(); }
    if (!lightbox.hidden) {
      if (e.key === 'ArrowLeft')  { e.preventDefault(); showLb(lbIndex - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); showLb(lbIndex + 1); }
    }
  });

  /* ---------------------------------------------------------- 雨声（WebAudio 现场合成） */
  const soundBtn = $('#soundToggle');
  let audioCtx = null, rainGain = null, rainSrc = null, playing = false;

  const buildRain = () => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();

    const seconds = 4;
    const len = audioCtx.sampleRate * seconds;
    const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;   // 布朗噪声，听感更像雨幕
      data[i] = last * 3.2;
    }

    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    lp.Q.value = 0.6;

    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 160;

    const gain = audioCtx.createGain();
    gain.gain.value = 0;

    src.connect(hp).connect(lp).connect(gain).connect(audioCtx.destination);
    src.start();

    // 缓慢起伏，像雨势的呼吸
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    lfo.frequency.value = 0.06;
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain).connect(gain.gain);
    lfo.start();

    rainGain = gain;
    rainSrc = src;
    return gain;
  };

  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      if (!playing) {
        if (!rainGain) buildRain();
        if (!audioCtx) return;
        audioCtx.resume();
        rainGain.gain.cancelScheduledValues(audioCtx.currentTime);
        rainGain.gain.setTargetAtTime(0.09, audioCtx.currentTime, 1.2);
        playing = true;
        soundBtn.setAttribute('aria-pressed', 'true');
      } else {
        rainGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.35);
        playing = false;
        soundBtn.setAttribute('aria-pressed', 'false');
      }
    });
  }

  // 页面载入完成后放开滚动
  window.addEventListener('load', () => {
    document.body.classList.remove('is-loading');
  });
  document.body.classList.remove('is-loading');
})();

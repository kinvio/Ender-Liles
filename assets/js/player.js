/* ══════════════════════════════════════════════════════════
   player.js —— 完整 OST 播放器（50 首）
   支持：分类筛选、搜索、顺序/随机/单曲、音量、进度拖动、
         MediaSession、断点记忆
   ══════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const root = document.getElementById('ost');
  const DATA = window.EL_OST;
  if (!root || !DATA || !DATA.tracks || !DATA.tracks.length) {
    if (root) root.style.display = 'none';   // 公开版没有音乐文件，直接隐藏
    return;
  }

  const TRACKS = DATA.tracks;
  const CATS = DATA.cats || [];
  const KEY = 'el_ost_state';

  const $ = (s) => root.querySelector(s);
  const audio = new Audio();
  audio.preload = 'none';

  let idx = 0;
  let mode = 'seq';            // seq | shuffle | one
  let cat = 'all';
  let query = '';
  let loaded = -1;

  const fab = $('#ostFab');
  const panel = $('#ostPanel');
  const titleEl = $('#ostTitle');
  const listEl = $('#ostList');
  const catsEl = $('#ostCats');
  const modeEl = $('#ostMode');
  const volEl = $('#ostVol');
  const playBtn = $('#ostPlay');
  const timeEl = $('#ostTime');
  const durEl = $('#ostDur');
  const progWrap = $('#ostProgWrap');
  const progEl = $('#ostProg');

  const fmt = (s) => {
    if (!isFinite(s) || s < 0) return '0:00';
    const m = Math.floor(s / 60);
    return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  };

  /* ---------- 列表 ---------- */
  const visible = () => TRACKS.filter((t) => {
    if (cat !== 'all' && t.cat !== cat) return false;
    if (query && !t.title.toLowerCase().includes(query)) return false;
    return true;
  });

  const renderCats = () => {
    const counts = {};
    TRACKS.forEach((t) => { counts[t.cat] = (counts[t.cat] || 0) + 1; });
    catsEl.innerHTML = [
      `<button class="ost__cat ${cat === 'all' ? 'is-on' : ''}" data-cat="all">全部 ${TRACKS.length}</button>`,
      ...CATS.filter((c) => counts[c.id]).map((c) =>
        `<button class="ost__cat ${cat === c.id ? 'is-on' : ''}" data-cat="${c.id}">${c.name} ${counts[c.id]}</button>`),
    ].join('');
  };

  const renderList = () => {
    const items = visible();
    listEl.innerHTML = items.map((t) => {
      const on = t.id === TRACKS[idx]?.id;
      return `<li><button type="button" data-id="${t.id}" class="${on ? 'is-on' : ''}">
        <b>${String(t.id).padStart(3, '0')}</b>
        <span class="t">${t.title}</span>
        ${on ? '<span class="now">▶</span>' : ''}
        <span class="d">${fmt(t.dur)}</span>
      </button></li>`;
    }).join('');
    const cur = listEl.querySelector('.is-on');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  };

  /* ---------- 播放 ---------- */
  const setTrack = (i, autoplay) => {
    idx = (i + TRACKS.length) % TRACKS.length;
    const t = TRACKS[idx];
    audio.src = t.file;
    loaded = idx;
    titleEl.textContent = t.title;
    progEl.style.width = '0%';
    timeEl.textContent = '0:00';
    durEl.textContent = fmt(t.dur);
    renderList();
    saveState();
    if (autoplay) audio.play().catch(() => {});
    if ('mediaSession' in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title,
        artist: 'Mili',
        album: 'ENDER LILIES: Quietus of the Knights OST',
        artwork: DATA.cover ? [{ src: DATA.cover, sizes: '512x512', type: 'image/webp' }] : [],
      });
    }
  };

  const next = (auto) => {
    if (mode === 'one' && auto) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
      return;
    }
    if (mode === 'shuffle') {
      let n = idx;
      while (TRACKS.length > 1 && n === idx) n = Math.floor(Math.random() * TRACKS.length);
      setTrack(n, true);
      return;
    }
    setTrack(idx + 1, auto !== false);
  };

  const prev = () => {
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    setTrack(idx - 1, !audio.paused);
  };

  const sync = () => {
    const playing = !audio.paused;
    playBtn.textContent = playing ? '❚❚' : '▶';
    root.classList.toggle('is-playing', playing);
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    }
  };

  /* ---------- 记忆 ---------- */
  const saveState = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        id: TRACKS[idx]?.id, mode, cat, vol: audio.volume,
      }));
    } catch (e) { /* 忽略 */ }
  };

  const loadState = () => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (s.mode) mode = s.mode;
      if (s.cat) cat = s.cat;
      if (typeof s.vol === 'number') audio.volume = s.vol;
      if (s.id) {
        const i = TRACKS.findIndex((t) => t.id === s.id);
        if (i >= 0) idx = i;
      }
    } catch (e) { /* 忽略 */ }
  };

  /* ---------- 交互 ---------- */
  fab.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    if (open && loaded < 0) setTrack(idx, false);
  });

  $('#ostClose').addEventListener('click', () => {
    panel.hidden = true;
    fab.setAttribute('aria-expanded', 'false');
  });

  playBtn.addEventListener('click', () => {
    if (loaded < 0) { setTrack(idx, true); return; }
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  });

  $('#ostNext').addEventListener('click', () => next(false));
  $('#ostPrev').addEventListener('click', prev);

  listEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-id]');
    if (!btn) return;
    const t = TRACKS.find((x) => x.id === Number(btn.dataset.id));
    if (t) setTrack(TRACKS.indexOf(t), true);
  });

  catsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    cat = b.dataset.cat;
    renderCats();
    renderList();
  });

  modeEl.addEventListener('click', () => {
    mode = mode === 'seq' ? 'shuffle' : mode === 'shuffle' ? 'one' : 'seq';
    modeEl.textContent = mode === 'seq' ? '顺序播放' : mode === 'shuffle' ? '随机播放' : '单曲循环';
    saveState();
  });

  volEl.addEventListener('input', (e) => {
    audio.volume = Number(e.target.value) / 100;
    saveState();
  });

  let seeking = false;
  const seekTo = (clientX) => {
    if (!audio.duration) return;
    const r = progWrap.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    audio.currentTime = p * audio.duration;
    progEl.style.width = `${p * 100}%`;
  };
  progWrap.addEventListener('pointerdown', (e) => { seeking = true; seekTo(e.clientX); });
  window.addEventListener('pointermove', (e) => { if (seeking) seekTo(e.clientX); });
  window.addEventListener('pointerup', () => { seeking = false; });

  let searchTimer = 0;
  $('#ostSearch').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    const v = e.target.value.trim().toLowerCase();
    searchTimer = setTimeout(() => { query = v; renderList(); }, 120);
  });

  audio.addEventListener('timeupdate', () => {
    if (!audio.duration) return;
    progEl.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
    timeEl.textContent = fmt(audio.currentTime);
  });
  audio.addEventListener('loadedmetadata', () => { durEl.textContent = fmt(audio.duration); });
  audio.addEventListener('play', sync);
  audio.addEventListener('pause', sync);
  audio.addEventListener('ended', () => next(true));

  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', () => audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio.pause());
    navigator.mediaSession.setActionHandler('nexttrack', () => next(false));
    navigator.mediaSession.setActionHandler('previoustrack', prev);
  }

  /* ---------- 启动 ---------- */
  loadState();
  volEl.value = String(Math.round(audio.volume * 100));
  modeEl.textContent = mode === 'seq' ? '顺序播放' : mode === 'shuffle' ? '随机播放' : '单曲循环';
  renderCats();
  setTrack(idx, false);
  renderList();
})();

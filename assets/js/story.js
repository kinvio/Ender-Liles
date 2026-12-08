/* ══════════════════════════════════════════════════════════
   story.js —— CG 影像墙 / 设定集摘页 / 结局揭示
   ══════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const BOOK = window.EL_BOOK || [];
  const CG = window.EL_CG || [];

  /* ---------- 设定集摘页（排除影像章节，那部分用真 CG） ---------- */
  const bookStrip = document.getElementById('bookStrip');
  if (bookStrip) {
    bookStrip.innerHTML = ['world', 'art', 'draw']
      .flatMap((k) => BOOK.filter((b) => b.kind === k))
      .map((b) => `
        <figure class="bookitem" data-src="${b.img}" data-cap="${b.title}">
          <img src="${b.img}" alt="${b.title}" loading="lazy">
          <figcaption>${b.title}</figcaption>
        </figure>`)
      .join('');
  }

  /* ---------- CG 影像墙 ---------- */
  const wall = document.getElementById('cgWall');
  const box = document.getElementById('videoBox');
  const video = document.getElementById('vbVideo');
  const vbImg = document.getElementById('vbImg');
  const vbTitle = document.getElementById('vbTitle');
  const vbDesc = document.getElementById('vbDesc');

  const openVideo = (item) => {
    if (!box) return;
    // 有片段就放视频，没有（公开版）就退化成看大图
    const hasClip = !!item.clip;
    if (hasClip) {
      video.hidden = false;
      if (vbImg) vbImg.hidden = true;
      video.src = item.clip;
    } else {
      video.hidden = true;
      if (vbImg) {
        vbImg.hidden = false;
        vbImg.src = item.poster;
        vbImg.alt = item.title;
      }
    }
    vbTitle.textContent = item.title;
    vbDesc.textContent = item.desc || '';
    box.hidden = false;
    document.body.style.overflow = 'hidden';
    if (hasClip) video.play().catch(() => {});
  };

  const closeVideo = () => {
    if (!box || box.hidden) return;
    box.hidden = true;
    video.pause();
    video.removeAttribute('src');
    video.load();
    document.body.style.overflow = '';
  };

  if (wall) {
    wall.innerHTML = CG.map((c, i) => `
      <figure class="cgcard" data-cg="${i}" tabindex="0" role="button" aria-label="播放 ${c.title}">
        <img src="${c.poster}" alt="${c.title}" loading="lazy" width="1280" height="720">
        <span class="cgcard__play" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
        </span>
        <figcaption class="cgcard__t"><b>${c.title}</b><i>${c.desc || ''}</i></figcaption>
      </figure>`).join('');

    wall.addEventListener('click', (e) => {
      const card = e.target.closest('[data-cg]');
      if (card) openVideo(CG[Number(card.dataset.cg)]);
    });
    wall.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('[data-cg]');
      if (!card) return;
      e.preventDefault();
      openVideo(CG[Number(card.dataset.cg)]);
    });
  }

  if (box) {
    document.getElementById('vbClose').addEventListener('click', closeVideo);
    box.addEventListener('click', (e) => { if (e.target === box) closeVideo(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeVideo(); });
  }

  /* ---------- 结局剧透开关 ---------- */
  document.querySelectorAll('[data-ending]').forEach((el) => {
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    const open = () => el.classList.remove('is-locked');
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
  });
})();

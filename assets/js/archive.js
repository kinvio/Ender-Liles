/* ══════════════════════════════════════════════════════════
   archive.js —— 图鉴渲染（灵魂 / 遗物 / 区域 / 敌人）
   ══════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const DATA = window.EL_ARCHIVE;
  const BOSS = window.EL_BOSSES || { bosses: [], roster: [] };
  const grid = document.getElementById('arcGrid');
  if (!DATA || !grid) return;

  const searchInput = document.getElementById('arcSearch');
  const countEl = document.getElementById('arcCount');
  const emptyEl = document.getElementById('arcEmpty');
  const tabs = [...document.querySelectorAll('.tab')];

  const AREA_META = {
    area_church:    ['White Parish',        '故事开始的地方。彩窗仍在滤着没有温度的光。'],
    area_village:   ['Cliff Village',       '悬崖上的村子。英雄归来时，没有人敢抬头看他。'],
    area_forest:    ['Witch\u2019s Forest', '沉进水里的妖精之湖，湖底是魔术协会。'],
    area_cave:      ['Catacombs',           '白巫女与守护者修行的地下墓穴，后来成了坟场。'],
    area_fort:      ['Twin Fortress',       '曾经安全的象征，如今是腐龙的巢。'],
    area_castle:    ['End\u2019s Capital',  '王座还在，王不在。'],
    area_oubllette: ['Oubliette',           '被遗忘的牢狱，石壁上的每一道划痕都是一天。'],
    area_outside:   ['The Frontier',        '雨落不到的边境，风比人先开口。'],
    area_swamp:     ['Forbidden Zone',      '污秽浓度高到要戴面具才能呼吸的禁区。'],
    area_abyss:     ['The Abyss',           '所有答案沉底的地方。'],
  };

  let tab = 'spirits';
  let query = '';

  const counts = {
    spirits: DATA.spirits.length,
    passives: DATA.passives.length,
    areas: DATA.areas.length,
    bosses: BOSS.bosses.length,
  };
  document.querySelectorAll('[data-count]').forEach((el) => {
    el.textContent = String(counts[el.dataset.count] || '');
  });

  const rune = (ch) => `<span aria-hidden="true">${ch}</span>`;
  const RUNES = ['◈', '✧', '❖', '⌘', '✦', '✜', '❋', '⌑'];

  const spiritCard = (s) => `
    <article class="arc-card">
      ${s.boss ? '<span class="arc-card__badge">BOSS</span>' : ''}
      <div class="arc-card__icon">${rune(RUNES[s.name.length % RUNES.length])}</div>
      <div class="arc-card__body">
        <p class="arc-card__meta">${s.boss ? '堕秽英雄 · 灵魂' : '不死之灵'}${s.initial ? ' · 初始' : ''}</p>
        <h3 class="arc-card__name">${s.name}</h3>
        <p class="arc-card__effect">${(s.effect || '').replace(/\n/g, '<br>')}</p>
        ${s.desc ? `<p class="arc-card__desc">${s.desc.replace(/\n/g, '<br>')}</p>` : ''}
      </div>
    </article>`;

  const passiveCard = (p) => `
    <article class="arc-card">
      <div class="arc-card__icon">
        ${p.icon ? `<img src="${p.icon}" alt="${p.name}" loading="lazy">` : rune('◆')}
      </div>
      <div class="arc-card__body">
        <p class="arc-card__meta">遗物${p.slots > 1 ? ` · 占用 ${p.slots} 槽` : ' · 占用 1 槽'}</p>
        <h3 class="arc-card__name">${p.name}</h3>
        <p class="arc-card__effect">${(p.effect || '').replace(/\n/g, '<br>')}</p>
        ${p.desc ? `<p class="arc-card__desc">${p.desc.replace(/\n/g, '<br>')}</p>` : ''}
      </div>
    </article>`;

  const areaCard = (a) => {
    const meta = AREA_META[a.id] || ['', ''];
    return `
      <article class="arc-card">
        <div class="arc-card__icon">${rune('◇')}</div>
        <div class="arc-card__body">
          <p class="arc-card__meta">${meta[0]}</p>
          <h3 class="arc-card__name">${a.name}</h3>
          <p class="arc-card__effect">${meta[1]}</p>
        </div>
      </article>`;
  };

  const match = (obj, fields) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return fields.some((f) => String(obj[f] || '').toLowerCase().includes(q));
  };

  const bossCard = (b) => `
    <article class="bosscard ${b.id === 'e6000' ? 'bosscard--scene' : ''}">
      <div class="bosscard__art">
        ${b.art ? `<img src="${b.art}" alt="${b.name}" loading="lazy">` : '<span class="bosscard__rune">❖</span>'}
      </div>
      <div class="bosscard__body">
        <p class="bosscard__area">${b.area}</p>
        <h3>${b.name}</h3>
        <p>${b.note}</p>
      </div>
    </article>`;

  const bossTab = () => {
    const q = query.toLowerCase();
    const bosses = BOSS.bosses.filter((b) =>
      !q || [b.name, b.area, b.note].join(' ').toLowerCase().includes(q));
    const roster = BOSS.roster.filter((r) =>
      !q || [r.name, r.area, r.note].join(' ').toLowerCase().includes(q));

    const html = `
      <div class="bossgrid">${bosses.map(bossCard).join('')}</div>
      ${roster.length ? `
        <h3 class="roster-head">秽者名录 <span>${roster.length} 位</span></h3>
        <div class="roster">
          ${roster.map((r) => `
            <article class="roster__item">
              <div class="roster__top">
                <p class="roster__name">${r.name}</p>
                <span class="roster__area">${r.area}</span>
              </div>
              <p class="roster__note">${r.note}</p>
            </article>`).join('')}
        </div>` : ''}`;

    grid.innerHTML = html;
    emptyEl.hidden = bosses.length + roster.length > 0;
    countEl.textContent = `堕秽英雄 ${bosses.length}/${BOSS.bosses.length} · 秽者 ${roster.length}/${BOSS.roster.length}`;
  };

  const render = () => {
    grid.className = tab === 'bosses' ? 'arc-wide' : 'arc-grid';

    if (tab === 'bosses') { bossTab(); return; }

    let list = [];
    let html = '';

    if (tab === 'spirits') {
      list = DATA.spirits.filter((s) => match(s, ['name', 'effect', 'desc']));
      html = list.map(spiritCard).join('');
    } else if (tab === 'passives') {
      list = DATA.passives.filter((p) => match(p, ['name', 'effect', 'desc']));
      html = list.map(passiveCard).join('');
    } else {
      list = DATA.areas.filter((a) => {
        if (!query) return true;
        const meta = AREA_META[a.id] || [];
        return [a.name, ...meta].join(' ').toLowerCase().includes(query.toLowerCase());
      });
      html = list.map(areaCard).join('');
    }

    grid.innerHTML = html;
    emptyEl.hidden = list.length > 0;
    countEl.textContent = `显示 ${list.length} / ${counts[tab]} 条`;
  };

  tabs.forEach((t) => {
    t.addEventListener('click', () => {
      tab = t.dataset.tab;
      tabs.forEach((x) => {
        x.classList.toggle('is-on', x === t);
        x.setAttribute('aria-selected', String(x === t));
      });
      render();
    });
  });

  let timer = 0;
  searchInput?.addEventListener('input', (e) => {
    clearTimeout(timer);
    const v = e.target.value.trim();
    timer = setTimeout(() => { query = v; render(); }, 140);
  });

  render();
})();

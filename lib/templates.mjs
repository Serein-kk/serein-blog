/**
 * 页面模板 — Serein Studio (MIT) · © 2026 Serein_kk
 * ------------------------------------------------------------------
 * 主页、个人空间、随笔列表、文章页、项目页和 404 都在这里。
 * 结构、类名和交互约定来自 serein-design-system v2.5：
 * 页面只负责内容与语义，视觉全部交给 assets/serein.css + assets/blog.css。
 */

const STUDIO_COMMENT = '<!-- Serein Studio (MIT) · © 2026 Serein_kk -->';
const THEMES = ['light', 'dark'];

/* --------------------------------------------------------------------------
   基础工具
   -------------------------------------------------------------------------- */

function e(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function musicCover(preset) {
  if (preset === 'pieces') {
    return `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <rect width="120" height="120" fill="#EDE4D2"/>
      <rect x="18" y="18" width="38" height="38" fill="#1C2430"/>
      <rect x="64" y="18" width="38" height="38" fill="#F97316"/>
      <rect x="18" y="64" width="38" height="38" fill="#F97316"/>
      <rect x="64" y="64" width="38" height="38" fill="#1C2430"/>
      <rect x="38" y="38" width="44" height="44" fill="#F8F3E7" stroke="#1C2430" stroke-width="2"/>
    </svg>`;
  }
  if (preset === 'stairs') {
    return `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <rect width="120" height="120" fill="#1C2430"/>
      <circle cx="86" cy="25" r="14" fill="#F97316"/>
      <rect x="0" y="80" width="26" height="40" fill="#EDE4D2"/>
      <rect x="26" y="68" width="26" height="52" fill="#EDE4D2"/>
      <rect x="52" y="56" width="26" height="64" fill="#EDE4D2"/>
      <rect x="78" y="44" width="26" height="76" fill="#EDE4D2"/>
    </svg>`;
  }
  if (preset === 'pool') {
    return `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <rect width="120" height="120" fill="#1C2430"/>
      <circle cx="30" cy="28" r="11" fill="#F97316"/>
      <path d="M0 74c15-9 25 9 40 0s25-9 40 0 25 9 40 0v46H0Z" fill="#EDE4D2"/>
      <path d="M0 90c15-9 25 9 40 0s25-9 40 0 25 9 40 0" fill="none" stroke="#F97316" stroke-width="2"/>
    </svg>`;
  }
  if (preset === 'garden') {
    return `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <rect width="120" height="120" fill="#EDE4D2"/>
      <path d="M18 104V56a42 42 0 0 1 84 0v48" fill="none" stroke="#1C2430" stroke-width="4"/>
      <circle cx="46" cy="47" r="12" fill="#F97316"/>
      <circle cx="76" cy="38" r="8" fill="#F97316"/>
      <rect x="36" y="78" width="48" height="26" fill="#1C2430"/>
      <rect x="54" y="78" width="12" height="26" fill="#EDE4D2"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <rect width="120" height="120" fill="#EDE4D2"/>
    <rect x="18" y="22" width="84" height="76" fill="#F8F3E7" stroke="#1C2430" stroke-width="2"/>
    <rect x="30" y="36" width="42" height="3" fill="#1C2430"/>
    <rect x="30" y="48" width="30" height="3" fill="#1C2430"/>
    <rect x="30" y="60" width="50" height="3" fill="#1C2430"/>
    <circle cx="84" cy="72" r="11" fill="#F97316"/>
    <rect x="30" y="78" width="28" height="3" fill="#1C2430"/>
  </svg>`;
}

/* --------------------------------------------------------------------------
   首页右侧的像素树：固定像素网格生成一次，天气 / 主题只切换 CSS 状态
   -------------------------------------------------------------------------- */

let cachedSpaceTreeArt = '';
let cachedSpaceTreeRoot = null;

function buildSpaceTreeArt(root = '') {
  let seed = 0x71a7e2026 | 0;
  function random() {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const round = (value) => Math.round(value * 10) / 10;

  let rain = '';
  for (let i = 0; i < 26; i++) {
    const x = (7 + ((i * 43) % 173) + (i % 3) * 1.4).toFixed(1);
    const y = -12 - ((i * 7) % 16);
    const h = 8 + (i % 3);
    const delay = (-((i * 0.137) % 1.1)).toFixed(2);
    const duration = (0.85 + (i % 5) * 0.07).toFixed(2);
    rain += `<rect x="${x}" y="${y}" width="2" height="${h}" style="--d:${delay}s;--t:${duration}s"/>`;
  }

  let snow = '';
  for (let i = 0; i < 24; i++) {
    const x = (6 + ((i * 47) % 176)).toFixed(1);
    const y = -10 - ((i * 11) % 30);
    const size = 2 + (i % 2);
    const delay = (-((i * 0.37) % 3.2)).toFixed(2);
    const duration = (3.4 + (i % 5) * 0.45).toFixed(2);
    const drift = 6 + (i % 4) * 3;
    snow += `<rect x="${x}" y="${y}" width="${size}" height="${size}" style="--d:${delay}s;--t:${duration}s;--dx:${drift}px"/>`;
  }

  let motes = '';
  for (let i = 0; i < 12; i++) {
    const x = (18 + ((i * 29) % 150)).toFixed(1);
    const y = (18 + ((i * 53) % 92)).toFixed(1);
    const delay = (-(i * 0.5)).toFixed(1);
    const duration = (4.5 + (i % 4) * 0.8).toFixed(1);
    motes += `<rect x="${x}" y="${y}" width="2" height="2" style="--d:${delay}s;--t:${duration}s"/>`;
  }

  let leavesFall = '';
  for (let i = 0; i < 14; i++) {
    const x = 20 + random() * 152;
    const y = 52 + random() * 96;
    const scale = 0.42 + random() * 0.28;
    const delay = (-random() * 5).toFixed(2);
    const duration = (4.2 + random() * 2.4).toFixed(2);
    const drift = ((random() * 2 - 1) * 22).toFixed(1);
    const tone = ['2', '3', '2', 'accent', '4'][i % 5];
    leavesFall += `<g transform="translate(${round(x)} ${round(y)}) scale(${scale.toFixed(2)})"><use href="#space-leaf" class="tree-leaf-fall tree-leaf-${tone}" style="--d:${delay}s;--t:${duration}s;--dx:${drift}px"/></g>`;
  }

  let pokeLeaves = '';
  for (let i = 0; i < 14; i++) {
    const x = 30 + random() * 132;
    const y = 36 + random() * 104;
    const delay = (i * 0.045).toFixed(2);
    const dx = (i % 2 ? 12 + (i % 4) * 5 : -(12 + (i % 4) * 5)).toFixed(1);
    const dy = (56 + (i % 5) * 12).toFixed(1);
    const rot = i % 2 ? 210 : -190;
    const tone = ['2', '3', 'accent', '2', '4'][i % 5];
    pokeLeaves += `<use href="#space-leaf" x="${round(x)}" y="${round(y)}" class="tree-poke-leaf tree-leaf-${tone}" style="--delay:${delay}s;--dx:${dx}px;--dy:${dy}px;--rot:${rot}deg;--s:.8"/>`;
  }

  const autumnTreePhoto = sitePath(root, 'assets/tree-autumn-tree.png');
  const autumnGroundPhoto = sitePath(root, 'assets/tree-autumn-ground.png');
  const snowTreePhoto = sitePath(root, 'assets/tree-snow-tree.png');
  const snowGroundPhoto = sitePath(root, 'assets/tree-snow-ground.png');

  return `<svg class="space-tree-art" viewBox="0 0 192 236" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false" shape-rendering="crispEdges">
    <defs>
      <g id="space-leaf">
        <rect x="0" y="-4" width="2" height="2"/>
        <rect x="-2" y="-2" width="4" height="2"/>
        <rect x="-4" y="0" width="8" height="2"/>
        <rect x="-2" y="2" width="4" height="2"/>
        <rect x="0" y="4" width="2" height="2"/>
      </g>
    </defs>
    <g class="tree-pull">
      <g class="tree-sway">
        <g class="tree-leaves">
          <image class="tree-photo tree-photo-tree tree-photo-autumn" href="${autumnTreePhoto}" x="0" y="33.88" width="192" height="183.56" preserveAspectRatio="xMidYMax meet"/>
          <image class="tree-photo tree-photo-tree tree-photo-snow" href="${snowTreePhoto}" x="0" y="33.88" width="192" height="183.56" preserveAspectRatio="xMidYMax meet"/>
          <g class="tree-snowcaps"></g>
        </g>
      </g>
    </g>
    <g class="tree-ground-photo" aria-hidden="true">
      <image class="tree-photo tree-photo-ground tree-photo-autumn" href="${autumnGroundPhoto}" x="0" y="217.44" width="192" height="18.56" preserveAspectRatio="xMidYMax meet"/>
      <image class="tree-photo tree-photo-ground tree-photo-snow" href="${snowGroundPhoto}" x="0" y="217.44" width="192" height="18.56" preserveAspectRatio="xMidYMax meet"/>
    </g>
    <g class="tree-weather tree-rain">${rain}</g>
    <g class="tree-weather tree-snow">${snow}</g>
    <g class="tree-weather tree-motes">${motes}</g>
    <g class="tree-weather tree-leaves-fall">${leavesFall}</g>
    <g class="tree-weather tree-fog">
      <rect x="-12" y="92" width="216" height="12" style="--d:-2s;--t:9s"/>
      <rect x="-18" y="150" width="226" height="14" style="--d:-4s;--t:11s"/>
      <rect x="-8" y="200" width="208" height="10" style="--d:-6s;--t:10s"/>
    </g>
    <g class="tree-poke-leaves">${pokeLeaves}</g>
  </svg>`;
}

function spaceTree(root = '') {
  if (!cachedSpaceTreeArt || cachedSpaceTreeRoot !== root) {
    cachedSpaceTreeArt = buildSpaceTreeArt(root);
    cachedSpaceTreeRoot = root;
  }
  return `<div class="space-tree" data-space-tree data-weather="clear" data-day="day" data-wind="calm" aria-hidden="true">${cachedSpaceTreeArt}</div>`;
}

function dateShort(date) {
  return String(date || '').replaceAll('-', '.');
}

function resolveTheme(value) {
  return THEMES.includes(value) ? value : 'light';
}

function chips(tags, limit = Infinity) {
  return (Array.isArray(tags) ? tags : [])
    .slice(0, limit)
    .map((tag, index) =>
      `<span class="chip ${index % 2 === 0 ? 'chip--blue' : 'chip--orange'}">${e(tag)}</span>`
    )
    .join('');
}

function sitePath(root, href) {
  if (!href) return root;
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href)) return href;
  return `${root}${href}`;
}

/* --------------------------------------------------------------------------
   全站外壳
   -------------------------------------------------------------------------- */

function themeToggleButton() {
  return `<button class="theme-toggle" type="button" data-theme-toggle hidden aria-label="切换到暗色主题" title="切换到暗色主题" aria-pressed="false">
          <span class="theme-toggle-icon" aria-hidden="true"></span>
        </button>`;
}

function homeThemePull() {
  return `<button class="theme-pull home-theme-toggle" type="button" data-theme-toggle hidden aria-label="切换到暗色主题" title="切换到暗色主题" aria-pressed="false">
    <svg class="theme-pull-art" viewBox="0 0 64 152" aria-hidden="true" focusable="false">
      <path class="theme-pull-rope" d="M32 3 C32 27 32 48 32 70"/>
      <circle class="theme-pull-anchor" cx="32" cy="3" r="2.4"/>
      <g class="theme-pull-knob" transform="translate(32 70)">
        <circle class="theme-pull-knob-bg" r="15"/>
        <path class="theme-pull-knob-fill" d="M0 -7.5 A7.5 7.5 0 0 0 0 7.5 Z"/>
        <circle class="theme-pull-knob-ring" r="7.5"/>
      </g>
    </svg>
  </button>`;
}

function siteHeader(site, root, activeKey) {
  const nav = Array.isArray(site.nav) ? site.nav : [];
  const navCta = site.navCta || { label: '个人空间', href: 'space.html' };
  const brandHref = activeKey === 'home' ? '#top' : `${root}index.html`;
  const brandIcon = site.brandIcon || 'SK';

  const navLinks = nav
    .map((item) => {
      const current = item.key === activeKey ? ' aria-current="page"' : '';
      return `<a href="${e(sitePath(root, item.href))}" data-nav-key="${e(item.key || '')}"${current}>${e(item.label)}</a>`;
    })
    .join('\n          ');
  const navCtaCurrent = activeKey === 'space' ? ' aria-current="page"' : '';

  return `<header class="topbar">
    <div class="wrap">
      <a class="brand" href="${e(brandHref)}" aria-label="${e(site.title)}，回到主页">
        <span class="brand-icon" aria-hidden="true">${e(brandIcon)}</span>
        <span>${e(site.title)}</span>
      </a>
      <div class="topbar-tools">
        <nav class="nav" id="site-nav" aria-label="主导航">
          ${navLinks}
          <a class="nav-cta" href="${e(sitePath(root, navCta.href))}" data-nav-key="space"${navCtaCurrent}>${e(navCta.label)}</a>
        </nav>
        ${themeToggleButton()}
        <button class="nav-toggle" type="button" data-nav-toggle hidden aria-expanded="false" aria-controls="site-nav" aria-label="打开导航">
          <span data-nav-label>菜单</span>
        </button>
      </div>
    </div>
  </header>`;
}

function siteFooter(site) {
  const year = new Date().getFullYear();
  return `<footer class="footer">
    <div class="wrap">
      <p>© ${year} ${e(site.author || site.title)} · <a href="#top">回到顶部</a></p>
      <p class="footer-meta">SEREIN STUDIO / BLOG</p>
    </div>
  </footer>`;
}

function musicState(site) {
  const music = site.music || {};
  const musicTitle = music.title || '纸页间';
  const musicArtist = music.artist || 'Serein Studio';
  const fallbackPresets = ['paper', 'stairs', 'pool', 'garden'];
  const raw = Array.isArray(music.playlist) ? music.playlist : [];
  const playlist = (raw.length ? raw : [{ title: musicTitle, artist: musicArtist, preset: 'paper' }]).map(
    (item, index) => ({
      title: item?.title || musicTitle,
      artist: item?.artist || musicArtist,
      src: item?.src || '',
      preset: item?.preset || fallbackPresets[index % fallbackPresets.length],
    })
  );
  return { playlist, firstTrack: playlist[0] };
}

function musicListMarkup(site, root) {
  const { playlist } = musicState(site);
  return playlist
    .map(
      (track, index) => `
      <li>
        <button class="music-item${index === 0 ? ' is-active' : ''}" type="button" data-music-track="${index}" data-music-title="${e(track.title)}" data-music-artist="${e(track.artist)}" data-music-preset="${e(track.preset)}" data-music-src="${e(track.src ? sitePath(root, track.src) : '')}"${index === 0 ? ' aria-current="true"' : ''}>
          <span class="music-item-index">${pad2(index + 1)}</span>
          <span class="music-item-cover" aria-hidden="true">${musicCover(track.preset)}</span>
          <span class="music-item-text">
            <span class="music-item-title">${e(track.title)}</span>
            <span class="music-item-artist">${e(track.artist)}</span>
          </span>
        </button>
      </li>`
    )
    .join('');
}

function homeView(site, root, isHome = false) {
  const avatar = site.avatar || 'assets/avatar.svg';
  const headingTag = isHome ? 'h1' : 'span';
  return `<aside class="home-brief" data-home-brief aria-label="当前时间与天气" hidden>
      <div class="home-brief-head">
        <span class="home-brief-label">LOCAL</span>
        <span class="home-brief-date" data-brief-date></span>
      </div>
      <time class="home-brief-time" data-brief-time></time>
      <p class="home-brief-weather">
        <span class="home-brief-icon" data-brief-icon aria-hidden="true"></span>
        <span data-brief-weather>天气加载中</span>
      </p>
    </aside>
    <section class="home-stage" aria-label="${e(site.title)} 的主页">
      <${headingTag} class="sr-only" data-home-heading>${e(site.title)}</${headingTag}>
      <div class="avatar-hub">
        <a class="avatar-link" href="${root}space.html" aria-label="进入 ${e(site.title)} 的个人空间">
          <img class="avatar-photo" src="${root}${e(avatar)}" alt="${e(site.title)} 的头像" width="200" height="200">
        </a>
        <nav class="bubble-menu" aria-label="主页入口">
          <a class="bubble bubble--essay" href="${root}essays/index.html">随笔</a>
          <a class="bubble bubble--projects" href="${root}projects.html">项目</a>
          <a class="bubble bubble--yasu" href="${root}yasu/index.html">雅俗共赏</a>
          <a class="bubble bubble--treehole" href="${root}treehole.html">树洞</a>
          <button class="bubble bubble--add" type="button" data-bubble-add aria-label="添加更多入口" title="之后可在这里添加更多入口">+</button>
        </nav>
        <p class="bubble-hint" data-bubble-hint role="status" aria-live="polite"></p>
      </div>
      ${homeQuote(site.yasuQuotes)}
    </section>
    ${homeQuoteDataScript(site.yasuQuotes)}`;
}

function musicWidget(site) {
  const { playlist, firstTrack } = musicState(site);
  return `<aside class="home-music" data-home-music aria-label="背景音乐（可拖动）" hidden>
      <div class="home-music-head">
        <span class="home-music-label">MUSIC</span>
        <span class="home-music-state" data-music-state>READY</span>
      </div>
      <div class="home-music-body">
        <span class="home-music-cover" data-music-cover aria-hidden="true">${musicCover(firstTrack.preset)}</span>
        <span class="home-music-text">
          <span class="home-music-title" data-music-title>${e(firstTrack.title)}</span>
          <span class="home-music-artist" data-music-artist>${e(firstTrack.artist)}</span>
        </span>
        <button class="home-music-toggle" type="button" data-music-toggle aria-label="播放背景音乐" aria-pressed="false">
          <svg class="home-music-icon home-music-icon--play" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5-9-5.5Z"/></svg>
          <svg class="home-music-icon home-music-icon--pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h3v12H8zM13 6h3v12h-3z"/></svg>
        </button>
      </div>
      <button class="home-music-pick" type="button" data-music-open aria-haspopup="dialog" aria-controls="music-dialog">
        <span class="home-music-count" data-music-count>${pad2(1)} / ${pad2(playlist.length)}</span>
        <span class="home-music-pick-label">选歌
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        </span>
      </button>
    </aside>`;
}

function musicDialog(site, root) {
  const { playlist, firstTrack } = musicState(site);
  return `<dialog class="dialog music-dialog" id="music-dialog" aria-labelledby="music-dialog-title">
    <div class="dialog-inner">
      <div class="dialog-head">
        <div>
          <h2 class="dialog-title" id="music-dialog-title">选一首歌</h2>
          <p class="dialog-desc">选中曲目即可播放，不会自动播放。</p>
        </div>
        <button type="button" class="icon-btn" data-dialog-close aria-label="关闭曲目列表">×</button>
      </div>
      <div class="dialog-body music-dialog-body">
        <div class="music-now">
          <div class="music-now-cover" data-music-now-cover aria-hidden="true">${musicCover(firstTrack.preset)}</div>
          <div class="music-now-text">
            <span class="music-now-kicker">NOW PLAYING</span>
            <h3 class="music-now-title" data-music-now-title>${e(firstTrack.title)}</h3>
            <p class="music-now-artist" data-music-now-artist>${e(firstTrack.artist)}</p>
          </div>
        </div>
        <ol class="music-list" aria-label="曲目">
          ${musicListMarkup(site, root)}
        </ol>
      </div>
      <div class="dialog-foot">
        <button type="button" class="btn" data-dialog-close>关闭</button>
        <button type="button" class="btn btn-primary music-dialog-toggle" data-music-toggle aria-label="播放背景音乐" aria-pressed="false">
          <svg class="music-dialog-icon music-dialog-icon--play" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5-9-5.5Z"/></svg>
          <svg class="music-dialog-icon music-dialog-icon--pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h3v12H8zM13 6h3v12h-3z"/></svg>
          <span data-music-toggle-label>播放</span>
        </button>
      </div>
    </div>
  </dialog>`;
}

function layout({ site, root = '', title = '', description = '', activeKey = '', bare = false, noindex = false, main = '' }) {
  const theme = resolveTheme(site.theme);
  const pageTitle = title ? `${title} · ${site.title}` : site.title;
  const desc = description || site.description || '';
  const themeColor = theme === 'dark' ? '#12161D' : '#F2E9D7';
  const homeClass = bare ? ' class="page-home"' : '';
  const top = `${siteHeader(site, root, activeKey)}
  ${homeThemePull()}`;

  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="${theme}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(pageTitle)}</title>
  <meta name="description" content="${e(desc)}">
  <meta name="author" content="${e(site.author || site.title)}">
  <meta name="color-scheme" content="light dark">
${noindex ? '  <meta name="robots" content="noindex">\n' : ''}  <meta name="theme-color" content="${themeColor}">
  <meta property="og:title" content="${e(pageTitle)}">
  <meta property="og:description" content="${e(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${e(site.title)}">
  <meta property="og:locale" content="zh_CN">
  <link rel="icon" type="image/svg+xml" href="${root}assets/favicon.svg">
  <link rel="stylesheet" href="${root}assets/fonts/fonts.css">
  <link rel="stylesheet" href="${root}assets/serein.css">
  <link rel="stylesheet" href="${root}assets/blog.css">
  <script src="${root}assets/serein.js"></script>
  <script src="${root}assets/blog.js" defer></script>
</head>
<body id="top"${homeClass}>
  ${STUDIO_COMMENT}
  <a class="skip-link" href="#main">跳到正文</a>

  ${top}

  <main id="main">
    <div id="page-view">
${main}
    </div>
    <div id="home-view">
${homeView(site, root, bare)}
    </div>
  </main>

  ${musicWidget(site)}

  ${musicDialog(site, root)}

  ${siteFooter(site)}
</body>
</html>
`;
}

/* --------------------------------------------------------------------------
   小组件
   -------------------------------------------------------------------------- */

function noteItem(root, post, folder = 'essays') {
  return `<a class="note-item" href="${root}${folder}/${e(post.slug)}.html">
      <span class="note-date">${e(dateShort(post.date))}</span>
      <div>
        <h3>${e(post.title)}</h3>
        <p>${e(post.summary)}</p>
      </div>
    </a>`;
}

function projectStatic(project, index) {
  const tags = project.tags?.length ? chips(project.tags, 3) : '';
  const status = project.status
    ? ` <span class="chip project-status">${e(project.status)}</span>`
    : '';
  return `<article class="project project--static" id="${e(project.slug)}">
      <span class="project-index">${pad2(index + 1)}</span>
      <div>
        <span class="project-title">${e(project.name)}${status}</span>
        <span class="project-desc">${e(project.summary)}</span>
      </div>
      <span class="project-tags">${tags}</span>
    </article>`;
}

function articlePager(newer, older) {
  if (!newer && !older) return '';
  const previous = newer
    ? `<a href="${e(newer.slug)}.html"><span>← 更新的一篇</span><strong>${e(newer.title)}</strong></a>`
    : '<span aria-hidden="true"></span>';
  const next = older
    ? `<a class="next" href="${e(older.slug)}.html"><span>更早的一篇 →</span><strong>${e(older.title)}</strong></a>`
    : '<span aria-hidden="true"></span>';
  return `<nav class="pager" aria-label="文章翻页">
          ${previous}
          ${next}
        </nav>`;
}

/* --------------------------------------------------------------------------
   主页
   -------------------------------------------------------------------------- */

export function renderHome({ site, root = '' }) {
  return layout({
    site,
    root,
    title: '',
    description: site.description || '',
    activeKey: 'home',
    bare: true,
    main: '',
  });
}

/* --------------------------------------------------------------------------
   个人空间
   -------------------------------------------------------------------------- */

function contactRow(item, kind = 'social', root = '') {
  const tag = item.tag || (item.label || '').slice(0, 2) || '@';
  const label = item.label || '';
  const value = item.value || '';
  const href = item.href || (kind === 'email' && value ? `mailto:${value}` : '');
  const external = /^https?:\/\//i.test(href);
  const action = item.action || (href ? (href.startsWith('mailto:') ? '写邮件' : '打开') : '复制');

  if (href) {
    return `<a class="contact-row contact-row--link" href="${e(href)}"${external ? ' target="_blank" rel="noopener"' : ''}>
              <span class="contact-tag" aria-hidden="true">${e(tag)}</span>
              <span class="contact-body">
                <span class="contact-name">${e(label)}</span>
                <span class="contact-value">${e(value)}</span>
              </span>
              <span class="contact-action">${e(action)}${external ? ' <span aria-hidden="true">↗</span>' : ''}</span>
            </a>`;
  }

  const copyButton = `<button type="button" class="contact-action" data-copy="${e(value)}" data-copy-label="${e(label)}" aria-label="复制${e(label)}" aria-live="polite" hidden>复制</button>`;
  const qrButton = item.qr
    ? `<button type="button" class="contact-action" data-qr data-qr-src="${e(root + item.qr)}" data-qr-label="${e(label)}" data-qr-value="${e(value)}" data-qr-note="${e(item.qrNote || '')}" aria-label="查看${e(label)}二维码" aria-haspopup="dialog" aria-controls="qr-dialog" hidden>二维码</button>`
    : '';

  return `<div class="contact-row">
              <span class="contact-tag" aria-hidden="true">${e(tag)}</span>
              <span class="contact-body">
                <span class="contact-name">${e(label)}</span>
                <span class="contact-value">${e(value)}</span>
              </span>
              <span class="contact-actions">
                ${qrButton}
                ${copyButton}
              </span>
            </div>`;
}

function contactGroup(id, label, items, kind, root = '') {
  if (!items.length) return '';
  return `<div class="contact-group" role="group" aria-labelledby="${id}">
          <h3 class="contact-group-title" id="${id}">${e(label)}</h3>
          <div class="contact-list">
            ${items.map((item) => contactRow(item, kind, root)).join('\n            ')}
          </div>
        </div>`;
}

export function renderSpace({ site, root = '' }) {
  const space = site.space || {};
  const avatar = site.avatar || 'assets/avatar.svg';
  const meta = Array.isArray(space.meta) ? space.meta : [];
  const paragraphs = Array.isArray(space.paragraphs) && space.paragraphs.length
    ? space.paragraphs
    : [site.description || ''];
  const contacts = space.contacts || {};
  const socialItems = Array.isArray(contacts.social) ? contacts.social : [];
  const emailItems = Array.isArray(contacts.email) ? contacts.email : [];
  const github = contacts.github && contacts.github.href ? contacts.github : null;

  const metaHtml = meta
    .map((row) => {
      const value = row.href
        ? `<a href="${e(row.href)}">${e(row.value || row.href)}</a>`
        : `<span>${e(row.value || '')}</span>`;
      return `<div><span>${e(row.label || '')}</span>${value}</div>`;
    })
    .join('\n            ');

  const socialHtml = contactGroup(
    'space-social-title',
    contacts.socialLabel || '社交账号',
    socialItems,
    'social',
    root
  );
  const emailHtml = contactGroup(
    'space-email-title',
    contacts.emailLabel || '邮箱',
    emailItems,
    'email',
    root
  );
  const githubHtml = github
    ? `<a class="contact-github" href="${e(github.href)}" target="_blank" rel="noopener">
          <span class="contact-github-head">
            <span class="contact-tag" aria-hidden="true">${e(github.tag || 'GH')}</span>
            <span class="contact-github-label">${e(github.label || 'GitHub')}</span>
          </span>
          <span class="contact-github-value">${e(github.value || '')}</span>
          <span class="contact-github-action">${e(github.action || '打开主页')}<span aria-hidden="true"> ↗</span></span>
        </a>`
    : '';
  const sideHtml = emailHtml || githubHtml
    ? `<div class="contact-side">
        ${emailHtml}
        ${githubHtml}
      </div>`
    : '';
  const contactGridClass = socialHtml && sideHtml ? 'contact-grid' : 'contact-grid contact-grid--single';
  const contactSection = socialHtml || sideHtml
    ? `
    <section class="section" aria-labelledby="space-contact-title">
      <div class="wrap">
        <div class="section-head">
          <div>
            <p class="section-index">${e(contacts.index || '02 / CONTACT')}</p>
            <h2 id="space-contact-title">${e(contacts.title || '联系我')}</h2>
          </div>
          <p class="section-note">${e(contacts.note || '账号都在这里，点一下就能复制、打开或扫码。')}</p>
        </div>
        <div class="${contactGridClass}">
          ${socialHtml}
          ${sideHtml}
        </div>
      </div>
    </section>`
    : '';
  const qrDialog = socialItems.some((item) => item.qr)
    ? `
    <dialog class="dialog qr-dialog" id="qr-dialog" aria-labelledby="qr-dialog-title">
      <div class="dialog-inner">
        <div class="dialog-head">
          <h2 class="dialog-title" id="qr-dialog-title" data-qr-title>二维码</h2>
          <button type="button" class="icon-btn" data-dialog-close aria-label="关闭二维码">×</button>
        </div>
        <div class="dialog-body">
          <div class="qr-frame">
            <img data-qr-image alt="" width="640" height="640" decoding="async">
          </div>
          <p class="qr-note" data-qr-note></p>
          <p class="qr-account">
            <span class="qr-account-label" data-qr-label></span>
            <code class="qr-account-value" data-qr-value></code>
          </p>
        </div>
        <div class="dialog-foot">
          <button type="button" class="btn" data-dialog-close>关闭</button>
          <button type="button" class="btn btn-primary" data-copy data-copy-idle="复制账号">复制账号</button>
        </div>
      </div>
    </dialog>`
    : '';

  const main = `
    <header class="article-head space-head">
      <div class="wrap">
        <p class="eyebrow">${e(space.eyebrow || 'PERSONAL SPACE / 个人空间')}</p>
        <div class="space-profile">
          <img class="avatar space-avatar" src="${root}${e(avatar)}" alt="${e(site.title)} 的头像" width="120" height="120">
          <div class="space-copy">
            <h1>${e(space.title || site.title)}</h1>
            <p class="lead">${e(space.lead || site.tagline || '')}</p>
            ${space.status ? `<p class="status">${e(space.status)}</p>` : ''}
          </div>
        </div>
        ${metaHtml ? `<div class="profile-meta space-meta">\n            ${metaHtml}\n        </div>` : ''}
      </div>
      ${spaceTree(root)}
    </header>

    <section class="section section--tint" aria-labelledby="space-about-title">
      <div class="wrap">
        <div class="section-head">
          <div>
            <p class="section-index">${e(space.index || '01 / ABOUT')}</p>
            <h2 id="space-about-title">${e(space.aboutTitle || '关于我')}</h2>
          </div>
          <p class="section-note">${e(space.note || '')}</p>
        </div>
        <div class="about-grid">
          <blockquote class="pull">“${e(space.pull || site.tagline || '')}”</blockquote>
          <div class="prose">
            ${paragraphs.map((paragraph) => `<p>${e(paragraph)}</p>`).join('\n            ')}
          </div>
        </div>
      </div>
    </section>${contactSection}${qrDialog}`;

  return layout({
    site,
    root,
    title: '个人空间',
    description: `${site.title} 的个人空间：${space.lead || site.tagline || site.description || ''}`,
    activeKey: 'space',
    main,
  });
}

/* --------------------------------------------------------------------------
   文章列表（随笔）与文章页
   -------------------------------------------------------------------------- */

const POST_SECTIONS = {
  essays: {
    key: 'essays',
    folder: 'essays',
    pageTitle: '随笔',
    description: (count) =>
      `Serein_kk 的随笔：技术笔记、学习记录和生活里的微光。共 ${count} 篇。`,
    eyebrow: 'ESSAYS / 随笔',
    heading: '想清楚的事，写下来。',
    lead: (count) =>
      `技术笔记、学习记录，还有生活里那些值得记一笔的瞬间。共 ${count} 篇，按时间从新到旧。`,
    empty: '还没有写下的随笔。',
    backLabel: '← 全部随笔',
    articleEyebrow: (minutes) => `ESSAY / ${minutes} MIN READ`,
    ctaTitle: '读到这里了，再去看看别的。',
    ctaText: '文章背后是这些项目和一套自己的设计规范。',
    ctaLinks: (root) => `<a class="btn btn-accent" href="${root}projects.html">看看项目</a>
            <a class="btn" href="${root}index.html">回到主页</a>`,
  },
};

function renderPostIndex({ site, root = '', posts = [], kind = 'essays' }) {
  const section = POST_SECTIONS[kind] || POST_SECTIONS.essays;
  const groups = [];
  for (const post of posts) {
    const year = String(post.date).slice(0, 4);
    let group = groups.find((item) => item.year === year);
    if (!group) {
      group = { year, posts: [] };
      groups.push(group);
    }
    group.posts.push(post);
  }

  const yearSections = groups
    .map(
      (group, index) => `
    <section class="section${index % 2 === 1 ? ' section--tint' : ''}" aria-labelledby="${section.key}-year-${group.year}">
      <div class="wrap">
        <div class="section-head">
          <div>
            <p class="section-index">YEAR / ${group.year}</p>
            <h2 id="${section.key}-year-${group.year}">${group.year} 年</h2>
          </div>
          <p class="section-note">共 ${group.posts.length} 篇</p>
        </div>
        <div class="notes">
      ${group.posts.map((post) => noteItem(root, post, section.folder)).join('\n      ')}
        </div>
      </div>
    </section>`
    )
    .join('\n');

  const emptySection = posts.length
    ? ''
    : `
    <section class="section">
      <div class="wrap">
        <p class="empty-state">${e(section.empty)}</p>
      </div>
    </section>`;

  const ctaTint = groups.length % 2 === 1 ? ' section--tint' : '';

  const main = `
    <header class="article-head">
      <div class="wrap">
        <p class="eyebrow">${e(section.eyebrow)}</p>
        <h1>${e(section.heading)}</h1>
        <p class="lead">${e(section.lead(posts.length))}</p>
        <p class="meta-row">
          <span>共 <strong>${posts.length}</strong> 篇</span>
          ${posts[0] ? `<span>最近更新 <time datetime="${e(posts[0].date)}">${e(dateShort(posts[0].date))}</time></span>` : ''}
        </p>
      </div>
    </header>
${yearSections}${emptySection}

    <section class="section${ctaTint}" aria-labelledby="${section.key}-cta-title">
      <div class="wrap">
        <div class="cta">
          <div>
            <h2 id="${section.key}-cta-title">${e(section.ctaTitle)}</h2>
            <p>${e(section.ctaText)}</p>
          </div>
          <div class="actions">
            ${section.ctaLinks(root)}
          </div>
        </div>
      </div>
    </section>`;

  return layout({
    site,
    root,
    title: section.pageTitle,
    description: section.description(posts.length),
    activeKey: section.key,
    main,
  });
}

function renderPostPage({ site, root = '', post, newer = null, older = null, kind = 'essays' }) {
  const section = POST_SECTIONS[kind] || POST_SECTIONS.essays;
  const allToc = Array.isArray(post.toc) ? post.toc : [];
  const levelTwo = allToc.filter((item) => item.level === 2);
  const toc = levelTwo.length ? levelTwo : allToc;

  const tocHtml = toc.length
    ? `<aside class="article-side">
          <nav class="toc" aria-label="文章目录">
            <p class="eyebrow">CONTENTS</p>
            ${toc
              .map(
                (item, index) =>
                  `<a href="#${e(item.id)}"><span>${pad2(index + 1)}</span>${e(item.text)}</a>`
              )
              .join('\n            ')}
          </nav>
          <a class="back-link" href="${root}${section.folder}/index.html">${e(section.backLabel)}</a>
        </aside>`
    : '';

  const main = `
    <article>
      <header class="article-head">
        <div class="wrap">
          <a class="back-link" href="${root}${section.folder}/index.html">${e(section.backLabel)}</a>
          <p class="eyebrow">${e(section.articleEyebrow(post.readingMinutes))}</p>
          <h1>${e(post.title)}</h1>
          <p class="lead">${e(post.summary)}</p>
          <p class="meta-row">
            <span>作者 <strong>${e(site.author || site.title)}</strong></span>
            <time datetime="${e(post.date)}">${e(dateShort(post.date))}</time>
            ${toc.length ? `<span>共 ${toc.length} 节</span>` : ''}
          </p>
        </div>
      </header>

      <div class="wrap">
        <div class="article-layout${toc.length ? '' : ' no-toc'}">
          ${tocHtml}
          <div class="article-body">
            ${post.html}
            ${post.tags?.length ? `<div class="article-tags">${chips(post.tags)}</div>` : ''}
            ${articlePager(newer, older)}
          </div>
        </div>
      </div>
    </article>`;

  return layout({
    site,
    root,
    title: post.title,
    description: post.summary,
    activeKey: section.key,
    main,
  });
}

export function renderEssaysIndex({ site, root = '', essays = [] }) {
  return renderPostIndex({ site, root, posts: essays, kind: 'essays' });
}

export function renderEssayPage({ site, root = '', essay, newer = null, older = null }) {
  return renderPostPage({ site, root, post: essay, newer, older, kind: 'essays' });
}

/* --------------------------------------------------------------------------
   雅俗共赏：名言与诗词句集
   -------------------------------------------------------------------------- */

function quoteCard(quote, index) {
  const author = quote.author ? `<span class="quote-author">— ${e(quote.author)}</span>` : '';
  const source = quote.source ? `<cite class="quote-work">${e(quote.source)}</cite>` : '';
  return `
      <figure class="quote-card${index === 0 ? ' quote-card--featured' : ''}">
        <div class="quote-top">
          <span class="quote-kind">${e(quote.kind || '句子')}</span>
          <span class="quote-index">${pad2(index + 1)}</span>
        </div>
        <blockquote class="quote-text">${e(quote.text)}</blockquote>
        ${author || source ? `<figcaption class="quote-source">${author}${source}</figcaption>` : ''}
      </figure>`;
}

function quoteSourceHtml(quote) {
  const author = quote.author ? `— ${e(quote.author)}` : '';
  const source = quote.source ? `${e(quote.source)}` : '';
  return `${author}${author && source ? ' ' : ''}${source}`.trim();
}

function homeQuote(quotes) {
  const items = (Array.isArray(quotes) ? quotes : []).filter((quote) => quote && String(quote.text || '').trim());
  if (!items.length) return '';
  const first = items[0];
  const meta = quoteSourceHtml(first);
  return `<figure class="home-quote" data-home-quote>
        <div class="home-quote-stage" data-home-quote-stage>
          <blockquote class="home-quote-text" data-home-quote-text>${e(first.text)}</blockquote>
        </div>
        <figcaption class="home-quote-source" data-home-quote-source${meta ? '' : ' hidden'}>${meta}</figcaption>
      </figure>`;
}

function homeQuoteDataScript(quotes) {
  const items = (Array.isArray(quotes) ? quotes : []).filter((quote) => quote && String(quote.text || '').trim());
  if (!items.length) return '';
  const data = JSON.stringify(items)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return `<script type="application/json" id="yasu-quotes-data">${data}</script>`;
}

export function renderYasu({ site, root = '', quotes = [] }) {
  const items = (Array.isArray(quotes) ? quotes : []).filter((quote) => quote && String(quote.text || '').trim());
  const count = items.length;
  const lead = count
    ? `一些读过的句子，有诗词，也有随口记下的话。共 ${count} 句，随意翻看。`
    : '一些读过的句子，有诗词，也有随口记下的话。';
  const quoteList = count
    ? `<div class="quote-wall">${items.map(quoteCard).join('\n      ')}</div>`
    : '<p class="empty-state">还没有收下的句子。</p>';

  const main = `
    <header class="article-head yasu-head">
      <div class="wrap">
        <p class="eyebrow">YASU / 雅俗共赏</p>
        <h1>雅的俗的，都收在这里。</h1>
        <p class="lead">${e(lead)}</p>
        ${count ? `<p class="meta-row"><span>共 <strong>${count}</strong> 句</span><span>诗词 · 名言</span></p>` : ''}
      </div>
    </header>

    <section class="section" aria-labelledby="yasu-quotes-title">
      <div class="wrap">
        <div class="section-head">
          <div>
            <p class="section-index">SENTENCES / 句集</p>
            <h2 id="yasu-quotes-title">一句一句读。</h2>
          </div>
          <p class="section-note">共 ${count} 句</p>
        </div>
        ${quoteList}
      </div>
    </section>

    <section class="section section--tint" aria-labelledby="yasu-cta-title">
      <div class="wrap">
        <div class="cta">
          <div>
            <h2 id="yasu-cta-title">看完这些，再去别处坐坐。</h2>
            <p>随笔里是认真记下的，项目里是动手做过的。</p>
          </div>
          <div class="actions">
            <a class="btn btn-accent" href="${root}essays/index.html">读读随笔</a>
            <a class="btn" href="${root}projects.html">看看项目</a>
          </div>
        </div>
      </div>
    </section>`;

  return layout({
    site,
    root,
    title: '雅俗共赏',
    description: count
      ? `Serein_kk 的雅俗共赏：一些喜欢的诗词和句子，共 ${count} 句。`
      : 'Serein_kk 的雅俗共赏：一些喜欢的诗词和句子。',
    activeKey: 'yasu',
    main,
  });
}

/* --------------------------------------------------------------------------
   树洞：只有评论区
   -------------------------------------------------------------------------- */

export function renderTreehole({ site, root = '' }) {
  const comments = site.comments && typeof site.comments === 'object' ? site.comments : {};
  const repo = typeof comments.repo === 'string' ? comments.repo.trim() : '';
  const issueTerm = typeof comments.issueTerm === 'string' ? comments.issueTerm.trim() : 'pathname';
  const enabled = comments.provider === 'utterances' && repo;
  const commentsMarkup = enabled
    ? `<div class="comments comments--treehole" data-comments data-comments-repo="${e(repo)}" data-comments-term="${e(issueTerm)}">
          <p class="comments-note" data-comments-note>评论区加载中…</p>
        </div>`
    : '<p class="comments-note">评论区还没有配置。请在 site.config.json 的 comments 中填写仓库地址。</p>';

  const main = `
    <header class="article-head treehole-head">
      <div class="wrap">
        <p class="eyebrow">TREEHOLE / 树洞</p>
        <h1>说点什么吧。</h1>
        <p class="lead">看完博客，有什么想说的，都可以留在这里。</p>
      </div>
    </header>

    <section class="section treehole-section" aria-labelledby="treehole-comments-title">
      <div class="wrap">
        <div class="section-head">
          <div>
            <p class="section-index">COMMENTS / 留言</p>
            <h2 id="treehole-comments-title">评论区</h2>
          </div>
          <p class="section-note">${enabled ? '登录 GitHub 后即可留言' : '暂未开放'}</p>
        </div>
        ${commentsMarkup}
      </div>
    </section>`;

  return layout({
    site,
    root,
    title: '树洞',
    description: 'Serein_kk 的树洞：留下你想说的话。',
    activeKey: 'treehole',
    main,
  });
}

/* --------------------------------------------------------------------------
   项目页
   -------------------------------------------------------------------------- */

export function renderProjects({ site, root = '' }) {
  const projects = Array.isArray(site.projects) ? site.projects : [];
  const cs = site.caseStudy || null;
  const featuredCount = projects.filter((project) => project.featured).length;

  const caseVisual = `<figure class="figure case-visual">
        <svg viewBox="0 0 960 300" role="img" aria-labelledby="case-visual-title">
          <title id="case-visual-title">Serein Studio 的设计变量与页面结构示意</title>
          <rect x="0" y="0" width="960" height="300" rx="20" fill="var(--paper)"/>
          <g>
            <rect x="28" y="28" width="280" height="244" rx="16" fill="var(--surface)" stroke="var(--line)"/>
            <text x="52" y="66" font-family="var(--font-mono)" font-size="12" fill="var(--ink-3)">01 / TOKENS</text>
            <circle cx="68" cy="104" r="14" fill="var(--paper)" stroke="var(--line)"/>
            <circle cx="106" cy="104" r="14" fill="var(--ink)"/>
            <circle cx="144" cy="104" r="14" fill="var(--blue)"/>
            <circle cx="182" cy="104" r="14" fill="var(--orange)"/>
            <text x="52" y="144" font-family="var(--font-mono)" font-size="10" letter-spacing="1" fill="var(--ink-3)">PAPER / INK / BLUE / ORANGE</text>
            <text x="52" y="196" font-family="var(--font-serif)" font-size="34" fill="var(--ink)">Aa</text>
            <text x="52" y="228" font-family="var(--font-sans)" font-size="13" fill="var(--ink-2)">标题衬线，正文无衬线。</text>
          </g>
          <g>
            <rect x="336" y="28" width="280" height="244" rx="16" fill="var(--surface)" stroke="var(--line)"/>
            <text x="360" y="66" font-family="var(--font-mono)" font-size="12" fill="var(--ink-3)">02 / COMPONENTS</text>
            <rect x="360" y="92" width="108" height="34" rx="8" fill="var(--blue)"/>
            <rect x="478" y="92" width="108" height="34" rx="8" fill="var(--orange)"/>
            <rect x="360" y="142" width="226" height="54" rx="12" fill="var(--paper)" stroke="var(--line)"/>
            <circle cx="386" cy="169" r="12" fill="var(--blue-soft)"/>
            <rect x="410" y="160" width="110" height="8" rx="4" fill="var(--line-strong)"/>
            <rect x="410" y="176" width="150" height="6" rx="3" fill="var(--line)"/>
            <rect x="360" y="212" width="226" height="34" rx="8" fill="var(--paper)" stroke="var(--line)"/>
            <text x="376" y="234" font-family="var(--font-mono)" font-size="10" fill="var(--ink-3)">card / chip / button</text>
          </g>
          <g>
            <rect x="644" y="28" width="288" height="244" rx="16" fill="var(--surface)" stroke="var(--line)"/>
            <text x="668" y="66" font-family="var(--font-mono)" font-size="12" fill="var(--ink-3)">03 / PAGES</text>
            <rect x="668" y="90" width="112" height="152" rx="10" fill="var(--paper)" stroke="var(--line)"/>
            <rect x="684" y="106" width="80" height="10" rx="5" fill="var(--ink)"/>
            <rect x="684" y="126" width="56" height="6" rx="3" fill="var(--line)"/>
            <rect x="684" y="142" width="80" height="46" rx="8" fill="var(--blue-soft)"/>
            <rect x="684" y="200" width="80" height="26" rx="6" fill="var(--orange-soft)"/>
            <rect x="792" y="90" width="112" height="152" rx="10" fill="var(--paper)" stroke="var(--line)"/>
            <rect x="808" y="106" width="80" height="8" rx="4" fill="var(--ink)"/>
            <rect x="808" y="124" width="80" height="4" rx="2" fill="var(--line)"/>
            <rect x="808" y="136" width="64" height="4" rx="2" fill="var(--line)"/>
            <rect x="808" y="154" width="80" height="40" rx="6" fill="var(--surface)" stroke="var(--line)"/>
            <rect x="808" y="204" width="48" height="18" rx="5" fill="var(--blue)"/>
          </g>
        </svg>
        <figcaption>品牌色、组件和页面共用同一套变量 —— 结构示意。</figcaption>
      </figure>`;

  const caseSection = cs
    ? `
    <section class="section section--tint" id="case-study" aria-labelledby="case-title">
      <div class="wrap">
        <div class="section-head">
          <div>
            <p class="section-index">CASE STUDY / 详细案例</p>
            <h2 id="case-title">${e(cs.name || '详细案例')}</h2>
          </div>
          <p class="section-note">${e(cs.note || cs.summary || '')}</p>
        </div>
        <div class="article-layout">
          <aside class="article-side">
            <nav class="toc" aria-label="案例目录">
              <p class="eyebrow">CONTENTS</p>
              <a href="#case-background"><span>01</span>背景</a>
              <a href="#case-approach"><span>02</span>做法</a>
              <a href="#case-result"><span>03</span>结果</a>
            </nav>
            <a class="back-link" href="#projects">← 全部项目</a>
          </aside>
          <div class="article-body">
            <p class="lead">${e(cs.summary || '')}</p>
            ${cs.roles?.length ? `<div class="article-tags">${chips(cs.roles)}</div>` : ''}
            ${caseVisual}
            <h2 id="case-background">背景</h2>
            <p>${e(cs.background || '')}</p>
            <h2 id="case-approach">做法</h2>
            <p>${e(cs.approach || '')}</p>
            <h2 id="case-result">结果</h2>
            <p>${e(cs.result || '')}</p>
            ${cs.quote ? `<blockquote><p>${e(cs.quote)}</p></blockquote>\n            <p class="case-quote-note">— ${e(site.author || site.title)}</p>` : ''}
            <nav class="pager" aria-label="翻页">
              <a href="#projects"><span>← 全部项目</span><strong>回到项目清单</strong></a>
              <a class="next" href="${root}essays/index.html"><span>下一篇 →</span><strong>去读随笔</strong></a>
            </nav>
          </div>
        </div>
      </div>
    </section>`
    : '';

  const main = `
    <header class="article-head">
      <div class="wrap">
        <a class="back-link" href="${root}index.html">← 回到主页</a>
        <p class="eyebrow">PROJECTS / 项目</p>
        <h1>做过的东西，都在这里。</h1>
        <p class="lead">从个人博客到算法练习，从画 SVG 到写设计规范。有些很小，有些还在路上，但都是真的做过的事。</p>
        <p class="meta-row">
          <span>共 <strong>${projects.length}</strong> 个项目</span>
          <span>${featuredCount} 个精选</span>
          ${cs ? '<span>1 个详细案例</span>' : ''}
        </p>
      </div>
    </header>

    <section class="section" id="projects" aria-labelledby="projects-title">
      <div class="wrap">
        <div class="section-head">
          <div>
            <p class="section-index">ALL / ${pad2(projects.length)}</p>
            <h2 id="projects-title">项目清单</h2>
          </div>
          <p class="section-note">${cs ? '每个项目留一条说明，Serein Design System 下面有详细案例。' : '每个项目留一条说明。'}</p>
        </div>
        <div class="projects">
          ${projects.map((project, index) => projectStatic(project, index)).join('\n          ')}
        </div>
      </div>
    </section>
${caseSection}`;

  return layout({
    site,
    root,
    title: '项目',
    description: 'Serein_kk 做过的项目：个人博客、算法练习、SVG 绘画、小游戏和一套自己的设计规范。',
    activeKey: 'projects',
    main,
  });
}

/* --------------------------------------------------------------------------
   404
   -------------------------------------------------------------------------- */

export function renderNotFound({ site, root = '' }) {
  const main = `
    <section class="hero hero--solo">
      <div class="wrap">
        <div class="hero-copy">
          <p class="eyebrow reveal">404 / NOT FOUND</p>
          <h1 class="reveal">走错<br><span class="h1-accent">房间了。</span></h1>
          <p class="lead reveal">这个地址没有对应的页面。可能是链接写错了，也可能是页面还没写好。</p>
          <div class="actions reveal">
            <a class="btn btn-primary" href="${root}index.html">回到主页</a>
            <a class="btn" href="${root}essays/index.html">读读随笔</a>
          </div>
        </div>
      </div>
    </section>`;

  return layout({
    site,
    root,
    title: '页面没找到',
    description: '这个地址没有对应的页面。',
    activeKey: '',
    noindex: true,
    main,
  });
}

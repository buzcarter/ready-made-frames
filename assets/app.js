import { FINISHES, FINISH_GROUPS, FINISH_BY_KEY, DEFAULT_FINISH, swatchURL } from './finishes.js';

const app = document.getElementById('app');
const PREFS_KEY = 'rmf.prefs';
const state = { frames: [], filter: 'all', sort: 'number', finish: DEFAULT_FINISH, stageTheme: 'light', gridScroll: 0 };

try {
  const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
  for (const k of ['filter', 'sort', 'finish', 'stageTheme']) if (saved[k]) state[k] = saved[k];
  if (!FINISH_BY_KEY[state.finish]) state.finish = DEFAULT_FINISH;
} catch {}

function savePrefs() {
  try {
    const { filter, sort, finish, stageTheme } = state;
    localStorage.setItem(PREFS_KEY, JSON.stringify({ filter, sort, finish, stageTheme }));
  } catch {}
}

// Per-frame in-plane rotation (quarter turns), remembered so sideways exports stay fixed.
const TURNS_KEY = 'rmf.turns';
function getTurns(id) {
  try {
    return JSON.parse(localStorage.getItem(TURNS_KEY) || '{}')[id] || 0;
  } catch {
    return 0;
  }
}
function setTurns(id, n) {
  try {
    const all = JSON.parse(localStorage.getItem(TURNS_KEY) || '{}');
    if (n) all[id] = n;
    else delete all[id];
    localStorage.setItem(TURNS_KEY, JSON.stringify(all));
  } catch {}
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const title = (f) => f.name || `No. ${f.id}`;
const subtitle = (f) => (f.name ? `No. ${f.id}` : 'Untitled design');
const fmtBytes = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const fmtNum = (n) => n.toLocaleString();

const ICONS = {
  cube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20 7.2v9.6l-8 4.4-8-4.4V7.2z M4 7.2l8 4.4 8-4.4 M12 11.6v9.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  spin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4.5h-4.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  front: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="8.5" y="8.5" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  flip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M8 7 3.5 12 8 17V7zM16 7l4.5 5-4.5 5V7z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  reset: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.34-5.66M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>',
  measure: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15.5 15.5 3 21 8.5 8.5 21zM7 11.5l2 2M10 8.5l2 2M13 5.5l2 2M5.5 14.5l1.2 1.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5h4l1.5-2.5h6l1.5 2.5h4v11h-17z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  theme: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
  ccw: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9.5A8 8 0 1 1 4.6 15M5 4.5v5h5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="9.5" y="9.5" width="6" height="5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  cw: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 9.5A8 8 0 1 0 19.4 15M19 4.5v5h-5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="8.5" y="9.5" width="6" height="5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  collapse: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chevL:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  chevR: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

const PLACEHOLDER = `<div class="placeholder">${ICONS.front}<span>Images coming soon</span></div>`;

// ---------- data ----------
async function init() {
  try {
    const res = await fetch('frames.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    state.frames = (await res.json()).frames || [];
  } catch {
    app.innerHTML = `<section class="notice"><h1>Catalogue unavailable</h1><p>Couldn’t load <code>frames.json</code>. Start the local server with <code>npm start</code>, or run <code>npm run build</code> to write a static manifest.</p></section>`;
    return;
  }
  route();
}

function visibleFrames() {
  const list = state.frames.filter((f) =>
    state.filter === '3d' ? f.models.length : state.filter === 'pending' ? !f.models.length : true,
  );
  const by = {
    number: (a, b) => a.id.localeCompare(b.id),
    name: (a, b) => title(a).localeCompare(title(b)),
    recent: (a, b) => b.updated - a.updated,
  }[state.sort] || ((a, b) => a.id.localeCompare(b.id));
  return list.sort(by);
}

// ---------- routing ----------
let detail = null; // { viewer, cleanup }

function route() {
  if (detail) {
    detail.cleanup();
    detail = null;
  }
  const m = location.hash.match(/^#\/frame\/([^/]+)(?:\/([\w-]+))?/);
  if (m) {
    const frame = state.frames.find((f) => f.id === decodeURIComponent(m[1]));
    if (frame) return renderDetail(frame, m[2]);
  }
  renderGrid();
}

window.addEventListener('hashchange', route);

// ---------- grid ----------
function renderGrid() {
  document.title = 'All Frames — Ready-Made Frames';
  const count3d = state.frames.filter((f) => f.models.length).length;
  const chips = [
    ['all', 'All designs', state.frames.length],
    ['3d', 'With 3D model', count3d],
    ['pending', 'Awaiting model', state.frames.length - count3d],
  ];
  app.innerHTML = `
    <section class="collection">
      <nav class="crumbs" aria-label="Breadcrumb"><span>The Collection</span></nav>
      <div class="collection-head">
        <h1>All Frames</h1>
        <span class="count" data-count></span>
      </div>
      <div class="toolbar">
        <div class="filters" role="group" aria-label="Filter designs">
          ${chips.map(([k, label, n]) => `<button class="chip" data-filter="${k}" aria-pressed="${state.filter === k}">${label}<span class="chip-n">${n}</span></button>`).join('')}
        </div>
        <label class="sort">
          <span>Sort</span>
          <select data-sort>
            <option value="number">Catalogue number</option>
            <option value="name">Name A–Z</option>
            <option value="recent">Recently updated</option>
          </select>
        </label>
      </div>
      <div class="grid" data-grid></div>
    </section>`;
  app.querySelector('[data-sort]').value = state.sort;
  fillGrid();

  app.querySelector('.filters').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter]');
    if (!btn) return;
    state.filter = btn.dataset.filter;
    app.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
    savePrefs();
    fillGrid();
  });
  app.querySelector('[data-sort]').addEventListener('change', (e) => {
    state.sort = e.target.value;
    savePrefs();
    fillGrid();
  });
  requestAnimationFrame(() => window.scrollTo(0, state.gridScroll));
}

function fillGrid() {
  const list = visibleFrames();
  app.querySelector('[data-count]').textContent = `${list.length} ${list.length === 1 ? 'Design' : 'Designs'}`;
  const grid = app.querySelector('[data-grid]');
  grid.innerHTML = list.length
    ? list.map(cardHTML).join('')
    : `<p class="empty">No designs match this filter yet.</p>`;
}

function cardHTML(f) {
  const href = `#/frame/${encodeURIComponent(f.id)}`;
  const [a, b] = f.images;
  const has3d = f.models.length > 0;
  const media = a
    ? `<img class="img-a" src="${a.src}" alt="${esc(title(f))}" loading="lazy" decoding="async">` +
      (b ? `<img class="img-b" src="${b.src}" alt="" loading="lazy" decoding="async">` : '')
    : PLACEHOLDER;
  const woods = FINISHES.filter((x) => x.group === 'Wood').slice(0, 6);
  const swatches = has3d
    ? `<div class="card-swatches">${woods
        .map((w) => `<a class="dot" href="${href}/${w.key}" title="${esc(w.name)}" aria-label="${esc(title(f))} in ${esc(w.name)}" style="background-image:url(${swatchURL(w.key)})" data-swatch="${w.key}"></a>`)
        .join('')}<span class="more">+${FINISHES.length - woods.length}</span></div>`
    : `<div class="card-swatches"></div>`;
  const note = has3d
    ? `${f.models.length > 1 ? `${f.models.length} STL variants` : 'STL file'} · ${FINISHES.length} finishes`
    : 'Model coming soon';
  return `
    <article class="card${b ? ' has-alt' : ''}">
      <a class="card-media" href="${href}" tabindex="-1" aria-hidden="true">
        ${media}
        ${has3d ? `<span class="tag">${ICONS.cube}3D Model</span>` : ''}
        <span class="card-cta">${has3d ? '+ View in 3D' : '+ View details'}</span>
      </a>
      ${swatches}
      <a class="card-text" href="${href}">
        <h2 class="card-title">${esc(title(f))}</h2>
        <p class="card-no">${esc(subtitle(f))}</p>
      </a>
      <p class="card-note${has3d ? ' is-ready' : ''}">${note}</p>
    </article>`;
}

// Remember grid scroll + hover-swatch preview on cards.
app.addEventListener('click', (e) => {
  if (e.target.closest('.grid a')) state.gridScroll = window.scrollY;
});

// ---------- detail ----------
async function loadViewerModule() {
  return import('./viewer.js');
}

function renderDetail(f, finishKey) {
  window.scrollTo(0, 0);
  document.title = `${title(f)} — Ready-Made Frames`;
  if (finishKey && FINISH_BY_KEY[finishKey]) {
    state.finish = finishKey;
    savePrefs();
  }
  const ctx = {
    finish: state.finish,
    model: f.models[0] || null,
    view: f.models.length ? { k: '3d' } : { k: 'img', i: 0 },
    viewer: null,
    starting: null,
    dead: false,
  };
  const list = visibleFrames().some((x) => x.id === f.id) ? visibleFrames() : [...state.frames];
  const idx = list.findIndex((x) => x.id === f.id);
  const prev = list[(idx - 1 + list.length) % list.length];
  const next = list[(idx + 1) % list.length];
  const has3d = f.models.length > 0;

  const thumbs = [
    ...(has3d ? [`<button class="thumb thumb-3d" data-view="3d" aria-label="3D view">${ICONS.cube}<span>3D</span></button>`] : []),
    ...f.images.map((img, i) => `<button class="thumb" data-view="${i}" aria-label="Image ${i + 1}${img.caption ? `: ${esc(img.caption)}` : ''}"><img src="${img.src}" alt="" loading="lazy"></button>`),
  ].join('');

  const finishGroups = FINISH_GROUPS.map((g) => {
    const items = FINISHES.filter((x) => x.group === g);
    return `<div class="finish-group">
      <p class="finish-group-name">${g}</p>
      <div class="swatches">${items
        .map((x) => `<button class="swatch" data-finish="${x.key}" aria-pressed="${x.key === ctx.finish}" aria-label="${esc(x.name)}" title="${esc(x.name)}" style="background-image:url(${swatchURL(x.key)})"></button>`)
        .join('')}</div>
    </div>`;
  }).join('');

  app.innerHTML = `
    <section class="pdp">
      <div class="pdp-bar">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">The Collection</a><span aria-hidden="true">/</span><a href="#/">All Frames</a><span aria-hidden="true">/</span><span aria-current="page">No. ${esc(f.id)}</span></nav>
        ${list.length > 1 ? `<div class="pager">
          <a href="#/frame/${encodeURIComponent(prev.id)}" aria-label="Previous design">${ICONS.chevL}<span>${esc(title(prev))}</span></a>
          <a href="#/frame/${encodeURIComponent(next.id)}" aria-label="Next design"><span>${esc(title(next))}</span>${ICONS.chevR}</a>
        </div>` : ''}
      </div>
      <div class="pdp-grid">
        <div class="gallery">
          <div class="thumbs" role="tablist" aria-label="Views">${thumbs}</div>
          <div class="stage" data-mode="${ctx.view.k}" data-theme="${state.stageTheme}">
            <img class="stage-img" alt="">
            ${!has3d && !f.images.length ? PLACEHOLDER : ''}
            ${has3d ? `
            <div class="stage-3d">
              <div class="viewer-host"></div>
              <p class="viewer-hint">Drag to rotate · Scroll to zoom</p>
              <p class="viewer-finish" data-finish-label>${esc(FINISH_BY_KEY[ctx.finish].name)}</p>
              <p class="viewer-measure" data-measure-readout hidden></p>
              <div class="viewer-progress" hidden><div class="bar"><span></span></div><p>Loading model</p></div>
              <div class="viewer-error" hidden></div>
              <div class="viewer-tools" role="toolbar" aria-label="Viewer tools">
                <button data-tool="spin" aria-pressed="true" title="Auto-rotate">${ICONS.spin}<span>Spin</span></button>
                <button data-tool="front" title="Face-on view">${ICONS.front}<span>Front</span></button>
                <button data-tool="reset" title="Reset view">${ICONS.reset}<span>Reset</span></button>
                <span class="tool-sep" aria-hidden="true"></span>
                <button data-tool="ccw" title="Rotate frame 90° counter-clockwise">${ICONS.ccw}<span>CCW</span></button>
                <button data-tool="cw" title="Rotate frame 90° clockwise">${ICONS.cw}<span>CW</span></button>
                <button data-tool="flip" title="Turn around">${ICONS.flip}<span>Flip</span></button>
                <span class="tool-sep" aria-hidden="true"></span>
                <button data-tool="measure" aria-pressed="false" title="Measure: click two points">${ICONS.measure}<span>Measure</span></button>
                <button data-tool="snap" title="Save a PNG of this view">${ICONS.camera}<span>Snapshot</span></button>
                <button data-tool="theme" title="Light / dark backdrop">${ICONS.theme}<span>Backdrop</span></button>
                <button data-tool="fullscreen" aria-pressed="false" title="Full screen (F)">${ICONS.expand}<span>Full</span></button>
              </div>
            </div>` : ''}
          </div>
        </div>

        <aside class="info">
          <p class="eyebrow">Frame No. ${esc(f.id)}</p>
          <h1 class="pdp-title">${esc(title(f))}</h1>
          ${f.description ? `<p class="lede">${esc(f.description)}</p>` : ''}
          ${has3d ? `
          <div class="option">
            <p class="option-label">Finish: <strong data-finish-name>${esc(FINISH_BY_KEY[ctx.finish].name)}</strong></p>
            ${finishGroups}
          </div>
          ${f.models.length > 1 ? `
          <div class="option">
            <p class="option-label">Model: <strong data-model-name>${esc(ctx.model.label)}</strong></p>
            <div class="variants">${f.models.map((m, i) => `<button class="variant" data-model="${i}" aria-pressed="${i === 0}">${esc(m.label)}</button>`).join('')}</div>
          </div>` : ''}
          <a class="btn btn-primary" data-download href="${ctx.model.src}" download="${esc(ctx.model.file)}">${ICONS.download}Download STL <span class="btn-meta" data-download-size>${fmtBytes(ctx.model.bytes)}</span></a>
          ` : `
          <div class="pending-note">
            <p class="option-label">3D model coming soon</p>
            <p>Add an STL to <code>models/</code> named <code>${esc(f.id)}.stl</code> or <code>${esc(f.id)}-variant.stl</code> and refresh.</p>
          </div>`}

          <dl class="specs">
            <div><dt>Overall size</dt><dd data-spec="dims">${has3d ? '—' : 'Pending model'}</dd></div>
            ${has3d ? `<div><dt>Depth</dt><dd data-spec="depth">—</dd></div>
            <div><dt>Triangles</dt><dd data-spec="tris">—</dd></div>
            <div><dt>File</dt><dd data-spec="file">${esc(ctx.model.file)}</dd></div>` : ''}
            <div><dt>Photographs</dt><dd>${f.images.length}</dd></div>
          </dl>
          <p class="fineprint">Dimensions are read from the STL and assume millimetres.</p>
        </aside>
      </div>
    </section>`;

  const root = app.querySelector('.pdp');
  const stage = root.querySelector('.stage');
  const stageImg = root.querySelector('.stage-img');
  const $ = (s) => root.querySelector(s);

  function setView(v) {
    ctx.view = v;
    root.querySelectorAll('.thumb').forEach((t) => {
      const on = v.k === '3d' ? t.dataset.view === '3d' : t.dataset.view === String(v.i);
      t.setAttribute('aria-selected', on);
    });
    if (v.k === 'img') {
      const img = f.images[v.i];
      if (img) {
        stageImg.src = img.src;
        stageImg.alt = `${title(f)}${img.caption ? ` — ${img.caption}` : ''}`;
      }
      stage.dataset.mode = 'img';
    } else {
      stage.dataset.mode = '3d';
      start3D();
    }
  }

  async function start3D() {
    if (ctx.viewer || ctx.starting) return ctx.starting;
    ctx.starting = (async () => {
      try {
        const { FrameViewer } = await loadViewerModule();
        if (ctx.dead) return;
        ctx.viewer = new FrameViewer($('.viewer-host'), {
          onInteract: () => $('[data-tool="spin"]').setAttribute('aria-pressed', 'false'),
          onMeasure: (d) => showMeasure(d),
        });
        ctx.viewer.setFinish(ctx.finish);
        ctx.viewer.setTheme(state.stageTheme);
        ctx.viewer.setQuarterTurns(getTurns(f.id));
        await loadModel();
      } catch (err) {
        showError(`The 3D viewer couldn’t start (${err.message || err}).`);
      } finally {
        ctx.starting = null;
      }
    })();
    return ctx.starting;
  }

  let fmtLength = (mm) => `${mm.toFixed(1)} mm`;
  loadViewerModule().then((m) => (fmtLength = m.formatLength)).catch(() => {});

  async function loadModel() {
    if (!ctx.viewer) return;
    const prog = $('.viewer-progress');
    const bar = prog.querySelector('.bar span');
    $('.viewer-error').hidden = true;
    prog.hidden = false;
    bar.style.width = '0%';
    try {
      const stats = await ctx.viewer.load(ctx.model.src, (p) => (bar.style.width = `${Math.round(p * 100)}%`));
      if (!stats || ctx.dead) return;
      showStats(stats);
    } catch (err) {
      showError(`Couldn’t load ${ctx.model.file}. ${err.message || ''}`);
    } finally {
      prog.hidden = true;
    }
  }

  function showStats(stats) {
    const mm = (n) => `${n.toFixed(1)}`;
    $('[data-spec="dims"]').textContent = `${mm(stats.width)} × ${mm(stats.height)} mm`;
    $('[data-spec="depth"]').textContent = `${mm(stats.depth)} mm`;
    $('[data-spec="tris"]').textContent = fmtNum(stats.triangles);
  }

  // Real fullscreen where allowed; otherwise (e.g. iPhone Safari) expand the stage to fill the window.
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  const isExpanded = () => stage.classList.contains('is-expanded');
  function setExpanded(on) {
    stage.classList.toggle('is-expanded', on);
    document.documentElement.classList.toggle('stage-expanded', on);
    onFsChange();
  }
  async function toggleFullscreen() {
    if (fsElement()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    if (isExpanded()) return setExpanded(false);
    const req = stage.requestFullscreen || stage.webkitRequestFullscreen;
    try {
      if (!req) throw new Error('unsupported');
      await req.call(stage);
    } catch {
      setExpanded(true);
    }
  }
  function onFsChange() {
    const btn = $('[data-tool="fullscreen"]');
    if (!btn) return;
    const on = fsElement() === stage || isExpanded();
    btn.setAttribute('aria-pressed', on);
    btn.innerHTML = `${on ? ICONS.collapse : ICONS.expand}<span>${on ? 'Exit' : 'Full'}</span>`;
  }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  function showError(msg) {
    const el = $('.viewer-error');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
  }

  function showMeasure(d) {
    const el = $('[data-measure-readout]');
    if (!el) return;
    const on = $('[data-tool="measure"]').getAttribute('aria-pressed') === 'true';
    el.hidden = !on;
    el.textContent = d == null ? 'Click two points on the frame' : `Distance ${fmtLength(d)}`;
  }

  function setFinish(key) {
    ctx.finish = state.finish = key;
    savePrefs();
    root.querySelectorAll('[data-finish]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.finish === key));
    const name = FINISH_BY_KEY[key].name;
    $('[data-finish-name]').textContent = name;
    $('[data-finish-label]').textContent = name;
    history.replaceState(null, '', `#/frame/${encodeURIComponent(f.id)}/${key}`);
    if (ctx.view.k !== '3d') setView({ k: '3d' });
    ctx.viewer?.setFinish(key);
  }

  root.addEventListener('click', (e) => {
    const thumb = e.target.closest('.thumb');
    if (thumb) return setView(thumb.dataset.view === '3d' ? { k: '3d' } : { k: 'img', i: Number(thumb.dataset.view) });

    const sw = e.target.closest('[data-finish]');
    if (sw) return setFinish(sw.dataset.finish);

    const variant = e.target.closest('[data-model]');
    if (variant) {
      ctx.model = f.models[Number(variant.dataset.model)];
      root.querySelectorAll('[data-model]').forEach((b) => b.setAttribute('aria-pressed', b === variant));
      $('[data-model-name]').textContent = ctx.model.label;
      const dl = $('[data-download]');
      dl.href = ctx.model.src;
      dl.download = ctx.model.file;
      $('[data-download-size]').textContent = fmtBytes(ctx.model.bytes);
      $('[data-spec="file"]').textContent = ctx.model.file;
      if (ctx.view.k !== '3d') setView({ k: '3d' });
      return loadModel();
    }

    const tool = e.target.closest('[data-tool]');
    if (tool && ctx.viewer) {
      const v = ctx.viewer;
      const toggle = () => {
        const on = tool.getAttribute('aria-pressed') !== 'true';
        tool.setAttribute('aria-pressed', on);
        return on;
      };
      switch (tool.dataset.tool) {
        case 'spin':
          v.setAutoRotate(toggle());
          break;
        case 'front':
          v.viewFront();
          $('[data-tool="spin"]').setAttribute('aria-pressed', 'false');
          break;
        case 'flip':
          v.flip();
          break;
        case 'ccw':
        case 'cw': {
          const stats = v.rotate90(tool.dataset.tool === 'ccw' ? 1 : -1);
          setTurns(f.id, v.quarterTurns);
          if (stats) showStats(stats);
          break;
        }
        case 'fullscreen':
          toggleFullscreen();
          break;
        case 'reset':
          v.resetView();
          break;
        case 'measure': {
          const on = toggle();
          v.setMeasuring(on);
          if (on) $('[data-tool="spin"]').setAttribute('aria-pressed', 'false');
          showMeasure(null);
          break;
        }
        case 'snap': {
          const a = document.createElement('a');
          a.href = v.snapshot();
          a.download = `${f.id}-${ctx.finish}.png`;
          a.click();
          break;
        }
        case 'theme':
          state.stageTheme = state.stageTheme === 'dark' ? 'light' : 'dark';
          stage.dataset.theme = state.stageTheme;
          v.setTheme(state.stageTheme);
          savePrefs();
          break;
      }
    }
  });

  const onKey = (e) => {
    if (e.target.closest('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (ctx.viewer && ctx.view.k === '3d') {
      if (e.key === 'f' || e.key === 'F') return toggleFullscreen();
      if (e.key === '[' || e.key === ']') return $(`[data-tool="${e.key === '[' ? 'ccw' : 'cw'}"]`).click();
    }
    if (e.key === 'Escape') {
      if (fsElement()) return;
      if (isExpanded()) return setExpanded(false);
      if (ctx.viewer && $('[data-tool="measure"]')?.getAttribute('aria-pressed') === 'true') {
        $('[data-tool="measure"]').click();
      } else location.hash = '#/';
    }
  };
  document.addEventListener('keydown', onKey);

  detail = {
    cleanup() {
      ctx.dead = true;
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      if (fsElement()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      document.documentElement.classList.remove('stage-expanded');
      ctx.viewer?.dispose();
      ctx.viewer = null;
    },
  };

  setView(ctx.view);
}

init();

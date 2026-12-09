/*
  Specchio impostazioni: mostra il pannello impostazioni vero della radio (DOM + CSS radio)
  e rimanda al telecomando ogni tocco/gesto, che la radio riesegue sugli stessi elementi.
*/
const root = document.getElementById('mirrorRoot');
const waitEl = document.getElementById('mirrorWait');
const ua = navigator.userAgent || '';
const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
document.documentElement.classList.add(isIOS ? 'is-ios' : 'is-android');

let bay = null;
let chainKey = '';
let lastHtml = '';
let pending = null;
const parser = new DOMParser();
const pointers = new Map();
let nextPid = 0;
let moveRaf = 0;

function post(ev) {
  try { window.parent.postMessage({ type: 'mirror_input', ev }, location.origin); } catch (e) { /* ignore */ }
}

function buildChain(chain) {
  root.textContent = '';
  let parent = root;
  for (const c of chain) {
    const el = document.createElement(/^[a-z][a-z0-9-]*$/.test(c.tag) ? c.tag : 'div');
    if (c.id) el.id = c.id;
    if (c.cls) el.className = c.cls;
    if (c.theme) el.dataset.bgTheme = c.theme;
    el.setAttribute('data-mirror-chain', '');
    parent.appendChild(el);
    parent = el;
  }
  return parent;
}

function syncChainClasses(chain) {
  let el = root.firstElementChild;
  for (const c of chain) {
    if (!el) return;
    if (el.className !== (c.cls || '')) el.className = c.cls || '';
    if (c.theme) el.dataset.bgTheme = c.theme;
    else delete el.dataset.bgTheme;
    el = el.firstElementChild?.hasAttribute('data-mirror-chain') ? el.firstElementChild : null;
  }
}

function syncAttributes(dst, src) {
  for (const a of [...dst.attributes]) {
    if (!src.hasAttribute(a.name)) dst.removeAttribute(a.name);
  }
  for (const a of [...src.attributes]) {
    if (dst.getAttribute(a.name) !== a.value) dst.setAttribute(a.name, a.value);
  }
  if (dst.tagName === 'INPUT') {
    if (dst.type === 'checkbox' || dst.type === 'radio') dst.checked = src.hasAttribute('checked');
    else if (dst !== document.activeElement && dst.value !== (src.getAttribute('value') ?? '')) dst.value = src.getAttribute('value') ?? '';
  } else if (dst.tagName === 'OPTION') {
    dst.selected = src.hasAttribute('selected');
  } else if (dst.tagName === 'TEXTAREA' && dst !== document.activeElement) {
    dst.value = src.textContent;
  }
}

/* Aggiorna senza ricreare i nodi: il gesto in corso resta agganciato al suo elemento */
function morph(dst, src) {
  if (dst.nodeType !== src.nodeType || dst.nodeName !== src.nodeName) {
    const fresh = document.importNode(src, true);
    dst.replaceWith(fresh);
    return fresh;
  }
  if (dst.nodeType === Node.TEXT_NODE || dst.nodeType === Node.COMMENT_NODE) {
    if (dst.nodeValue !== src.nodeValue) dst.nodeValue = src.nodeValue;
    return dst;
  }
  if (dst.nodeType !== Node.ELEMENT_NODE) return dst;
  syncAttributes(dst, src);
  const srcKids = [...src.childNodes];
  let dstKids = [...dst.childNodes];
  for (let i = 0; i < srcKids.length; i++) {
    if (dstKids[i]) morph(dstKids[i], srcKids[i]);
    else dst.appendChild(document.importNode(srcKids[i], true));
  }
  dstKids = [...dst.childNodes];
  for (let i = dstKids.length - 1; i >= srcKids.length; i--) dstKids[i].remove();
  return dst;
}

let baseH = 0;

function fitToPhone() {
  const st = document.documentElement.style;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!baseH || !vw || !vh) {
    st.removeProperty('--mirror-w');
    st.removeProperty('--mirror-h');
    st.removeProperty('--mirror-s');
    return;
  }
  const s = vh / baseH;
  st.setProperty('--mirror-s', String(s));
  st.setProperty('--mirror-h', `${baseH}px`);
  st.setProperty('--mirror-w', `${vw / s}px`);
}
window.addEventListener('resize', fitToPhone);

/* Geometria nicchia (inline !important) non deve restringere il pannello sul telefono */
function scrubBayChrome(el) {
  if (!el) return;
  el.classList.remove('has-custom-rect', 'is-screen-frozen');
  el.removeAttribute('style');
}

function render(d) {
  if (!d || typeof d.html !== 'string') return;
  const h = Number(d.size?.h) || 0;
  /* Misura fissata sulla grandezza della laccata: uno sfondo più piccolo non la rimpicciolisce. */
  if (h > 60 && h > baseH + 1) {
    baseH = h;
    fitToPhone();
  }
  const chain = Array.isArray(d.chain) ? d.chain : [];
  const key = chain.map((c) => `${c.tag}#${c.id}`).join('>');
  const doc = parser.parseFromString(d.html, 'text/html');
  const srcBay = doc.body.firstElementChild;
  if (!srcBay) return;
  scrubBayChrome(srcBay);
  if (!bay || key !== chainKey) {
    chainKey = key;
    const host = buildChain(chain);
    bay = document.importNode(srcBay, true);
    scrubBayChrome(bay);
    host.appendChild(bay);
  } else {
    syncChainClasses(chain);
    if (d.html !== lastHtml) bay = morph(bay, srcBay);
    scrubBayChrome(bay);
  }
  lastHtml = d.html;
  waitEl?.remove();
}

window.addEventListener('message', (e) => {
  if (e.origin !== location.origin) return;
  const d = e.data;
  if (!d || d.type !== 'settings_dom') return;
  const active = document.activeElement;
  if (drag || snapLock || expectId || pointers.size) {
    heldDom = d;
    if (expectId && !drag && !snapLock && !pointers.size && domHasPage(d, expectId)) {
      expectId = '';
      window.clearTimeout(expectTimer);
      heldDom = null;
      render(d);
    }
    return;
  }
  if (active && bay?.contains(active) && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName) && !pointers.size) {
    pending = d;
    return;
  }
  render(d);
  const shown = currentPage();
  if (swipePage && shown !== swipePage) {
    trail = false;
    swipePage = '';
  }
});

document.addEventListener('focusout', () => {
  if (!pending) return;
  const d = pending;
  pending = null;
  window.setTimeout(() => render(d), 0);
});

function locate(target) {
  const path = [];
  let el = target;
  while (el && el !== bay && !el.id) {
    const parent = el.parentElement;
    if (!parent) break;
    path.unshift([...parent.children].indexOf(el));
    el = parent;
  }
  return { id: el?.id || '', path };
}

/*
  Lo swipe segue il dito subito, sulle pagine già presenti. La radio riceve il gesto solo al rilascio,
  così il pannello non arriva a scatti da rete.
*/
const PAGES = {
  home: 'monitorSettingsBody',
  home2: 'monitorHome2Body',
  radios: 'monitorRadiosBody',
  editDisplay: 'monitorEditDisplayPane',
  animation: 'monitorAnimationPane',
  sounds: 'monitorUiFxPane',
  user: 'monitorNameEditor',
  alarm: 'monitorAlarmEditor',
  stations: 'monitorStationsPane',
  standby: 'monitorStandbyEditor',
  standbyMins: 'monitorStandbyMinsPane',
  clock: 'monitorClockPane',
  bg: 'monitorBgPane'
};
const PAGE_OF = Object.fromEntries(Object.entries(PAGES).map(([k, id]) => [id, k]));
const CHAIN = ['home', 'user', 'alarm', 'stations', 'standby', 'clock', 'bg'];
const SKIP_SWIPE = '.alarm-wheel, #alarmWheels, #uiFxVolSlider, #sysVolSlider, .ui-fx-slider, .ui-fx-step-btn, .ui-fx-step-row, .ui-fx-track, .ui-fx-block, input, select, textarea';
let trail = false;
let swipePage = '';
let drag = null;
let snapLock = false;
let expectId = '';
let heldDom = null;
let expectTimer = 0;

function currentPage() {
  const on = bay?.querySelector('.settings-page.is-on');
  return PAGE_OF[on?.id] || 'home';
}

function neighbor(dir) {
  const page = currentPage();
  const forward = dir === 'forward';
  if (page === 'radios' || page === 'editDisplay' || page === 'animation' || page === 'sounds') {
    return forward ? null : 'home2';
  }
  if (page === 'standbyMins') return forward ? null : 'standby';
  if (page === 'home2') return null;
  if (forward) {
    const i = CHAIN.indexOf(page);
    if (i < 0 || i >= CHAIN.length - 1) return null;
    return CHAIN[i + 1];
  }
  if (page === 'home') return null;
  if (trail) {
    const i = CHAIN.indexOf(page);
    if (i > 0) return CHAIN[i - 1];
  }
  return 'home';
}

function neighborY(dir) {
  const page = currentPage();
  if (dir === 'forward' && page === 'home') return 'home2';
  if (dir === 'back' && page === 'home2') return 'home';
  return null;
}

function beginDrag(dir, axis) {
  const next = axis === 'y' ? neighborY(dir) : neighbor(dir);
  const panel = document.getElementById('monitorSettings');
  const from = document.getElementById(PAGES[currentPage()]);
  const to = next ? document.getElementById(PAGES[next]) : null;
  if (!panel || !from || !to) return null;
  panel.classList.add('is-finger-drag');
  to.classList.add('is-drag-peek');
  from.style.transition = 'none';
  to.style.transition = 'none';
  from.style.transform = 'translate3d(0,0,0)';
  to.style.transform = axis === 'y'
    ? (dir === 'forward' ? 'translate3d(0,100%,0)' : 'translate3d(0,-100%,0)')
    : (dir === 'forward' ? 'translate3d(100%,0,0)' : 'translate3d(-100%,0,0)');
  const rect = from.getBoundingClientRect();
  return {
    panel,
    from,
    to,
    dir,
    axis,
    next,
    dx: 0,
    dy: 0,
    vx: 0,
    width: rect.width || 1,
    height: rect.height || 1,
    lastX: 0,
    lastY: 0,
    lastT: 0
  };
}

function applyDrag() {
  if (!drag) return;
  if (drag.axis === 'y') {
    const t = Math.max(-1, Math.min(1, drag.dy / drag.height));
    const clamped = drag.dir === 'forward' ? Math.max(-1, Math.min(0, t)) : Math.max(0, Math.min(1, t));
    drag.from.style.transform = `translate3d(0,${clamped * 100}%,0)`;
    drag.to.style.transform = drag.dir === 'forward'
      ? `translate3d(0,${(1 + clamped) * 100}%,0)`
      : `translate3d(0,${(-1 + clamped) * 100}%,0)`;
    return;
  }
  const t = drag.dx / drag.width;
  const clamped = drag.dir === 'forward' ? Math.max(-1, Math.min(0, t)) : Math.max(0, Math.min(1, t));
  drag.from.style.transform = `translate3d(${clamped * 100}%,0,0)`;
  drag.to.style.transform = drag.dir === 'forward'
    ? `translate3d(${(1 + clamped) * 100}%,0,0)`
    : `translate3d(${(-1 + clamped) * 100}%,0,0)`;
}

function domHasPage(d, id) {
  if (!d || !id) return false;
  const doc = parser.parseFromString(d.html, 'text/html');
  return Boolean(doc.getElementById(id)?.classList.contains('is-on'));
}

function flushHeld() {
  if (!heldDom || drag || snapLock) return;
  if (expectId && !domHasPage(heldDom, expectId)) return;
  expectId = '';
  window.clearTimeout(expectTimer);
  const d = heldDom;
  heldDom = null;
  render(d);
}

function settleDrag(commit) {
  const f = drag;
  drag = null;
  if (!f) return;
  snapLock = true;
  const span = f.axis === 'y' ? f.height : f.width;
  const delta = f.axis === 'y' ? f.dy : f.dx;
  const progress = Math.abs(delta) / (span || 1);
  const fast = Math.abs(f.vx) > 0.85;
  const min = f.axis === 'y' ? 0.22 : 0.38;
  const go = Boolean(commit && f.to && (progress >= min || (fast && progress >= 0.22)));
  f.panel.classList.remove('is-finger-drag');
  f.panel.classList.add('is-finger-snap');
  f.from.style.transition = '';
  f.to.style.transition = '';
  if (f.axis === 'y') {
    f.from.style.transform = go
      ? (f.dir === 'forward' ? 'translate3d(0,-100%,0)' : 'translate3d(0,100%,0)')
      : 'translate3d(0,0,0)';
    f.to.style.transform = go
      ? 'translate3d(0,0,0)'
      : (f.dir === 'forward' ? 'translate3d(0,100%,0)' : 'translate3d(0,-100%,0)');
  } else {
    f.from.style.transform = go
      ? (f.dir === 'forward' ? 'translate3d(-100%,0,0)' : 'translate3d(100%,0,0)')
      : 'translate3d(0,0,0)';
    f.to.style.transform = go
      ? 'translate3d(0,0,0)'
      : (f.dir === 'forward' ? 'translate3d(100%,0,0)' : 'translate3d(-100%,0,0)');
  }
  if (go) {
    swipePage = f.next;
    trail = f.axis !== 'y' && f.next !== 'home' && CHAIN.indexOf(f.next) > 0;
    expectId = PAGES[f.next] || '';
    window.clearTimeout(expectTimer);
    expectTimer = window.setTimeout(() => {
      expectId = '';
      flushHeld();
    }, 900);
  }
  window.setTimeout(() => {
    f.panel.classList.remove('is-finger-snap');
    f.from.style.transform = '';
    f.from.style.transition = '';
    f.to.style.transform = '';
    f.to.style.transition = '';
    f.to.classList.remove('is-drag-peek');
    if (go) {
      f.from.classList.remove('is-on');
      f.to.classList.add('is-on');
    }
    snapLock = false;
    flushHeld();
  }, 280);
}

function flushMoves() {
  moveRaf = 0;
  for (const [, p] of pointers) {
    if (!p.dirty || p.local) continue;
    p.dirty = false;
    post({ kind: 'move', pid: p.pid, dx: Math.round(p.dx * 10) / 10, dy: Math.round(p.dy * 10) / 10 });
  }
}

document.addEventListener('pointerdown', (e) => {
  if (!bay || !bay.contains(e.target)) return;
  const target = e.target instanceof Element ? e.target : e.target.parentElement;
  if (!target) return;
  const r = target.getBoundingClientRect();
  const br = bay.getBoundingClientRect();
  const pid = nextPid++ % 16;
  pointers.set(e.pointerId, {
    pid,
    x0: e.clientX,
    y0: e.clientY,
    dx: 0,
    dy: 0,
    dirty: false,
    axis: null,
    local: false,
    localTried: false,
    skip: Boolean(target.closest?.(SKIP_SWIPE))
  });
  const where = locate(target);
  post({
    kind: 'down',
    pid,
    id: where.id,
    path: where.path,
    fx: r.width ? (e.clientX - r.left) / r.width : 0.5,
    fy: r.height ? (e.clientY - r.top) / r.height : 0.5,
    bw: br.width,
    bh: br.height
  });
}, true);

document.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  p.dx = e.clientX - p.x0;
  p.dy = e.clientY - p.y0;
  if (!p.skip && !p.axis) {
    if (Math.abs(p.dx) < 8 && Math.abs(p.dy) < 8) return;
    p.axis = Math.abs(p.dx) >= Math.abs(p.dy) * 0.75 ? 'x' : 'y';
  }
  if (!p.skip && (p.axis === 'x' || p.axis === 'y') && !p.localTried) {
    p.localTried = true;
    const dir = p.axis === 'x' ? (p.dx < 0 ? 'forward' : 'back') : (p.dy < 0 ? 'forward' : 'back');
    drag = beginDrag(dir, p.axis);
    p.local = Boolean(drag);
    if (drag) {
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.lastT = performance.now();
    }
  }
  if (p.local && drag) {
    const now = performance.now();
    const dt = Math.max(1, now - drag.lastT);
    drag.vx = ((p.axis === 'y' ? e.clientY : e.clientX) - (p.axis === 'y' ? drag.lastY : drag.lastX)) / dt;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastT = now;
    drag.dx = p.dx;
    drag.dy = p.dy;
    applyDrag();
    /* Stessi spostamenti alla radio, così non conferma e poi torna indietro */
    p.dirty = true;
    if (!moveRaf) moveRaf = requestAnimationFrame(flushMoves);
    return;
  }
  if (p.axis === 'x' && !p.local) return;
  p.dirty = true;
  if (!moveRaf) moveRaf = requestAnimationFrame(flushMoves);
}, true);

/* Swipe orizzontale: non farlo diventare scroll della pagina */
document.addEventListener('touchmove', (e) => {
  for (const [, p] of pointers) {
    if (Math.abs(p.dx) > 8 && Math.abs(p.dx) >= Math.abs(p.dy)) {
      e.preventDefault();
      return;
    }
  }
}, { passive: false });

function endPointer(e, kind) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (kind === 'up') {
    p.dx = e.clientX - p.x0;
    p.dy = e.clientY - p.y0;
  }
  pointers.delete(e.pointerId);
  if (p.local && drag) {
    drag.dx = p.dx;
    drag.dy = p.dy;
    const go = kind === 'up';
    settleDrag(go);
    if (go) {
      post({ kind: 'move', pid: p.pid, dx: Math.round(p.dx * 10) / 10, dy: Math.round(p.dy * 10) / 10 });
      post({ kind: 'up', pid: p.pid });
    } else {
      post({ kind: 'cancel', pid: p.pid });
    }
    return;
  }
  if (kind === 'up' && p.axis === 'x' && !p.local) {
    post({ kind: 'cancel', pid: p.pid });
    return;
  }
  if (kind === 'up') p.dirty = true;
  flushMoves();
  post({ kind, pid: p.pid });
}

document.addEventListener('pointerup', (e) => endPointer(e, 'up'), true);
document.addEventListener('pointercancel', (e) => endPointer(e, 'cancel'), true);

/* Tocchi e click veri non devono avere effetti locali: decide la radio */
document.addEventListener('click', (e) => {
  if (bay?.contains(e.target) && !/^(INPUT|SELECT|TEXTAREA|OPTION)$/.test(e.target.tagName)) e.preventDefault();
}, true);
document.addEventListener('contextmenu', (e) => e.preventDefault());

function sendValue(e) {
  const el = e.target;
  if (!bay || !bay.contains(el) || !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return;
  const where = locate(el);
  post({ kind: 'value', id: where.id, path: where.path, value: el.value, checked: Boolean(el.checked) });
}
document.addEventListener('input', sendValue, true);
document.addEventListener('change', sendValue, true);

function phoneVolumeKey(e) {
  const up = e.key === 'AudioVolumeUp' || e.key === 'VolumeUp' || e.code === 'VolumeUp';
  const down = e.key === 'AudioVolumeDown' || e.key === 'VolumeDown' || e.code === 'VolumeDown';
  if (!up && !down) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.type !== 'keydown') return;
  try { window.parent.postMessage({ type: 'mirror_volume', dir: up ? 1 : -1 }, location.origin); } catch (err) { /* ignore */ }
}
document.addEventListener('keydown', phoneVolumeKey, true);
document.addEventListener('keyup', phoneVolumeKey, true);

try { window.parent.postMessage({ type: 'mirror_ready' }, location.origin); } catch (e) { /* ignore */ }

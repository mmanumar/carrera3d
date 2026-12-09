'use strict';
/* Visor 3D de la corredora. Lienzo propio, sin librerías.
   Datos: Carter et al. (2024), Univ. of Bath, doi:10.15125/BATH-01341, CC BY 4.0. */

const IX = {};
RUNNER.names.forEach((n, i) => { IX[n] = i; });
const SEGS = [
  ['pelvis', 'mid', 'C'], ['mid', 'neck', 'C'], ['neck', 'head', 'C'],
  ['hipR', 'hipL', 'C'], ['pelvis', 'hipR', 'C'], ['pelvis', 'hipL', 'C'], ['shR', 'neck', 'C'], ['shL', 'neck', 'C'],
  ['hipR', 'kneeR', 'R'], ['kneeR', 'ankR', 'R'], ['ankR', 'heelR', 'R'], ['ankR', 'toeR', 'R'], ['heelR', 'toeR', 'R'],
  ['hipL', 'kneeL', 'L'], ['kneeL', 'ankL', 'L'], ['ankL', 'heelL', 'L'], ['ankL', 'toeL', 'L'], ['heelL', 'toeL', 'L'],
  ['shR', 'elR', 'R'], ['elR', 'wrR', 'R'], ['wrR', 'haR', 'R'],
  ['shL', 'elL', 'L'], ['elL', 'wrL', 'L'], ['wrL', 'haL', 'L'],
];
const COL = { R: '#22c7e6', L: '#ff8a1f', C: '#e9edf2' };
const SPEEDS = [0.1, 0.25, 0.5, 1];
const VIEWS = { Lateral: [90, 4], Frontal: [0, 4], Trasera: [180, 4], Cenital: [90, 88], '3/4': [38, 14] };

function pose(t, out) {
  const n = RUNNER.f.length; const x = ((t * RUNNER.hz) % n + n) % n; const i = Math.floor(x); const j = (i + 1) % n; const w = x - i;
  const a = RUNNER.f[i]; const b = RUNNER.f[j]; const u = RUNNER.unit;
  for (let k = 0; k < a.length; k++) for (let c = 0; c < 3; c++) out[k][c] = (a[k][c] + (b[k][c] - a[k][c]) * w) * u;
}

const st = { yaw: 38, pitch: 14, speed: 0.25, paused: false, auto: false, t: 0, drag: false, lx: 0, ly: 0, zoom: 1, avatar: 0 };
let currentView = '3/4';
let savedView = null;
const wrap = document.getElementById('rv-wrap');
const canvas = document.getElementById('rv-canvas');
const ctx = canvas.getContext('2d');
const speedLabel = document.getElementById('rv-speed');

function fmtSpeed() {
  return st.paused ? 'pausa' : 'x' + Number(st.speed.toFixed(2)).toLocaleString('es-ES');
}
function updateHUD() {
  speedLabel.textContent = fmtSpeed();
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(currentView === b.dataset.view)));
  document.querySelectorAll('[data-speed]').forEach((b) => b.setAttribute('aria-pressed', String(Math.abs(st.speed - parseFloat(b.dataset.speed)) < 0.005)));
  document.getElementById('btn-pausa').setAttribute('aria-pressed', String(st.paused));
  document.getElementById('btn-pausa').textContent = st.paused ? 'Seguir' : 'Pausa';
  document.getElementById('btn-auto').setAttribute('aria-pressed', String(st.auto));
  document.getElementById('btn-av1').setAttribute('aria-pressed', String(st.avatar === 1));
  document.getElementById('btn-av2').setAttribute('aria-pressed', String(st.avatar === 2));
  document.getElementById('btn-skeleton').setAttribute('aria-pressed', String(st.avatar === 0));
  wrap.classList.toggle('avatar-on', st.avatar !== 0);
  canvas.setAttribute('aria-label', st.avatar ? 'Avatar decorativo de perfil' : 'Esqueleto 3D de la corredora en movimiento');
}

const statusLabel = document.getElementById('rv-status');
// Fotogramas extraídos de los MP4 en hojas JPEG de 6 × 4, en orden de muestra.
const frameSheet = { columns: 6, count: 24, width: 288, height: 456 };
const sheetCount = Math.ceil(RUNNER.f.length / frameSheet.count);
const avatarPosters = [1, 2].map(n => {
  const image = new Image();
  image.src = 'avatar-videos/frames/avatar_' + n + '_poster.jpg?v=1';
  return image;
});
let avatarFrames = null;

function loadFrameSheet(avatar, index, priority = 'auto') {
  const existing = avatar.sheets.get(index);
  if (existing) return existing;
  const image = new Image();
  image.fetchPriority = priority;
  const sheet = { image, state: 'loading' };
  const path = 'avatar-videos/frames/avatar_' + avatar.id + '_' + String(index).padStart(2, '0') + '.jpg';
  avatar.sheets.set(index, sheet);
  image.onload = () => { sheet.state = 'ready'; };
  image.onerror = () => {
    if (avatarFrames !== avatar) return;
    if (image.src.endsWith('&reintento=1')) {
      sheet.state = 'failed';
      return;
    }
    image.src = path + '?v=1&reintento=1';
  };
  image.src = path + '?v=1';
  return sheet;
}

function reportAvatarLoad(avatar, state) {
  if (avatar.loadState === state) return;
  avatar.loadState = state;
  if (state === 'ready') {
    statusLabel.textContent = '';
  } else if (state === 'failed') {
    const link = document.createElement('a');
    link.href = 'avatar-videos/avatar_' + avatar.id + '_1x_real.mp4';
    link.textContent = 'Abrir MP4 del Avatar ' + avatar.id;
    statusLabel.replaceChildren('No se pudieron cargar algunos fotogramas. ', link);
  }
}

function drawAvatar() {
  const avatar = avatarFrames;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  const frame = Math.floor(st.t * RUNNER.hz) % RUNNER.f.length;
  const index = Math.floor(frame / frameSheet.count);
  const current = loadFrameSheet(avatar, index, 'high');
  current.image.fetchPriority = 'high';
  // Anticipar las hojas para mantener el ritmo incluso al pasar por el cierre del ciclo.
  const next = (index + 1) % sheetCount;
  const later = (index + 2) % sheetCount;
  loadFrameSheet(avatar, next, 'low');
  loadFrameSheet(avatar, later, 'low');
  for (const key of avatar.sheets.keys()) {
    if (key !== index && key !== next && key !== later && key !== (index + sheetCount - 1) % sheetCount) {
      avatar.sheets.delete(key);
    }
  }

  if (current.state === 'ready') {
    avatar.last = { image: current.image, tile: frame % frameSheet.count };
    reportAvatarLoad(avatar, 'ready');
  } else if (current.state === 'failed') {
    reportAvatarLoad(avatar, 'failed');
  }

  const poster = avatarPosters[avatar.id - 1];
  const visible = avatar.last ?? (poster.naturalWidth ? { image: poster, tile: 0 } : null);
  if (!visible) {
    ctx.fillStyle = '#263441';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(current.state === 'failed' ? 'No se pudo cargar el avatar' : 'Cargando Avatar ' + avatar.id + '…', W / 2, H / 2);
    ctx.textAlign = 'start';
    return;
  }
  const { image, tile } = visible;
  const { columns, width, height } = frameSheet;
  const scale = Math.min(W, H) * st.zoom / 1080;
  // Recuperar el encuadre del MP4 tras recortar su margen blanco y reducirlo a la mitad.
  ctx.drawImage(image, (tile % columns) * width, Math.floor(tile / columns) * height, width, height,
    (W - 1080 * scale) / 2 + 316 * scale, (H - 1080 * scale) / 2 + 72 * scale,
    576 * scale, 912 * scale);
}

function setAvatar(n) {
  if (n === st.avatar) n = 0;
  avatarFrames = null;
  statusLabel.textContent = '';
  resetPointers();
  if (!n) {
    st.avatar = 0;
    if (savedView) {
      st.yaw = savedView.yaw; st.pitch = savedView.pitch; st.auto = savedView.auto;
      currentView = savedView.view; savedView = null;
    }
    updateHUD(); resize(); return;
  }
  if (!savedView) savedView = { yaw: st.yaw, pitch: st.pitch, auto: st.auto, view: currentView };
  st.avatar = n;
  st.yaw = VIEWS.Lateral[0]; st.pitch = VIEWS.Lateral[1]; st.auto = false; currentView = 'Lateral';
  updateHUD(); resize();
  statusLabel.textContent = 'Cargando Avatar ' + n + '…';
  avatarFrames = { id: n, sheets: new Map(), last: null, loadState: 'loading' };
}

const cur = RUNNER.f[0].map(() => [0, 0, 0]);
let W = 0, H = 0, last = performance.now();
let bgGrad = null;

function resize() {
  const r = wrap.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, st.avatar ? 1.5 : 2);
  W = r.width; H = Math.max(320, Math.min(560, Math.round(r.width * 1.05)));
  const bw = Math.max(1, Math.round(W * dpr)), bh = Math.max(1, Math.round(H * dpr));
  if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
  canvas.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bgGrad = null;
}
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { last = performance.now(); });
resize();

function draw(now) {
  const s = st; const dt = Math.max(0, (now - last) / 1000); last = now;
  if (!s.paused && !document.hidden && (!s.avatar || avatarFrames.last)) s.t += dt * s.speed;
  if (s.avatar) {
    drawAvatar();
    requestAnimationFrame(draw);
    return;
  }
  if (s.auto && !s.drag && !document.hidden) s.yaw += Math.min(dt, .05) * 25;
  pose(s.t, cur);
  const yr = s.yaw * Math.PI / 180, pr = s.pitch * Math.PI / 180;
  const cy = Math.cos(yr), sy = Math.sin(yr), cp = Math.cos(pr), sp = Math.sin(pr);
  const D = 5200; const sc = Math.min(W / 2300, H / 2150) * s.zoom;
  // world: x forward, y left, z up. yaw 0 = seen from the front; pitch = camera elevation
  const proj = (x, y, z) => {
    const a = z - 900;
    const right = -x * sy + y * cy;
    const away = -(x * cy + y * sy);
    const vert = a * cp + away * sp;
    const dz = away * cp - a * sp;
    const f = D / (D + dz);
    return [W / 2 + right * sc * f, H * 0.52 - vert * sc * f, dz, f];
  };
  ctx.clearRect(0, 0, W, H);
  if (!bgGrad) { bgGrad = ctx.createLinearGradient(0, 0, 0, H); bgGrad.addColorStop(0, '#171b22'); bgGrad.addColorStop(1, '#0d1015'); }
  ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);
  // floor grid
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  for (let gx = -1200; gx <= 1200; gx += 300) { const a = proj(gx, -700, 0), b = proj(gx, 700, 0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  for (let gy = -600; gy <= 600; gy += 300) { const a = proj(-1200, gy, 0), b = proj(1200, gy, 0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  // direction arrow on floor
  { const a = proj(-600, 0, 0), b = proj(1000, 0, 0), c = proj(850, 90, 0), d = proj(850, -90, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(c[0], c[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(d[0], d[1]); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.font = '11px system-ui, sans-serif'; ctx.fillText('dirección de carrera', Math.min(Math.max(b[0] - 40, 6), W - 120), Math.min(Math.max(b[1] + 16, 14), H - 8)); }
  // shadow
  ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3;
  for (const [p, q] of SEGS) { const A = cur[IX[p]], B = cur[IX[q]]; const a = proj(A[0], A[1], 0), b = proj(B[0], B[1], 0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  const items = SEGS.map(([p, q, side]) => { const A = cur[IX[p]], B = cur[IX[q]]; const a = proj(A[0], A[1], A[2]), b = proj(B[0], B[1], B[2]); return { a, b, side, z: (a[2] + b[2]) / 2 }; });
  items.sort((m, n) => n.z - m.z);
  for (const it of items) {
    ctx.strokeStyle = COL[it.side]; ctx.lineWidth = 5.5 * (it.a[3] + it.b[3]) / 2 * Math.min(1.2, W / 420);
    ctx.beginPath(); ctx.moveTo(it.a[0], it.a[1]); ctx.lineTo(it.b[0], it.b[1]); ctx.stroke();
  }
  // joints
  const jn = ['hipR', 'hipL', 'kneeR', 'kneeL', 'ankR', 'ankL', 'shR', 'shL', 'elR', 'elL', 'wrR', 'wrL'];
  const js = jn.map((n) => { const A = cur[IX[n]]; const p = proj(A[0], A[1], A[2]); return { p, c: n.endsWith('R') ? COL.R : COL.L }; }).sort((m, n) => n.p[2] - m.p[2]);
  for (const j of js) { ctx.fillStyle = j.c; ctx.strokeStyle = '#0d1015'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(j.p[0], j.p[1], 4.2 * j.p[3], 0, 7); ctx.fill(); ctx.stroke(); }
  // head
  { const A = cur[IX.head]; const p = proj(A[0], A[1], A[2]); ctx.strokeStyle = COL.C; ctx.lineWidth = 3.5; ctx.fillStyle = 'rgba(233,237,242,0.10)'; ctx.beginPath(); ctx.arc(p[0], p[1], 95 * sc * p[3], 0, 7); ctx.fill(); ctx.stroke(); }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

// Gestos: rotación solo en esqueleto, zoom en todos los modos.
const ptrs = new Map();
let pinch = 0;
function setZoom(value) { st.zoom = Math.max(0.5, Math.min(4, value)); }
function resetPointers() {
  const ids = [...ptrs.keys()];
  ptrs.clear(); pinch = 0; st.drag = false;
  for (const id of ids) {
    try { if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id); } catch (_) { /* ya liberado */ }
  }
}
const dist = () => { const v = Array.from(ptrs.values()); return Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y); };
function rebasePointers() {
  pinch = ptrs.size === 2 ? dist() : 0;
  st.drag = ptrs.size === 1 && !st.avatar;
  if (st.drag) { const p = ptrs.values().next().value; st.lx = p.x; st.ly = p.y; }
}
canvas.addEventListener('pointerdown', (e) => {
  if (ptrs.size >= 2 || (e.pointerType === 'mouse' && e.button !== 0)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* captura no disponible */ }
  rebasePointers();
});
canvas.addEventListener('pointermove', (e) => {
  const s = st; if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const d = dist(); if (pinch > 0 && d > 0) setZoom(s.zoom * d / pinch); pinch = d; return; }
  if (!s.drag || s.avatar) return;
  const dx = e.clientX - s.lx, dy = e.clientY - s.ly;
  if (!dx && !dy) return;
  if (currentView) { currentView = ''; updateHUD(); }
  s.yaw += dx * 0.5; s.pitch = Math.max(-5, Math.min(89, s.pitch + dy * 0.4)); s.lx = e.clientX; s.ly = e.clientY;
});
const pointerUp = (e) => {
  if (!ptrs.delete(e.pointerId)) return;
  rebasePointers();
};
canvas.addEventListener('pointerup', pointerUp);
canvas.addEventListener('pointercancel', pointerUp);
canvas.addEventListener('lostpointercapture', pointerUp);
window.addEventListener('blur', resetPointers);
document.addEventListener('visibilitychange', () => { last = performance.now(); resetPointers(); });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1);
  setZoom(st.zoom * Math.exp(-dy * 0.002));
}, { passive: false });

// Buttons
document.getElementById('btn-minus').addEventListener('click', () => { st.speed = Math.max(0.03, st.speed / 1.25); updateHUD(); });
document.getElementById('btn-plus').addEventListener('click', () => { st.speed = Math.min(3, st.speed * 1.25); updateHUD(); });
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
  if (st.avatar) return; // en modo avatar la vista es fija (Lateral)
  const v = VIEWS[b.dataset.view]; st.yaw = v[0]; st.pitch = v[1]; currentView = b.dataset.view; st.auto = false; updateHUD();
}));
document.getElementById('btn-pausa').addEventListener('click', () => { st.paused = !st.paused; updateHUD(); });
document.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => { st.speed = parseFloat(b.dataset.speed); updateHUD(); }));
document.getElementById('btn-auto').addEventListener('click', () => { if (st.avatar) return; st.auto = !st.auto; updateHUD(); });
document.getElementById('btn-av1').addEventListener('click', () => setAvatar(1));
document.getElementById('btn-av2').addEventListener('click', () => setAvatar(2));
document.getElementById('btn-skeleton').addEventListener('click', () => setAvatar(0));
document.getElementById('btn-zoom-out').addEventListener('click', () => setZoom(st.zoom / 1.25));
document.getElementById('btn-zoom-in').addEventListener('click', () => setZoom(st.zoom * 1.25));
document.getElementById('btn-zoom-reset').addEventListener('click', () => setZoom(1));
updateHUD();

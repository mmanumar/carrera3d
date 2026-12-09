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
  return st.paused ? 'pausa' : 'x' + st.speed.toFixed(2).replace(/0$/, '');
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
  wrap.classList.toggle('avatar-on', st.avatar !== 0);
}

// Avatares: en modo avatar la vista queda fija en Lateral (a petición del usuario).
// Avatar 1: bucle de carrera por fotogramas (del vídeo que envió Manu), sincronizado
// con el ciclo de zancada del mocap (0,704 s a x1). Sustituye al recorte por piezas,
// que se veía mal.
// Avatar 2: ilustración 2D recortada en piezas que siguen cada hueso del esqueleto.
const AV = {
  1: { dir: 'avatar1run', sprite: true, frames: null, n: 0, cycle: 0.704, cx: 0.5, loading: false },
  2: { dir: 'avatar2', parts: null, loading: false },
};
function loadAvatar(n, done) {
  const A = AV[n];
  if (A.parts || A.frames) { done(true); return; }
  if (A.loading) return;
  A.loading = true;
  if (A.sprite) {
    fetch(A.dir + '/frames.json').then((r) => r.json()).then((man) => {
      A.cycle = man.cycle; A.cx = man.cx || 0.5; A.n = man.frames;
      return Promise.all(Array.from({ length: man.frames }, (x, i) => new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = rej;
        img.src = A.dir + '/f' + String(i + 1).padStart(2, '0') + '.png';
      })));
    }).then((frames) => { A.frames = frames; A.loading = false; done(true); })
      .catch(() => { A.loading = false; done(false); });
    return;
  }
  fetch(A.dir + '/parts.json').then((r) => r.json()).then((man) => Promise.all(man.parts.map((p) => new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res({ img, p1: p.p1, p2: p.p2, j1: p.j1, j2: p.j2 });
    img.onerror = rej;
    img.src = p.file;
  })))).then((parts) => { A.parts = parts; A.loading = false; done(true); })
    .catch(() => { A.loading = false; done(false); });
}
function setAvatar(n) {
  if (st.avatar === n) { // volver al esqueleto
    st.avatar = 0;
    if (savedView) { st.yaw = savedView.yaw; st.pitch = savedView.pitch; st.auto = savedView.auto; currentView = savedView.view; savedView = null; }
    updateHUD(); resize(); return;
  }
  loadAvatar(n, (ok) => {
    if (!ok) { st.avatar = 0; updateHUD(); return; }
    if (!savedView && st.avatar === 0) savedView = { yaw: st.yaw, pitch: st.pitch, auto: st.auto, view: currentView };
    st.avatar = n;
    st.yaw = VIEWS.Lateral[0]; st.pitch = VIEWS.Lateral[1]; st.auto = false; currentView = 'Lateral';
    updateHUD(); resize();
  });
}

const cur = RUNNER.f[0].map(() => [0, 0, 0]);
let W = 0, H = 0, last = performance.now();
let bgGrad = null;
let drawCost = 8; let frameNo = 0;

function resize() {
  const r = wrap.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, st.avatar ? 1.5 : 2);
  W = r.width; H = Math.max(320, Math.min(560, Math.round(r.width * 1.05)));
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bgGrad = null;
}
window.addEventListener('resize', resize);
resize();

function draw(now) {
  const s = st; const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!s.paused) s.t += dt * s.speed;
  if (s.auto && !s.drag && !s.avatar) s.yaw += dt * 25;
  pose(s.t, cur);
  frameNo++;
  // En modo avatar, si el dibujado va lento (móvil modesto), saltar fotogramas
  // para que los gestos sigan respondiendo.
  if (s.avatar && drawCost > 26 && frameNo % 2 === 0) { requestAnimationFrame(draw); return; }
  const t0 = performance.now();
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
  const avParts = s.avatar ? AV[s.avatar].parts : null;
  if (s.avatar === 1 && AV[1].frames) {
    // Avatar 1: fotograma del bucle de carrera, anclado al suelo bajo la pelvis.
    const A1 = AV[1];
    const fr = A1.frames[Math.floor((s.t / A1.cycle) * A1.n) % A1.n];
    const px = cur[IX.pelvis][0], py = cur[IX.pelvis][1];
    const p0 = proj(px, py, 0);      // suelo
    const p1 = proj(px, py, 1700);   // coronilla de pie
    const k = Math.abs(p1[1] - p0[1]) / fr.height;
    const dw = fr.width * k, dh = fr.height * k;
    ctx.drawImage(fr, p0[0] - A1.cx * dw, p0[1] - dh, dw, dh);
  } else if (avParts) {
    // avatar mode: one textured piece per bone, far to near
    const ap = avParts.map((p) => { const A = cur[IX[p.j1]], B = cur[IX[p.j2]]; const a = proj(A[0], A[1], A[2]), b = proj(B[0], B[1], B[2]); return { p, a, b, z: (a[2] + b[2]) / 2 }; });
    ap.sort((m, n) => n.z - m.z);
    for (const it of ap) {
      const { p, a, b } = it;
      const dImg = Math.hypot(p.p2[0] - p.p1[0], p.p2[1] - p.p1[1]);
      const dScr = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (dScr < 0.01) continue;
      const k = dScr / dImg;
      const th = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(p.p2[1] - p.p1[1], p.p2[0] - p.p1[0]);
      ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(th); ctx.scale(k, k);
      ctx.drawImage(p.img, -p.p1[0], -p.p1[1]);
      ctx.restore();
    }
  } else {
    // segments sorted by depth (far first)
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
  }
  drawCost = drawCost * 0.85 + (performance.now() - t0) * 0.15;
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

// Gestures: one finger rotates (solo en modo esqueleto), two fingers pinch-zoom, wheel zooms
const ptrs = new Map();
let pinch = 0;
const dist = () => { const v = Array.from(ptrs.values()); return Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y); };
canvas.addEventListener('pointerdown', (e) => {
  const s = st; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer not capturable */ }
  if (!s.avatar) { currentView = ''; updateHUD(); }
  if (ptrs.size === 1) { s.drag = true; s.lx = e.clientX; s.ly = e.clientY; } else if (ptrs.size === 2) { s.drag = false; pinch = dist(); }
});
canvas.addEventListener('pointermove', (e) => {
  const s = st; if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const d = dist(); if (pinch > 0 && d > 0) s.zoom = Math.max(0.5, Math.min(4, s.zoom * d / pinch)); pinch = d; return; }
  if (!s.drag || s.avatar) return;
  s.yaw += (e.clientX - s.lx) * 0.5; s.pitch = Math.max(-5, Math.min(89, s.pitch + (e.clientY - s.ly) * 0.4)); s.lx = e.clientX; s.ly = e.clientY;
});
const pointerUp = (e) => {
  const s = st; ptrs.delete(e.pointerId); pinch = 0; s.drag = false;
  if (ptrs.size === 1) { const p = Array.from(ptrs.values())[0]; s.drag = true; s.lx = p.x; s.ly = p.y; }
};
canvas.addEventListener('pointerup', pointerUp);
canvas.addEventListener('pointercancel', pointerUp);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); st.zoom = Math.max(0.5, Math.min(4, st.zoom * Math.exp(-e.deltaY * 0.002))); }, { passive: false });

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
updateHUD();

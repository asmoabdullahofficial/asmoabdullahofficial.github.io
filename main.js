import * as THREE from './three.module.min.js';

/* ============================================================
   ASMO ABDULLAH: 3D site
   - Data comes from releases.json (auto-synced by GitHub Actions)
   - Hero: spinning 3D vinyl with the latest cover
   - Releases: 3D cover ring you can scroll / drag / click
   ============================================================ */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const mod = (n, m) => ((n % m) + m) % m;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const isSmall = () => innerWidth < 760;

function el(tag, attrs = {}, kids = []) {
  const n = document.createElement(tag);
  for (const k of Object.keys(attrs)) {
    if (k === 'text') n.textContent = attrs[k];
    else n.setAttribute(k, attrs[k]);
  }
  kids.forEach((c) => n.appendChild(c));
  return n;
}
const spotifySearch = (t) => 'https://open.spotify.com/search/' + encodeURIComponent(t + ' ASMO ABDULLAH');
function fmtDate(d) {
  if (!d) return '';
  if (/^\d{4}$/.test(d)) return d;
  const t = new Date(d);
  return isNaN(t) ? d : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/* ---------------- data ---------------- */
async function loadData() {
  const urls = ['releases.json?v=' + Date.now(), 'https://asmoabdullah.xyz/releases.json'];
  for (const u of urls) {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (!r.ok) continue;
      const d = await r.json();
      if ((d.apple || []).length || (d.ytmusic || []).length) return d;
    } catch (e) { /* try next */ }
  }
  return { apple: [], ytmusic: [], youtube: [] };
}
function normalize(d) {
  let releases = (d.apple || []).map((x) => ({
    id: String(x.id), title: x.name, type: x.type || 'Single', date: x.date,
    cover: x.cover, local: x.local, apple: x.url, yt: x.yt || ''
  }));
  if (!releases.length) {
    releases = (d.ytmusic || []).map((x) => ({
      id: String(x.browseId), title: x.name, type: x.type || 'Single', date: x.year,
      cover: x.cover, local: '', apple: '', yt: x.playlist || ''
    }));
  }
  const videos = (d.youtube || []).map((x) => ({ id: x.id, title: x.title, date: x.date, thumb: x.thumb }));
  return { releases, videos };
}

/* ---------------- menu ---------------- */
const burger = $('#burger'), drawer = $('#drawer'), scrim = $('#scrim'), bar = $('#bar');
function setMenu(open) {
  drawer.classList.toggle('open', open);
  drawer.setAttribute('aria-hidden', String(!open));
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  scrim.hidden = !open;
  document.body.style.overflow = open ? 'hidden' : '';
}
burger.addEventListener('click', () => setMenu(!drawer.classList.contains('open')));
scrim.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
$$('[data-nav]').forEach((a) => a.addEventListener('click', () => setMenu(false)));

/* ---------------- hero text, reveal, tilt ---------------- */
(function splitHero() {
  const h = $('#heroName');
  const nodes = [...h.childNodes];
  h.textContent = '';
  let i = 0;
  nodes.forEach((n) => {
    if (n.nodeType === 3) {
      [...n.textContent].forEach((c) => { h.appendChild(el('span', { class: 'ch', 'aria-hidden': 'true', style: '--i:' + i++, text: c })); });
    } else h.appendChild(n.cloneNode(true));
  });
})();

const revealIO = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
  es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
}, { threshold: 0.12 }) : null;
const observeReveal = (n) => (revealIO ? revealIO.observe(n) : n.classList.add('in'));
$$('.reveal').forEach(observeReveal);

if (!coarse && !reduce) {
  document.addEventListener('pointermove', (e) => {
    const t = e.target.closest && e.target.closest('[data-tilt]');
    if (!t) return;
    const r = t.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    t.style.transform = `perspective(900px) rotateY(${(px * 12).toFixed(2)}deg) rotateX(${(-py * 12).toFixed(2)}deg) scale(1.02)`;
  }, { passive: true });
  document.addEventListener('pointerout', (e) => {
    const t = e.target.closest && e.target.closest('[data-tilt]');
    if (t && !t.contains(e.relatedTarget)) t.style.transform = '';
  }, { passive: true });
}

/* ---------------- player modal ---------------- */
const modal = $('#modal'), modalBody = $('#modalBody'), modalTitle = $('#modalTitle'), modalTabs = $('#modalTabs'), modalLinks = $('#modalLinks');
function closePlayer() {
  modalBody.textContent = '';
  if (modal.close) modal.close(); else modal.removeAttribute('open');
}
$('#modalX').addEventListener('click', closePlayer);
modal.addEventListener('click', (e) => { if (e.target === modal) closePlayer(); });
modal.addEventListener('close', () => { modalBody.textContent = ''; });

function iframe(src, cls, allow, extra = {}) {
  return el('iframe', Object.assign({ src, class: cls || '', title: 'Player', allow, allowfullscreen: '' }, extra));
}
function showModal(title, tabs, links) {
  modalTitle.textContent = title;
  modalTabs.textContent = '';
  modalLinks.textContent = '';
  const select = (i) => {
    modalBody.textContent = '';
    modalBody.appendChild(tabs[i].build());
    $$('.tab', modalTabs).forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
  };
  if (tabs.length > 1) {
    tabs.forEach((t, i) => {
      const b = el('button', { class: 'tab', type: 'button', text: t.label, role: 'tab', 'aria-selected': 'false' });
      b.addEventListener('click', () => select(i));
      modalTabs.appendChild(b);
    });
  }
  links.forEach((l) => modalLinks.appendChild(el('a', { class: 'btn btn-ghost btn-sm', href: l.href, target: '_blank', rel: 'noopener', text: l.label })));
  select(0);
  if (modal.showModal) modal.showModal(); else modal.setAttribute('open', '');
}
function appleEmbed(url) {
  try {
    const u = new URL(url);
    if (u.hostname !== 'music.apple.com') return '';
    u.hostname = 'embed.music.apple.com'; u.search = '';
    return u.href;
  } catch (e) { return ''; }
}
function openRelease(it) {
  const tabs = [];
  if (it.yt) {
    tabs.push({ label: 'YouTube Music', build: () => iframe(
      'https://www.youtube-nocookie.com/embed/videoseries?list=' + encodeURIComponent(it.yt) + '&autoplay=1&rel=0',
      'yt-frame', 'autoplay; encrypted-media; picture-in-picture; fullscreen') });
  }
  const ae = appleEmbed(it.apple);
  if (ae) {
    tabs.push({ label: 'Apple Music', build: () => iframe(ae, '', 'autoplay *; encrypted-media *; fullscreen *; clipboard-write',
      { height: '450', sandbox: 'allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation' }) });
  }
  const links = [{ label: 'Spotify', href: spotifySearch(it.title) }];
  if (it.apple) links.push({ label: 'Apple Music', href: it.apple });
  if (it.yt) links.push({ label: 'YouTube Music', href: 'https://music.youtube.com/playlist?list=' + encodeURIComponent(it.yt) });
  if (!tabs.length) tabs.push({ label: 'Open', build: () => el('p', { class: 'empty', text: 'Use the links below to listen.' }) });
  showModal(it.title, tabs, links);
}
function openVideo(v) {
  showModal(v.title, [{ label: 'Video', build: () => iframe(
    'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v.id) + '?autoplay=1&rel=0', 'yt-frame',
    'autoplay; encrypted-media; picture-in-picture; fullscreen') }],
  [{ label: 'Watch on YouTube', href: 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.id) }]);
}

/* ---------------- DOM sections: library + videos ---------------- */
let RELEASES = [], VIDEOS = [];
const coverSrc = (it) => it.local || it.cover || '';

function relCard(it) {
  const img = el('img', { alt: 'Cover of ' + it.title, loading: 'lazy', width: '600', height: '600' });
  const src = coverSrc(it);
  if (src) img.src = src;
  const cover = el('button', { class: 'rel-cover', type: 'button', 'aria-label': 'Play ' + it.title }, [img, el('span', { class: 'play' })]);
  cover.addEventListener('click', () => openRelease(it));
  return el('article', { class: 'rel', 'data-tilt': '' }, [
    cover,
    el('div', { class: 'rel-body' }, [
      el('h3', { class: 'rel-title', text: it.title }),
      el('p', { class: 'rel-meta', text: [it.type, fmtDate(it.date)].filter(Boolean).join(' · ') })
    ])
  ]);
}
let libShown = 12, libQuery = '';
function renderLibrary() {
  const grid = $('#libGrid'), more = $('#libMore');
  const q = libQuery.trim().toLowerCase();
  const list = q ? RELEASES.filter((r) => r.title.toLowerCase().includes(q)) : RELEASES;
  grid.textContent = '';
  if (!list.length) { grid.appendChild(el('p', { class: 'empty', text: RELEASES.length ? 'No song found.' : 'Releases appear here after the first automatic sync.' })); more.hidden = true; return; }
  list.slice(0, libShown).forEach((it) => grid.appendChild(relCard(it)));
  more.hidden = list.length <= libShown;
}
$('#libMore').addEventListener('click', () => { libShown += 12; renderLibrary(); });
$('#search').addEventListener('input', (e) => { libQuery = e.target.value; libShown = 12; renderLibrary(); });

function renderVideos() {
  const row = $('#vidRow');
  row.textContent = '';
  if (!VIDEOS.length) { row.appendChild(el('p', { class: 'empty', text: 'Videos appear here after the first automatic sync.' })); return; }
  VIDEOS.forEach((v) => {
    const img = el('img', { alt: '', loading: 'lazy', width: '480', height: '360' });
    if (v.thumb) img.src = v.thumb;
    const b = el('button', { class: 'vcard', type: 'button', 'data-tilt': '', 'aria-label': 'Play video: ' + v.title }, [
      el('div', { class: 'vthumb' }, [img, el('span', { class: 'play' })]),
      el('div', { class: 'vbody' }, [el('b', { text: v.title.split('|')[0].trim() }), el('span', { text: fmtDate(v.date) })])
    ]);
    b.addEventListener('click', () => openVideo(v));
    row.appendChild(b);
  });
}
function countUp(node, to) {
  if (reduce || !to) { node.textContent = String(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = clamp((t - t0) / 1200);
    node.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ============================================================
   3D SCENE
   ============================================================ */
let renderer = null, scene, camera, vinylRoot, vinylSpin, vinylLabelMat, sleeveMat;
let ringRoot, ringSpin, ringItems = [], ringStep = 1, ringN = 0, ringBase = {};
let starsA, starsB;
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
const state = { cur: 0, manual: 0, scrollRot: 0, lastInput: 0, front: -1, ringVis: 0, heroVis: 1, hover: -1 };
let maxAniso = 4;

function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

function placeholderTexture(title) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const h = hash(title) % 360;
  const gr = g.createLinearGradient(0, 0, 512, 512);
  gr.addColorStop(0, `hsl(${h},55%,24%)`);
  gr.addColorStop(1, `hsl(${(h + 55) % 360},60%,7%)`);
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(255,255,255,.07)';
  g.beginPath(); g.arc(380, 150, 190, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f4efe6';
  g.font = '700 46px "Space Grotesk", system-ui, sans-serif';
  g.textBaseline = 'alphabetic';
  const words = title.replace(/\s*[-|(].*$/, '').split(/\s+/).filter(Boolean);
  let line = '', y = 330;
  const lines = [];
  words.forEach((w) => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > 430 && line) { lines.push(line); line = w; } else line = t; });
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => g.fillText(l, 40, y + i * 54));
  g.fillStyle = '#f5b94a';
  g.font = '600 22px "Inter", system-ui, sans-serif';
  g.fillText('ASMO ABDULLAH', 40, 470);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function loadImage(url) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = url;
  });
}
async function fetchCoverTexture(it) {
  for (const u of [it.local, it.cover]) {
    if (!u) continue;
    try {
      const img = await loadImage(u);
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      t.needsUpdate = true;
      return t;
    } catch (e) { /* try next url */ }
  }
  return null;
}
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function makeStars(count, rMin, rMax, color, size) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
    const r = rMin + Math.pow(Math.random(), 0.6) * (rMax - rMin);
    const s = Math.sqrt(1 - u * u);
    pos[i * 3] = r * s * Math.cos(th); pos[i * 3 + 1] = r * u * 0.8; pos[i * 3 + 2] = r * s * Math.sin(th);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ size, map: dotTexture(), color, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  return new THREE.Points(g, m);
}
function grooveTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0a0f'; g.fillRect(0, 0, 1024, 1024);
  for (let r = 70; r < 505; r += 2.4) {
    g.beginPath(); g.arc(512, 512, r, 0, Math.PI * 2);
    g.strokeStyle = `rgba(255,255,255,${(0.02 + Math.random() * 0.05).toFixed(3)})`;
    g.lineWidth = 1; g.stroke();
  }
  [150, 260, 380].forEach((r) => { g.beginPath(); g.arc(512, 512, r, 0, Math.PI * 2); g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 3; g.stroke(); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  return t;
}
function fadeTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#000'); gr.addColorStop(1, '#fff');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
}

function initGL() {
  const canvas = $('#gl');
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { renderer = null; }
  if (!renderer) { document.documentElement.classList.add('no-webgl'); return false; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.6 : 2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x06060a, 0.052);
  camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 120);
  camera.position.set(0, 0, 9);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffe2b0, 2.6); key.position.set(3, 4, 6); scene.add(key);
  const warm = new THREE.PointLight(0xf5b94a, 38, 24); warm.position.set(-4, 1.5, 4); scene.add(warm);
  const cool = new THREE.PointLight(0x6aa8ff, 26, 26); cool.position.set(5, -2, -1); scene.add(cool);

  starsA = makeStars(coarse ? 800 : 2000, 6, 46, 0xffe3b0, 0.16);
  starsB = makeStars(coarse ? 350 : 800, 8, 40, 0x9cc4ff, 0.2);
  scene.add(starsA, starsB);

  buildVinyl();
  return true;
}

/* ---- hero vinyl (record half out of its sleeve) ---- */
function buildVinyl() {
  vinylRoot = new THREE.Group();
  vinylSpin = new THREE.Group();
  vinylSpin.position.set(0.95, 0, 0);
  vinylRoot.add(vinylSpin);

  const grooves = grooveTexture();
  const side = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.5, metalness: 0.4 });
  const top = new THREE.MeshStandardMaterial({ map: grooves, roughness: 0.34, metalness: 0.7 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.05, 96), [side, top, top]);
  disc.rotation.x = Math.PI / 2;
  vinylSpin.add(disc);

  vinylLabelMat = new THREE.MeshStandardMaterial({ map: placeholderTexture('ASMO ABDULLAH'), roughness: 0.55, metalness: 0.0 });
  const label = new THREE.Mesh(new THREE.CircleGeometry(0.58, 64), vinylLabelMat);
  label.rotation.x = -Math.PI / 2; label.position.y = 0.0265;
  disc.add(label);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), new THREE.MeshBasicMaterial({ color: 0x050507 }));
  hole.rotation.x = -Math.PI / 2; hole.position.y = 0.0275;
  disc.add(hole);

  sleeveMat = new THREE.MeshBasicMaterial({ map: placeholderTexture('ASMO ABDULLAH'), toneMapped: false });
  const edge = new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.7 });
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 0.06), [edge, edge, edge, edge, sleeveMat, edge]);
  sleeve.position.set(-0.7, 0, 0.1);
  vinylRoot.add(sleeve);

  scene.add(vinylRoot);
}
function heroLayout() {
  const portrait = innerWidth / innerHeight < 0.95 || isSmall();
  return portrait ? { x: -0.15, y: 1.75, s: 0.6 } : { x: 2.2, y: 0.05, s: 1.0 };
}

/* ---- release ring ---- */
function buildRing(items) {
  ringN = Math.min(items.length, 20);
  if (!ringN) return;
  const list = items.slice(0, ringN);
  ringStep = (Math.PI * 2) / ringN;
  const size = isSmall() ? 1.32 : 1.75;
  const gap = 0.42;
  const R = Math.max(3.4, (ringN * (size + gap)) / (Math.PI * 2));
  ringBase = { size, R, z: 3.4 - R };

  ringRoot = new THREE.Group();
  ringRoot.position.set(0, isSmall() ? 0.9 : -0.1, ringBase.z);
  ringRoot.rotation.x = 0.07;
  ringSpin = new THREE.Group();
  ringRoot.add(ringSpin);

  const edge = new THREE.MeshStandardMaterial({ color: 0x14141b, roughness: 0.6 });
  const back = new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.8 });
  const fade = fadeTexture();
  const boxGeo = new THREE.BoxGeometry(size, size, 0.05);
  const planeGeo = new THREE.PlaneGeometry(size, size);

  list.forEach((it, i) => {
    const tex = placeholderTexture(it.title);
    const front = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const box = new THREE.Mesh(boxGeo, [edge, edge, edge, edge, front, back]);
    const refl = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({
      map: tex, alphaMap: fade, transparent: true, opacity: 0.28, toneMapped: false, side: THREE.DoubleSide, depthWrite: false
    }));
    refl.scale.y = -1; refl.position.y = -size - 0.05;
    const g = new THREE.Group();
    const th = i * ringStep;
    g.position.set(Math.sin(th) * R, 0, Math.cos(th) * R);
    g.rotation.y = th;
    g.add(box, refl);
    ringSpin.add(g);
    ringItems.push({ group: g, box, front, refl, item: it, scale: 1, lift: 0 });
  });

  const floor = new THREE.Mesh(new THREE.RingGeometry(R - 0.04, R + 0.04, 160),
    new THREE.MeshBasicMaterial({ color: 0xf5b94a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, toneMapped: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -size / 2 - 0.12;
  ringRoot.add(floor);
  ringRoot.visible = false;
  scene.add(ringRoot);

  // sections taller = more scroll per cover
  $('#releases').style.setProperty('--stage-h', (100 + clamp(ringN * 15, 170, 320)) + 'svh');
}

/* load real covers in the background (local copy first, so WebGL never hits CORS) */
async function loadRealCovers() {
  const queue = ringItems.map((r) => r);
  const heroItem = RELEASES[0];
  const work = async () => {
    while (queue.length) {
      const r = queue.shift();
      const t = await fetchCoverTexture(r.item);
      if (!t) continue;
      const old = r.front.map;
      r.front.map = t; r.refl.material.map = t;
      r.front.needsUpdate = true; r.refl.material.needsUpdate = true;
      if (old && old.dispose) old.dispose();
      if (r.item === heroItem) setHeroCover(t);
    }
  };
  if (heroItem && !ringItems.length) { const t = await fetchCoverTexture(heroItem); if (t) setHeroCover(t); }
  await Promise.all([work(), work(), work()]);
}
function setHeroCover(t) {
  if (!vinylLabelMat) return;
  vinylLabelMat.map = t; vinylLabelMat.needsUpdate = true;
  sleeveMat.map = t; sleeveMat.needsUpdate = true;
}

/* ---- HUD for the front cover ---- */
function updateHud(idx) {
  const it = ringItems[idx] && ringItems[idx].item;
  if (!it) return;
  $('#hudIdx').textContent = String(idx + 1).padStart(2, '0');
  $('#hudTitle').textContent = it.title;
  $('#hudMeta').textContent = [it.type, fmtDate(it.date)].filter(Boolean).join(' · ');
  $('#hudSpotify').href = spotifySearch(it.title);
  const a = $('#hudApple');
  if (it.apple) { a.href = it.apple; a.hidden = false; } else a.hidden = true;
}
$('#hudPlay').addEventListener('click', () => { const r = ringItems[state.front]; if (r) openRelease(r.item); });
function nudge(n) { state.manual += n; state.lastInput = performance.now(); }
$('#prevBtn').addEventListener('click', () => nudge(-1));
$('#nextBtn').addEventListener('click', () => nudge(1));
document.addEventListener('keydown', (e) => {
  if (!ringItems.length || state.ringVis < 0.5 || modal.open) return;
  if (e.key === 'ArrowRight') nudge(1);
  if (e.key === 'ArrowLeft') nudge(-1);
});

/* ---- drag / click on the stage ---- */
const stage = $('#stage');
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let drag = null, wantHover = false;
function toNdc(e) { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); }
function pickItem(e) {
  if (!renderer || !ringItems.length || state.ringVis < 0.35) return -1;
  toNdc(e);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(ringItems.map((r) => r.box), false);
  return hits.length ? ringItems.findIndex((r) => r.box === hits[0].object) : -1;
}
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button,a,input')) return;
  drag = { x: e.clientX, y: e.clientY, last: e.clientX, id: e.pointerId, moved: false, t: performance.now() };
});
stage.addEventListener('pointermove', (e) => {
  if (drag && drag.id === e.pointerId) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      drag.moved = true; stage.classList.add('grabbing');
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    if (drag.moved) {
      state.manual -= (e.clientX - drag.last) / Math.max(120, innerWidth * 0.16);
      drag.last = e.clientX; state.lastInput = performance.now();
    }
  } else if (!coarse) { toNdc(e); wantHover = true; pointerEvt = e; }
});
let pointerEvt = null;
function endDrag(e) {
  if (!drag || drag.id !== e.pointerId) return;
  const d = drag; drag = null; stage.classList.remove('grabbing');
  if (!d.moved && performance.now() - d.t < 600) {
    const i = pickItem(e);
    if (i >= 0) {
      const cur = mod(Math.round(state.cur), ringN);
      if (i === cur) openRelease(ringItems[i].item);
      else { let delta = mod(i - cur, ringN); if (delta > ringN / 2) delta -= ringN; nudge(delta); }
    }
  }
}
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);
stage.addEventListener('pointerleave', () => { stage.classList.remove('hover-cover'); });
window.addEventListener('pointermove', (e) => {
  if (coarse) return;
  pointer.tx = (e.clientX / innerWidth) * 2 - 1;
  pointer.ty = (e.clientY / innerHeight) * 2 - 1;
}, { passive: true });

/* ---- render loop ---- */
const releasesEl = $('#releases');
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || !renderer) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const vh = innerHeight;
  const sy = window.scrollY;
  bar.classList.toggle('solid', sy > 40);

  pointer.x = lerp(pointer.x, pointer.tx, 1 - Math.exp(-dt * 4));
  pointer.y = lerp(pointer.y, pointer.ty, 1 - Math.exp(-dt * 4));

  // stars drift + parallax with scroll
  const t = now / 1000;
  if (!reduce) { starsA.rotation.y = t * 0.012 + sy * 0.00022; starsB.rotation.y = -t * 0.018 - sy * 0.0003; }
  starsA.position.y = sy * 0.0016; starsB.position.y = sy * 0.0026;

  // camera parallax
  camera.position.x = lerp(camera.position.x, pointer.x * 0.55, 1 - Math.exp(-dt * 3));
  camera.position.y = lerp(camera.position.y, -pointer.y * 0.32, 1 - Math.exp(-dt * 3));
  camera.lookAt(0, 0, 0);

  // hero vinyl
  const hv = smooth(clamp(1 - sy / (vh * 0.85)));
  state.heroVis = hv;
  vinylRoot.visible = hv > 0.01;
  if (vinylRoot.visible) {
    const L = heroLayout();
    vinylRoot.position.set(L.x, L.y + (1 - hv) * 2.4, -(1 - hv) * 2.5);
    vinylRoot.scale.setScalar(L.s * (0.7 + 0.3 * hv));
    if (!reduce) vinylSpin.rotation.z -= dt * (0.9 + (1 - hv) * 3);
    vinylRoot.rotation.y = lerp(vinylRoot.rotation.y, -0.38 + pointer.x * 0.28, 1 - Math.exp(-dt * 3));
    vinylRoot.rotation.x = lerp(vinylRoot.rotation.x, 0.1 - pointer.y * 0.18, 1 - Math.exp(-dt * 3));
  }

  // release ring
  if (ringItems.length) {
    const rect = releasesEl.getBoundingClientRect();
    const total = Math.max(1, rect.height - vh);
    const p = clamp(-rect.top / total);
    state.scrollRot = p * (ringN - 1);
    const enter = smooth(clamp((vh * 0.75 - rect.top) / (vh * 0.75)));
    const leave = smooth(clamp(rect.bottom / (vh * 0.75)));
    state.ringVis = Math.min(enter, leave);
    ringRoot.visible = state.ringVis > 0.01;

    if (ringRoot.visible) {
      const target = state.scrollRot + state.manual;
      const k = reduce ? 1 : 1 - Math.exp(-dt * 6.5);
      state.cur += (target - state.cur) * k;
      if (performance.now() - state.lastInput > 650 && drag === null) {   // snap to the nearest cover
        const diff = Math.round(target) - target;
        if (Math.abs(diff) > 0.0008) state.manual += diff * Math.min(1, dt * 7);
      }
      ringSpin.rotation.y = -state.cur * ringStep;
      ringRoot.position.z = ringBase.z - (1 - state.ringVis) * 4;
      ringRoot.scale.setScalar(0.35 + 0.65 * state.ringVis);

      const idx = mod(Math.round(state.cur), ringN);
      if (idx !== state.front) { state.front = idx; updateHud(idx); }

      if (wantHover && pointerEvt) { wantHover = false; state.hover = pickItem(pointerEvt); stage.classList.toggle('hover-cover', state.hover >= 0); }
      ringItems.forEach((r, i) => {
        const tgtS = i === idx ? 1.14 : 1;
        const tgtL = i === state.hover ? 0.1 : 0;
        r.scale = lerp(r.scale, tgtS, 1 - Math.exp(-dt * 8));
        r.lift = lerp(r.lift, tgtL, 1 - Math.exp(-dt * 10));
        r.group.scale.setScalar(r.scale);
        r.group.position.y = r.lift;
      });
    }
  }

  renderer.render(scene, camera);
}

function onResize() {
  if (!renderer) return;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);

/* ============================================================
   BOOT
   ============================================================ */
(async function boot() {
  const glOk = initGL();
  const data = normalize(await loadData());
  RELEASES = data.releases; VIDEOS = data.videos;

  $('#relCount').textContent = String(RELEASES.length);
  $('#hudTot').textContent = String(Math.min(RELEASES.length, 20)).padStart(2, '0');
  renderLibrary(); renderVideos();
  const vis = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { countUp($('#statRel'), RELEASES.length); countUp($('#statVid'), VIDEOS.length); vis.disconnect(); }
  }), { threshold: 0.3 });
  vis.observe($('#about'));

  if (glOk) {
    if (RELEASES.length) buildRing(RELEASES); else $('#releases').hidden = true;
    onResize();
    requestAnimationFrame(frame);
    loadRealCovers();
  }
  setTimeout(() => $('#loader').classList.add('done'), reduce ? 0 : 500);
})();
window.addEventListener('load', () => setTimeout(() => $('#loader').classList.add('done'), 1800));

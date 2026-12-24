/* Shared Pregap-style scroll-scrubbed 3D shop engine (Three.js r170, zero build step) */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const FILM_MAP = [
  0, .0207, .04, .0581, .075, .0911, .1066, .1217, .1365, .1514, .1664, .1816,
  .197, .2128, .2283, .2437, .259, .2742, .2886, .3021, .3147, .327, .3393, .3516,
  .3636, .3756, .3876, .4001, .4137, .4283, .4441, .4609, .4794, .4997, .5219, .5457,
  .5715, .5994, .6292, .6606, .6934, .7273, .7617, .7966, .832, .8688, .9078, .9508, 1
];

const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
function mapFilm(u) {
  u = clamp(u, 0, 1);
  const seg = u * (FILM_MAP.length - 1);
  const i = Math.min(FILM_MAP.length - 2, Math.floor(seg));
  const f = seg - i;
  return FILM_MAP[i] + (FILM_MAP[i + 1] - FILM_MAP[i]) * f;
}
function brake(u) {
  u = clamp(u, 0, 1);
  const SLOW = .6, s = 2 / (1 + SLOW);
  return u < SLOW ? s * u : 1 - (s / (2 * (1 - SLOW))) * (1 - u) * (1 - u);
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/* Font check: load Inter if Helvetica Neue is missing */
function ensureFonts() {
  const probe = document.createElement('span');
  probe.textContent = 'mmmmmlliiWWQ@';
  probe.style.cssText = 'position:fixed;left:-9999px;font-size:72px;visibility:hidden;white-space:nowrap;';
  document.body.appendChild(probe);
  probe.style.fontFamily = 'monospace';
  const wMono = probe.getBoundingClientRect().width;
  probe.style.fontFamily = '"Helvetica Neue", monospace';
  const wHelv = probe.getBoundingClientRect().width;
  probe.remove();
  if (Math.abs(wMono - wHelv) < 0.5) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500&display=swap';
    document.head.appendChild(link);
  }
}

/* CSS Custom Highlight API pixel-dissolve type-in engine (cached & leak-free) */
function createPixelEngine(pxCanvas, stageEl) {
  const ctx = pxCanvas.getContext('2d');
  const activeJobs = new Map(); // el -> job (cancels prior job on same el)
  const glyphCache = new Map(); // key -> { lo, w, h }
  const supportsHL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';

  // Ensure a single shared ::highlight(px-wait) stylesheet rule
  let hlSeq = 0;
  const sharedStyle = document.createElement('style');
  sharedStyle.id = 'px-hl-rules';
  document.head.appendChild(sharedStyle);
  const hlKeys = new Set();

  function ensureHLKey(el) {
    if (!el._hlKey) {
      el._hlKey = `pxw${++hlSeq}`;
      hlKeys.add(el._hlKey);
      sharedStyle.textContent = [...hlKeys].map(k => `::highlight(${k}){color:transparent}`).join('\n');
    }
    return el._hlKey;
  }

  function resize(w, h, k) {
    const dpr = Math.min(2, Math.max(1, (window.devicePixelRatio || 1) * k));
    pxCanvas.width = Math.round(w * dpr);
    pxCanvas.height = Math.round(h * dpr);
    pxCanvas.style.width = `${w}px`;
    pxCanvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeCharGrid(text, font, cell, color) {
    const key = `${text}|${font}|${cell}|${color}`;
    if (glyphCache.has(key)) return glyphCache.get(key);
    const tmp = document.createElement('canvas');
    const c = tmp.getContext('2d');
    c.font = font;
    const m = c.measureText(text || ' ');
    const fontPx = parseFloat(font.match(/(\d+(?:\.\d+)?)px/)?.[1] || 20);
    const w = Math.max(cell * 2, Math.ceil(m.width + cell * 2));
    const h = Math.max(cell * 2, Math.ceil(fontPx * 1.45));
    const loW = Math.max(1, Math.round(w / cell));
    const loH = Math.max(1, Math.round(h / cell));
    const lo = document.createElement('canvas');
    lo.width = loW; lo.height = loH;
    const lc = lo.getContext('2d');
    lc.scale(loW / w, loH / h);
    lc.font = font;
    lc.textBaseline = 'top';
    lc.fillStyle = color;
    lc.fillText(text, 0, 2);
    const res = { lo, w, h };
    if (glyphCache.size < 600) glyphCache.set(key, res);
    return res;
  }

  let raf = 0;
  function tick(now) {
    ctx.clearRect(0, 0, pxCanvas.width, pxCanvas.height);
    for (const [el, job] of activeJobs) {
      if (!job.step(now)) {
        activeJobs.delete(el);
        if (supportsHL && el._hlKey) CSS.highlights.delete(el._hlKey);
      }
    }
    if (activeJobs.size > 0) raf = requestAnimationFrame(tick);
    else raf = 0;
  }
  function kick() {
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function typeText(el, newText, opts = {}) {
    const { delay = 0, speed = 9, all = 340 } = opts;
    if (activeJobs.has(el)) {
      activeJobs.delete(el);
      if (supportsHL && el._hlKey) CSS.highlights.delete(el._hlKey);
    }
    el.textContent = newText;
    if (REDUCED || !supportsHL) return;

    const stageRect = stageEl.getBoundingClientRect();
    const scale = stageRect.width / (parseFloat(stageEl.style.width) || 1600) || 1;
    const cs = getComputedStyle(el);
    const fontPx = parseFloat(cs.fontSize) || 17;
    const font = `${cs.fontWeight} ${fontPx}px ${cs.fontFamily}`;
    const color = cs.color || '#fff';
    const fine = Math.max(2, Math.round(fontPx / 9));
    const big = fine * 2;

    const node = el.firstChild;
    if (!node || node.nodeType !== Node.TEXT_NODE) return;
    const chars = [];
    const range = document.createRange();
    const str = node.nodeValue || '';
    for (let i = 0; i < str.length; i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      if (!r.width || str[i] === ' ') continue;
      chars.push({
        idx: i,
        x: (r.left - stageRect.left) / scale,
        y: (r.top - stageRect.top) / scale,
        jitter: Math.random() * 32,
        bigGrid: makeCharGrid(str[i], font, big, color),
        fineGrid: makeCharGrid(str[i], font, fine, color),
      });
    }
    if (!chars.length) return;

    const stepMs = Math.min(speed, all / Math.max(1, chars.length));
    const start = performance.now() + delay;
    const hlKey = ensureHLKey(el);

    activeJobs.set(el, {
      step(now) {
        if (!el.isConnected || el.firstChild !== node) return false;
        const u = now - start;
        let pending = false;
        const hiddenRanges = [];
        for (let i = 0; i < chars.length; i++) {
          const ch = chars[i];
          const e = u - i * stepMs - ch.jitter;
          if (e < 95) {
            pending = true;
            const r = new Range();
            r.setStart(node, ch.idx);
            r.setEnd(node, ch.idx + 1);
            hiddenRanges.push(r);
            if (e > 0) {
              ctx.save();
              ctx.imageSmoothingEnabled = false;
              if (e < 32) {
                ctx.globalAlpha = 0.55;
                ctx.drawImage(ch.bigGrid.lo, ch.x, ch.y, ch.bigGrid.w, ch.bigGrid.h);
              } else if (e < 60) {
                ctx.globalAlpha = 0.85;
                ctx.drawImage(ch.bigGrid.lo, ch.x, ch.y, ch.bigGrid.w, ch.bigGrid.h);
              } else {
                ctx.globalAlpha = 1;
                ctx.drawImage(ch.fineGrid.lo, ch.x, ch.y, ch.fineGrid.w, ch.fineGrid.h);
              }
              ctx.restore();
            }
          }
        }
        if (hiddenRanges.length) CSS.highlights.set(hlKey, new Highlight(...hiddenRanges));
        else CSS.highlights.delete(hlKey);
        return pending;
      }
    });
    kick();
  }

  function dissolveTitle(el, htmlStr, { delay = 0, sweep = 420 } = {}) {
    el.innerHTML = htmlStr;
    if (REDUCED) return;
    el.style.transition = 'none';
    el.style.opacity = '0';
    el.style.filter = 'blur(18px)';
    el.style.transform = 'translateX(-14px)';
    requestAnimationFrame(() => {
      setTimeout(() => {
        el.style.transition = `opacity ${sweep}ms cubic-bezier(.16,1,.3,1), filter ${sweep + 120}ms cubic-bezier(.16,1,.3,1), transform ${sweep}ms cubic-bezier(.16,1,.3,1)`;
        el.style.opacity = '1';
        el.style.filter = 'blur(0px)';
        el.style.transform = 'translateX(0)';
      }, delay);
    });
  }

  return { resize, typeText, dissolveTitle };
}

/* Build a crisp square edition cover texture directly from the concept's generated hero frame */
function buildEditionCoverTexture(img, edition, idx, total, brandName, accentHex) {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');

  // Center-square crop from 16:9 frame + subtle per-edition grading so Edition 1 & 2 differ visibly
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const crop = Math.min(iw, ih);
  const sx = (iw - crop) * (edition.cropX ?? 0.5);
  const sy = (ih - crop) * (edition.cropY ?? 0.5);

  ctx.save();
  ctx.filter = edition.filter || (idx === 0 ? 'contrast(1.06) saturate(.95)' : 'contrast(1.12) saturate(.7) brightness(.86) hue-rotate(18deg)');
  ctx.drawImage(img, sx, sy, crop, crop, 0, 0, size, size);
  ctx.restore();

  // Subtle atmospheric editorial vignette + edition print markings
  const g = ctx.createRadialGradient(size * .5, size * .5, size * .22, size * .5, size * .5, size * .68);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(8,12,13,.56)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  if (idx > 0) {
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.14;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;
  }

  // Minimal label typography stamped onto the disc face / case insert
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.font = '500 28px "Helvetica Neue", Inter, sans-serif';
  ctx.fillText(brandName.toUpperCase(), 64, 86);
  ctx.textAlign = 'right';
  ctx.fillText(`ED. 0${idx + 1} / 0${total}`, size - 64, 86);

  ctx.textAlign = 'left';
  ctx.font = '500 76px "Helvetica Neue", Inter, sans-serif';
  ctx.fillText(edition.plainTitle, 64, size - 108);
  ctx.font = '500 26px "Helvetica Neue", Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.fillText(`${edition.subtitle}  ·  ${edition.price}`, 64, size - 62);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/* Build glyph atlas for curved orbiting 3D text ribbon */
function buildRingTextMesh(text, radius, colorHex) {
  const chars = [...text];
  const cell = 64;
  const cols = 8;
  const rows = Math.ceil(Math.max(1, chars.length) / cols);
  const atlas = document.createElement('canvas');
  atlas.width = cols * cell;
  atlas.height = rows * cell;
  const ctx = atlas.getContext('2d');
  ctx.clearRect(0, 0, atlas.width, atlas.height);
  ctx.fillStyle = colorHex || '#ffffff';
  ctx.font = '500 40px "Helvetica Neue", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  chars.forEach((ch, i) => {
    const x = (i % cols) * cell + cell / 2;
    const y = Math.floor(i / cols) * cell + cell / 2 + 2;
    ctx.fillText(ch, x, y);
  });

  const tex = new THREE.CanvasTexture(atlas);
  tex.needsUpdate = true;

  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(18, 18);
  const stepAngle = (Math.PI * 2) / Math.max(24, chars.length);

  // Two mirrored passes around the circumference for full Pregap look
  chars.forEach((ch, i) => {
    if (ch === ' ') return;
    const u0 = (i % cols) / cols;
    const u1 = u0 + 1 / cols;
    const v1 = 1 - Math.floor(i / cols) / rows;
    const v0 = v1 - 1 / rows;
    const g = geo.clone();
    const uv = g.attributes.uv;
    uv.setXY(0, u0, v1);
    uv.setXY(1, u1, v1);
    uv.setXY(2, u0, v0);
    uv.setXY(3, u1, v0);

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: .9,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(g, mat);
    const a = -i * stepAngle + Math.PI * 0.65;
    m.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 8);
    m.rotation.z = a - Math.PI / 2;
    m.userData.baseAngle = a;
    group.add(m);
  });
  return group;
}

/* Main Boot Function */
export function bootPregapSite(CONFIG) {
  ensureFonts();
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const stage = document.getElementById('stage');
  const introImg = document.getElementById('intro-still');
  const introOverlay = document.getElementById('intro-overlay');
  const introHotspots = document.getElementById('intro-hotspots');
  const film = document.getElementById('film');
  const glCanvas = document.getElementById('gl');
  const discHit = document.getElementById('disc-hit');
  const pxCanvas = document.getElementById('px');
  const scrollLineFill = document.getElementById('scroll-line-fill');
  const toastEl = document.getElementById('toast');

  const nameEl = document.getElementById('edition-title');
  const listEl = document.getElementById('spec-list');
  const artistEl = document.getElementById('artist-line');
  const btnEl = document.getElementById('buy-btn');
  const btnLabel = document.getElementById('btn-label');
  const btnPrice = document.getElementById('btn-price');
  const bagNav = document.getElementById('nav-bag');
  const pIndex = document.getElementById('p-index');
  const pTrack = document.getElementById('p-track');
  const pTime = document.getElementById('p-time');
  const barFill = document.getElementById('bar-fill');
  const prevBtn = document.getElementById('p-prev');
  const pauseBtn = document.getElementById('p-pause');
  const nextBtn = document.getElementById('p-next');
  const caseHot = document.getElementById('case-hot');

  const px = createPixelEngine(pxCanvas, stage);

  /* Stage Scaling (1600 × 900 letterbox-free) */
  let stageW = 1600, stageH = 900, stageK = 1;
  let filmCut = [0, 0, 1600, 900];
  let discCX = 411, discCY = 448;
  const DISC_R = 312;

  function resize() {
    stageK = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    stageW = window.innerWidth / stageK;
    stageH = window.innerHeight / stageK;
    const dx = stageW - 1600;
    const dy = stageH - 900;
    stage.style.width = `${stageW}px`;
    stage.style.height = `${stageH}px`;
    stage.style.transform = `scale(${stageK})`;
    stage.style.setProperty('--dx', `${dx}px`);
    stage.style.setProperty('--dy', `${dy}px`);

    // 16:9 cover math for film
    const fk = Math.max(stageW / 16, stageH / 9);
    const W = 16 * fk, H = 9 * fk;
    film.style.width = `${W}px`;
    film.style.height = `${H}px`;
    filmCut = [stageW - W, stageH - H, W, H];

    discCX = 411 + dx * .3;
    discCY = 448 + dy * .5;
    discHit.style.left = `${discCX - DISC_R}px`;
    discHit.style.top = `${discCY - DISC_R}px`;
    discHit.style.width = `${DISC_R * 2}px`;
    discHit.style.height = `${DISC_R * 2}px`;

    px.resize(stageW, stageH, stageK);
    if (renderer && camera) {
      const D = 2600;
      camera.fov = (2 * Math.atan(stageH / 2 / D)) * (180 / Math.PI);
      camera.aspect = stageW / stageH;
      camera.position.set(0, 0, D);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(2, Math.max(0.75, (window.devicePixelRatio || 1) * stageK)));
      renderer.setSize(stageW, stageH, false);
    }
  }

  /* Toast helper */
  let toastTimer = 0;
  function showToast(title, body) {
    toastEl.innerHTML = `<strong>${title}</strong>${body}`;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
  }

  /* Video prefetch as Blob URL for instant scrubbing */
  let seeking = false, wantFrame = -1, curFrame = -1;
  const FPS = CONFIG.fps || 24;
  const FRAMES = CONFIG.frames || 120;

  fetch(CONFIG.filmUrl)
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
    .then(buf => {
      film.src = URL.createObjectURL(new Blob([buf], { type: 'video/mp4' }));
      film.load();
    })
    .catch(() => {
      // Fallback straight URL (works under local http or file:// where supported)
      film.src = CONFIG.filmUrl;
      film.load();
    });

  film.addEventListener('seeked', () => {
    seeking = false;
    if (wantFrame !== curFrame && wantFrame >= 0) seekTo(wantFrame);
  });

  function seekTo(frame) {
    wantFrame = frame;
    if (seeking || film.readyState < 1) return;
    curFrame = frame;
    seeking = true;
    const t = Math.min(Math.max(0, (frame + 0.5) / FPS), Math.max(0, (film.duration || 5) - 0.04));
    try { film.currentTime = t; } catch { seeking = false; }
  }

  /* Auto-scroll ride() */
  let rideRaf = 0;
  function runEase(k) { return k < 0.2 ? (k * k) / 0.36 : (k - 0.1) / 0.9; }
  function ride(to, ms) {
    cancelAnimationFrame(rideRaf);
    const fromY = window.scrollY;
    const maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const toY = to * maxY;
    const t0 = performance.now();
    const forward = toY >= fromY;
    function step(now) {
      const k = clamp((now - t0) / ms, 0, 1);
      const e = forward ? runEase(k) : 1 - runEase(1 - k);
      window.scrollTo(0, fromY + (toY - fromY) * e);
      if (k < 1) rideRaf = requestAnimationFrame(step);
    }
    rideRaf = requestAnimationFrame(step);
  }
  const cancelRide = () => { if (rideRaf) { cancelAnimationFrame(rideRaf); rideRaf = 0; } };
  ['wheel', 'pointerdown', 'keydown', 'touchstart'].forEach(ev =>
    window.addEventListener(ev, cancelRide, { passive: true })
  );

  /* Scroll spring state */
  let scrollX = 0, scrollV = 0;
  let cdOn = false, shopIn = false, shopDim = false;

  const introBg = document.getElementById('intro-still-bg');
  const applyIntroBg = (op) => {
    if (introBg) {
      introBg.style.opacity = String(op);
      introBg.style.visibility = op <= 0.002 ? 'hidden' : 'visible';
    }
  };
  function applyScrollVisuals(p) {
    scrollLineFill.style.transform = `scaleY(${clamp(p, 0, 1)})`;
    const e = smoothstep(0.05, 0.95, p);
    const q = smoothstep(0.65, 0.87, p);

    film.style.transform = `translate(${filmCut[0] * (0.6 + 0.4 * e) - filmCut[2] * 0.01 * q}px, ${filmCut[1] * 0.4 - filmCut[3] * 0.01 * q}px) scale(${1 + 0.02 * q})`;

    const introOp = 1 - smoothstep(0.008, 0.022, p);
    introImg.style.opacity = String(introOp);
    introImg.style.visibility = introOp <= 0.002 ? 'hidden' : 'visible';
    if (introBg) {
      introBg.style.opacity = String(introOp);
      introBg.style.visibility = introOp <= 0.002 ? 'hidden' : 'visible';
    }
    introOverlay.style.opacity = String(1 - smoothstep(0, 0.12, p));
    introHotspots.classList.toggle('active', p < 0.03);

    const fVal = brake((p - 0.02) / 0.98);
    const targetFrame = Math.round(mapFilm(fVal) * (FRAMES - 1));
    if (targetFrame !== wantFrame) seekTo(targetFrame);

    const raw = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

    if (!cdOn && p > 0.655 && raw > 0.655) {
      cdOn = true; stage.classList.add('cd-on');
    } else if (cdOn && raw < 0.6) {
      cdOn = false; stage.classList.remove('cd-on');
    }

    if (!shopDim && p > 0.72) {
      shopDim = true; stage.classList.add('shop-dim');
    } else if (shopDim && raw < 0.64) {
      shopDim = false; stage.classList.remove('shop-dim');
    }

    if (!shopIn && p > 0.74 && raw > 0.72) {
      shopIn = true; stage.classList.add('shop-in');
      renderEdition(edIdx, true);
    } else if (shopIn && raw < 0.67) {
      shopIn = false; stage.classList.remove('shop-in');
    }
  }

  /* ===================== THREE.JS 3D DISC + JEWEL CASE ===================== */
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, alpha: true, antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 16 / 9, 10, 6000);

  const amb = new THREE.AmbientLight(0xffffff, 1.35);
  scene.add(amb);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-400, 500, 1200);
  scene.add(key);
  const rim = new THREE.DirectionalLight(new THREE.Color(CONFIG.accentHex || '#a8d6ff'), 1.35);
  rim.position.set(500, -250, 700);
  scene.add(rim);

  const accentVec = new THREE.Color(CONFIG.accentHex || '#9cd2ff');

  /* Custom Pregap holographic diffraction shader */
  function createHoloMaterial() {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.FrontSide,
      uniforms: {
        uTime: { value: 0 },
        uTint: { value: new THREE.Vector3(accentVec.r, accentVec.g, accentVec.b) }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uTint;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;

        vec3 spectrum(float x) {
          vec3 c = 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.33, 0.67)));
          return mix(vec3(dot(c, vec3(0.33))), c, 0.78);
        }

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0 || r < 0.125) discard;

          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          vec3 R = reflect(-V, N);

          // Base environment vertical gradient
          float ev = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 env = mix(vec3(0.30, 0.35, 0.35), vec3(0.58, 0.62, 0.65), smoothstep(0.0, 0.55, ev));
          env = mix(env, vec3(0.95, 0.97, 1.0), smoothstep(0.55, 1.0, ev));
          float hot = pow(max(0.0, dot(R, normalize(vec3(-0.5, 0.45, 0.74)))), 14.0);
          env += vec3(hot * 0.72);

          vec3 col = env * 0.74 + 0.12;
          float alpha = 1.0;

          if (r < 0.30) {
            // Transparent center hub with machined rings
            alpha = 0.24;
            float ring = smoothstep(0.008, 0.0, abs(r - 0.29)) + smoothstep(0.007, 0.0, abs(r - 0.135));
            col = mix(col, vec3(0.96, 0.98, 1.0), clamp(ring, 0.0, 1.0));
            alpha = max(alpha, clamp(ring * 0.92, 0.0, 1.0));
          } else if (r < 0.385) {
            // Mirror clamp ring
            col = env * 1.15;
            float groove = smoothstep(0.006, 0.0, abs(r - 0.335));
            col *= (1.0 - groove * 0.5);
          } else {
            // Data band: anisotropic diffraction rainbow + micro-grooves
            vec3 T = normalize(vec3(-p.y, p.x, 0.0001));
            vec3 H1 = normalize(normalize(vec3(-0.7, 0.55, 0.9)) + V);
            vec3 H2 = normalize(normalize(vec3(0.8, -0.45, 0.85)) + V);
            vec3 H3 = normalize(normalize(vec3(0.15, 0.85, 0.7)) + V);
            vec3 H4 = normalize(normalize(vec3(-0.55, -0.7, 0.75)) + V);

            float th1 = dot(T, H1);
            float th2 = dot(T, H2);
            float th3 = dot(T, H3);
            float th4 = dot(T, H4);

            float l1 = exp(-pow(th1 * 3.9, 2.0));
            float l2 = exp(-pow(th2 * 3.9, 2.0));
            float l3 = exp(-pow(th3 * 3.5, 2.0));
            float l4 = exp(-pow(th4 * 3.5, 2.0));

            vec3 s1 = spectrum(abs(dot(R, H1)) * 2.1 + r * 0.35 + uTime * 0.06);
            vec3 s2 = spectrum(abs(dot(R, H2)) * 2.1 + r * 0.35 + 0.42);
            vec3 s3 = spectrum(abs(dot(R, H3)) * 1.9 + r * 0.25 + 0.18);
            vec3 s4 = spectrum(abs(dot(R, H4)) * 1.9 + r * 0.25 + 0.74);

            col += (s1 * l1 + s2 * l2) * 0.82 + (s3 * l3 + s4 * l4) * 0.42;
            col += uTint * (l1 + l2) * 0.18;
            col += vec3(1.0) * (exp(-pow(th1 * 13.0, 2.0)) * 0.52 + exp(-pow(th2 * 13.0, 2.0)) * 0.44);
            col += vec3(0.95) * (exp(-pow(th1 * 2.3, 2.0)) * 0.14);

            float groove = 0.96 + 0.04 * sin(r * 620.0);
            col *= groove;
            if (r > 0.975) col = mix(col, vec3(0.92, 0.95, 0.98), 0.7);
          }

          col = col / (1.0 + 0.16 * col);
          col = pow(max(col, 0.0), vec3(0.92));
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  /* Create 2 alternating disc units (front = holo, back = printed edition art + ring text) */
  const holoMat = createHoloMaterial();
  const discUnits = [0, 1].map(() => {
    const unit = new THREE.Group();
    const body = new THREE.Group();

    const frontGeo = new THREE.RingGeometry(DISC_R * 0.125, DISC_R, 128);
    // Remap RingGeometry UVs to 0..1 across full circle
    const fPos = frontGeo.attributes.position;
    const fUv = frontGeo.attributes.uv;
    for (let i = 0; i < fPos.count; i++) {
      fUv.setXY(i, fPos.getX(i) / (DISC_R * 2) + 0.5, fPos.getY(i) / (DISC_R * 2) + 0.5);
    }
    const front = new THREE.Mesh(frontGeo, holoMat);
    front.position.z = 3.2;

    const backGeo = frontGeo.clone();
    const backMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.35,
      side: THREE.FrontSide
    });
    const back = new THREE.Mesh(backGeo, backMat);
    back.rotation.y = Math.PI;
    back.position.z = -3.2;

    const edge = new THREE.Mesh(
      new THREE.CylinderGeometry(DISC_R, DISC_R, 6.4, 96, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xdfe6ea, roughness: 0.2, metalness: 0.85, transparent: true, opacity: 0.9 })
    );
    edge.rotation.x = Math.PI / 2;

    const ribbonHolder = new THREE.Group();

    body.add(front, back, edge);
    unit.add(body, ribbonHolder);
    scene.add(unit);
    return { unit, body, backMat, ribbonHolder, ribbon: null };
  });

  /* 3D Hinged Jewel / Edition Case (bottom col 7) */
  const casePivot = new THREE.Group();
  const caseW = 104, caseH = 92, caseD = 12;
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(caseW, caseH, caseD * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x111516, roughness: 0.4, metalness: 0.35 })
  );
  const trayBackMat = new THREE.MeshStandardMaterial({ color: 0x181c1d, roughness: 0.5 });
  const trayBack = new THREE.Mesh(new THREE.PlaneGeometry(caseW - 4, caseH - 4), trayBackMat);
  trayBack.position.z = -caseD * 0.29;
  trayBack.rotation.y = Math.PI;

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 12, 5, 20),
    new THREE.MeshStandardMaterial({ color: 0x262c2e, roughness: 0.35, metalness: 0.4 })
  );
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 3;

  const lidHinge = new THREE.Group();
  lidHinge.position.set(-caseW / 2, 0, caseD * 0.35);

  const coverMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lidPlate = new THREE.Mesh(new THREE.PlaneGeometry(caseW - 3, caseH - 3), coverMat);
  lidPlate.position.set(caseW / 2, 0, 2.2);

  const lidGlass = new THREE.Mesh(
    new THREE.BoxGeometry(caseW, caseH, 2.2),
    new THREE.MeshBasicMaterial({
      color: 0xeef4f7, transparent: true, opacity: 0.12, depthWrite: false
    })
  );
  lidGlass.position.set(caseW / 2, 0, 0.5);

  lidHinge.add(lidPlate, lidGlass);
  casePivot.add(tray, trayBack, hub, lidHinge);
  scene.add(casePivot);

  /* Add subtle silver rim around jewel case so it catches light crisply */
  const caseFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(caseW + 1, caseH + 1, caseD * 0.6)),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
  );
  casePivot.add(caseFrame);

  /* Load concept hero frame and synthesize 2 distinct edition cover textures (cached) */
  const editionTextures = [];
  const ringCache = [];
  CONFIG.editions.forEach((ed, i) => {
    ringCache[i] = buildRingTextMesh(ed.ringText, DISC_R + 28, '#ffffff');
  });

  const sourceImg = new Image();
  sourceImg.crossOrigin = 'anonymous';
  sourceImg.src = CONFIG.introUrl;
  sourceImg.onload = () => {
    CONFIG.editions.forEach((ed, i) => {
      const tex = buildEditionCoverTexture(sourceImg, ed, i, CONFIG.editions.length, CONFIG.brand, CONFIG.accentHex || '#9cd2ff');
      editionTextures[i] = tex;
    });
    syncTextures();
  };

  function syncTextures() {
    const u0 = discUnits[0];
    if (editionTextures[edIdx]) {
      u0.backMat.map = editionTextures[edIdx];
      u0.backMat.needsUpdate = true;
      coverMat.map = editionTextures[edIdx];
      coverMat.needsUpdate = true;
      trayBackMat.map = editionTextures[edIdx];
      trayBackMat.needsUpdate = true;
    }
    const nextRibbon = ringCache[edIdx];
    if (u0.ribbon !== nextRibbon) {
      if (u0.ribbon) u0.ribbonHolder.remove(u0.ribbon);
      u0.ribbon = nextRibbon;
      if (u0.ribbon) u0.ribbonHolder.add(u0.ribbon);
    }
  }

  /* Disc spin, drag, parallax tilt & ribbon chain physics */
  let edIdx = 0;
  let bagCount = 0;
  let spinAngle = 0;
  let spinVel = 0;
  let autoSpin = !REDUCED;
  let ptrX = 0, ptrY = 0;
  let tiltX = 0, tiltY = 0;
  let ribbonLag = 0;
  let dragActive = false, dragLastX = 0, dragLastT = 0;
  let caseHover = false, caseMX = 0, caseMY = 0;
  let caseSpinTarget = 0, caseSpin = 0;
  let switchAnim = 0; // 0 = resting, >0 = switching
  let bagAnim = 0;    // 0 = idle, 0..1 = fly-into-case timeline
  let lidDip = 0, lidDipV = 0;

  window.addEventListener('pointermove', e => {
    ptrX = (e.clientX / window.innerWidth) * 2 - 1;
    ptrY = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  discHit.addEventListener('pointerdown', e => {
    dragActive = true;
    dragLastX = e.clientX;
    dragLastT = performance.now();
    discHit.setPointerCapture(e.pointerId);
  });
  discHit.addEventListener('pointermove', e => {
    if (!dragActive) return;
    const now = performance.now();
    const dx = e.clientX - dragLastX;
    const dt = Math.max(0.008, (now - dragLastT) / 1000);
    spinAngle += dx * 0.0085;
    spinVel = clamp((dx * 0.0085) / dt, -18, 18);
    dragLastX = e.clientX;
    dragLastT = now;
  });
  discHit.addEventListener('pointerup', () => { dragActive = false; });
  discHit.addEventListener('wheel', e => {
    if (!cdOn) return;
    e.preventDefault();
    spinVel = clamp(spinVel + e.deltaY * 0.012, -16, 16);
  }, { passive: false });

  caseHot.addEventListener('pointerenter', () => { caseHover = true; });
  caseHot.addEventListener('pointerleave', () => { caseHover = false; });
  caseHot.addEventListener('pointermove', e => {
    const r = caseHot.getBoundingClientRect();
    caseMX = ((e.clientX - r.left) / r.width) * 2 - 1;
    caseMY = ((e.clientY - r.top) / r.height) * 2 - 1;
  });
  caseHot.addEventListener('click', () => goEdition(1));

  /* Shop UI State & Interactions */
  let previewTimer = 0, previewStart = 0, previewActive = false;

  function renderEdition(idx, stagger = false) {
    const ed = CONFIG.editions[idx];
    syncTextures();

    px.dissolveTitle(nameEl, ed.titleHtml, { delay: stagger ? 40 : 0, sweep: 440 });

    listEl.innerHTML = ed.items.map((it, i) =>
      `<span data-i="${i}">${it.label}<sup>${String(i + 1).padStart(2, '0')}</sup></span>`
    ).join(' ');

    listEl.querySelectorAll('span').forEach(sp => {
      const i = Number(sp.dataset.i);
      sp.addEventListener('mouseenter', () => {
        listEl.classList.add('dimmed');
        sp.classList.add('active');
        startPreview(ed.items[i], i);
      });
      sp.addEventListener('mouseleave', () => {
        listEl.classList.remove('dimmed');
        sp.classList.remove('active');
        stopPreview(ed.items[0], 0);
      });
    });

    px.typeText(artistEl, ed.subtitle, { delay: stagger ? 220 : 60, speed: 12 });
    px.typeText(btnPrice, ed.price, { delay: stagger ? 240 : 60, speed: 18 });
    px.typeText(pIndex, `${CONFIG.unitLabel || 'Edition'} ${idx + 1} of ${CONFIG.editions.length}`, { delay: stagger ? 280 : 80, speed: 14 });
    px.typeText(pTrack, `01 ${ed.items[0].label}`, { delay: stagger ? 320 : 100, speed: 10 });
    px.typeText(pTime, ed.items[0].metric, { delay: stagger ? 360 : 120, speed: 16 });
    barFill.style.transition = 'transform 300ms cubic-bezier(.23,1,.32,1)';
    barFill.style.transform = 'scaleX(0)';
  }

  function startPreview(item, i) {
    clearInterval(previewTimer);
    previewActive = true;
    previewStart = performance.now();
    px.typeText(pTrack, `${String(i + 1).padStart(2, '0')} ${item.label}`, { speed: 9 });
    pTime.textContent = '0:00';
    barFill.style.transition = 'none';
    barFill.style.transform = 'scaleX(0)';
    requestAnimationFrame(() => {
      barFill.style.transition = 'transform 15s linear';
      barFill.style.transform = 'scaleX(1)';
    });
    previewTimer = setInterval(() => {
      if (!previewActive) return;
      const el = ((performance.now() - previewStart) / 1000) % 15;
      pTime.textContent = fmtTime(el);
    }, 200);
  }

  function stopPreview(firstItem) {
    previewActive = false;
    clearInterval(previewTimer);
    barFill.style.transition = 'transform 420ms cubic-bezier(.23,1,.32,1)';
    barFill.style.transform = 'scaleX(0)';
    pTime.textContent = firstItem.metric;
  }

  function goEdition(dir) {
    edIdx = (edIdx + dir + CONFIG.editions.length) % CONFIG.editions.length;
    caseSpinTarget += dir * Math.PI * 2;
    spinVel += dir * 4.8;
    switchAnim = 1;
    renderEdition(edIdx, false);
  }

  prevBtn.addEventListener('click', () => goEdition(-1));
  nextBtn.addEventListener('click', () => goEdition(1));
  pauseBtn.addEventListener('click', () => {
    autoSpin = !autoSpin;
    pauseBtn.setAttribute('aria-label', autoSpin ? 'Pause spin' : 'Resume spin');
    pauseBtn.innerHTML = autoSpin
      ? `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3.5" height="12"/><rect x="9.5" y="2" width="3.5" height="12"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2l10 6-10 6z"/></svg>`;
  });

  btnEl.addEventListener('click', () => {
    if (bagAnim > 0) return;
    bagAnim = 0.001;
    bagCount++;
    px.typeText(btnLabel, 'Added', { speed: 12 });
    px.typeText(bagNav, `Bag ${bagCount}`, { delay: 140, speed: 16 });
    setTimeout(() => {
      px.typeText(btnLabel, 'Add to bag', { speed: 12 });
    }, 1150);
  });

  /* Nav & Intro Hotspots */
  document.getElementById('nav-brand').addEventListener('click', () => ride(0, 2000));
  document.getElementById('nav-1').addEventListener('click', () => goEdition(1));
  document.getElementById('nav-2').addEventListener('click', () => showToast(CONFIG.brand.toUpperCase(), CONFIG.infoNote));
  document.getElementById('nav-bag').addEventListener('click', () =>
    showToast(`Bag (${bagCount})`, bagCount === 0 ? `Your ${CONFIG.brand} bag is empty. Add an edition to watch it pack into the 3D case.` : `${bagCount} serialized ${CONFIG.brand} ${CONFIG.unitLabel || 'edition'}${bagCount > 1 ? 's' : ''} packed & ready for dispatch.`)
  );
  document.getElementById('hs-play').addEventListener('click', () => ride(1, 3200));
  document.getElementById('hs-nav1').addEventListener('click', () => ride(1, 2800));
  document.getElementById('hs-nav2').addEventListener('click', () => showToast(CONFIG.brand.toUpperCase(), CONFIG.infoNote));
  document.getElementById('hs-bag').addEventListener('click', () => ride(1, 2800));

  /* Animation Loop */
  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;

    // 240 Hz spring scroll smoothing
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const raw = window.scrollY / maxScroll;
    const sub = Math.max(1, Math.round(dt * 240));
    const h = dt / sub;
    for (let i = 0; i < sub; i++) {
      scrollV += ((raw - scrollX) * 60 - scrollV * 15.5) * h;
      scrollX += scrollV * h;
    }
    if (Math.abs(raw - scrollX) < 2e-4 && Math.abs(scrollV) < 2e-3) {
      scrollX = raw; scrollV = 0;
    }
    applyScrollVisuals(scrollX);

    // 3D world positions mapped 1:1 to stage coordinates
    if (cdOn || bagAnim > 0) {
      holoMat.uniforms.uTime.value = now * 0.001;

      const baseSpeed = autoSpin ? 1.15 : 0;
      if (!dragActive) {
        spinVel += (baseSpeed - spinVel) * (1 - Math.exp(-dt * 2.2));
        spinAngle += spinVel * dt;
      }

      tiltX += (ptrX * 0.22 - tiltX) * (1 - Math.exp(-dt * 6));
      tiltY += (ptrY * 0.16 - tiltY) * (1 - Math.exp(-dt * 6));
      ribbonLag += ((spinAngle - ribbonLag) * (1 - Math.exp(-dt * 4.5)));
      const lagDiff = clamp(spinAngle - ribbonLag, -1.6, 1.6);

      if (switchAnim > 0) switchAnim = Math.max(0, switchAnim - dt * 1.4);

      const u0 = discUnits[0], u1 = discUnits[1];
      const worldDiscX = discCX - stageW / 2;
      const worldDiscY = stageH / 2 - discCY;

      // Case placement (col 7, bottom area)
      const caseStageX = 938 + (stageW - 1600) * 0.72 + 54;
      const caseStageY = 676 + (stageH - 900) * 1.0 + 47;
      const caseWX = caseStageX - stageW / 2;
      const caseWY = stageH / 2 - caseStageY;

      caseSpin += (caseSpinTarget - caseSpin) * (1 - Math.exp(-dt * 5.2));
      const grow = bagAnim > 0 ? 1 + Math.sin(Math.min(1, bagAnim) * Math.PI) * 0.55 : (caseHover ? 1.06 : 1);
      casePivot.position.set(caseWX, caseWY, 120);
      casePivot.scale.setScalar(grow);
      casePivot.rotation.set(
        caseHover ? -caseMY * 0.42 : -0.1,
        -0.32 + (caseHover ? caseMX * 0.34 : 0) + caseSpin,
        0
      );

      // Bag fly-into-case timeline (quadratic Bézier arc!)
      if (bagAnim > 0) {
        bagAnim += dt * 0.92;
        if (bagAnim < 0.72) {
          const t = bagAnim / 0.72;
          const easeT = t * t * (3 - 2 * t);
          // Lid opens first
          lidHinge.rotation.y = -0.7 * Math.PI * smoothstep(0, 0.35, t) * (1 - smoothstep(0.68, 1, t));
          const p0x = worldDiscX, p0y = worldDiscY, p0z = 0;
          const pcx = (worldDiscX + caseWX) * 0.5, pcy = Math.max(worldDiscY, caseWY) + 340, pcz = 240;
          const p1x = caseWX, p1y = caseWY, p1z = 122;
          const omt = 1 - easeT;
          u0.unit.position.set(
            omt * omt * p0x + 2 * omt * easeT * pcx + easeT * easeT * p1x,
            omt * omt * p0y + 2 * omt * easeT * pcy + easeT * easeT * p1y,
            omt * omt * p0z + 2 * omt * easeT * pcz + easeT * easeT * p1z
          );
          u0.unit.scale.setScalar(1 - easeT * 0.85);
          u0.body.rotation.set(0.16 + tiltY, tiltX + easeT * 2.2, spinAngle);
        } else {
          // Lid snaps shut with bounce + next disc slides in
          const closeT = (bagAnim - 0.72) / 0.28;
          lidDipV += ((0 - lidDip) * 420 - lidDipV * 14) * dt;
          lidDip += lidDipV * dt;
          lidHinge.rotation.y = (-0.7 * Math.PI * Math.max(0, 1 - closeT * 2.5)) + lidDip;
          u0.unit.scale.setScalar(0.0001);
          if (bagAnim >= 1.15) {
            bagAnim = 0;
            lidHinge.rotation.y = 0;
            u0.unit.scale.setScalar(1);
            goEdition(1);
          }
        }
      } else {
        lidHinge.rotation.y = 0;
        const sw = Math.sin(switchAnim * Math.PI);
        u0.unit.position.set(worldDiscX + sw * 95, worldDiscY - sw * 130, 0);
        u0.unit.scale.setScalar(1 - sw * 0.14);
        u0.body.rotation.set(0.16 + tiltY, tiltX + Math.sin(now * 0.0007) * 0.12, -0.1 + spinAngle);
      }

      // Orbiting text ribbon lags behind like a spring chain
      if (u0.ribbon) {
        u0.ribbonHolder.rotation.set(0.16 + tiltY * 0.7, tiltX * 0.8, -0.1 + ribbonLag * 0.65);
        const flare = 1 + Math.min(0.24, Math.abs(lagDiff) * 0.12);
        u0.ribbonHolder.scale.setScalar(flare);
      }

      // Incoming second disc tucked off-stage until switch
      u1.unit.visible = false;

      renderer.render(scene, camera);
    }

    requestAnimationFrame(loop);
  }

  resize();
  window.addEventListener('resize', resize);
  applyScrollVisuals(0);
  requestAnimationFrame(loop);
}

/**
 * BRAILLENG — living scene engine + page effects
 * - The girl "reads": both hands sweep along the Braille lines, dots light up
 *   under her fingertips, her head follows, and the page flips after two lines.
 * - She scrolls with the page; scrolling faster makes her read faster and
 *   swings her pigtails.
 * - Cursor parallax on every landscape layer.
 * - Page effects: scroll reveal, card tilt + spotlight, magnetic/ripple buttons,
 *   progress bar, sparkle trail.
 */
(function () {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const smooth = (u) => u * u * (3 - 2 * u);

  /* =========================== SCENE =========================== */
  function initScene() {
    const svg = $('#brailleng-animated-svg');
    if (!svg) return;

    const g = (id) => document.getElementById(id);
    const rig = g('reader-character-rig'), head = g('girl-head-look');
    const readL = g('read-left'), readR = g('read-right');
    const pigL = g('pig-l'), pigR = g('pig-r'), flip = g('page-flip');
    const layers = {
      sun: g('px-sun'), ca: g('px-cloud-a'), cb: g('px-cloud-b'), cc: g('px-cloud-c'),
      hills: g('px-hills'), hills2: g('px-hills2'), tree: g('px-tree'), house: g('px-house'), meadow: g('px-meadow')
    };

    // Dots + fingertip positions (SVG units, inside the rig)
    const dots = $$('.b-dot', svg).map((el) => ({
      el, x: +el.getAttribute('cx'), y: +el.getAttribute('cy'), lit: false
    }));
    const tipsL = [[255, 486], [226, 478]];
    const tipsR = [[745, 486], [774, 478]];

    // Reading path (offset of each hand from its resting pose)
    const PATH_L = { a1: [-45, -30], b1: [100, 36], a2: [-55, 48], b2: [85, 143] };
    const PATH_R = { a1: [-135, 53], b1: [65, -2], a2: [-65, 153], b2: [55, 53] };

    function readOffset(p, P) {
      let a, b, u;
      if (p < 0.42)      { a = P.a1; b = P.b1; u = p / 0.42; }
      else if (p < 0.50) { a = P.b1; b = P.a2; u = smooth((p - 0.42) / 0.08); }
      else if (p < 0.92) { a = P.a2; b = P.b2; u = (p - 0.50) / 0.42; }
      else               { a = P.b2; b = P.a1; u = smooth((p - 0.92) / 0.08); }
      return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
    }

    // Scale of SVG units -> screen px (preserveAspectRatio "slice")
    let s = 1;
    const measure = () => {
      const r = svg.getBoundingClientRect();
      s = Math.max(r.width / 1000, r.height / 800) || 1;
    };
    measure();
    window.addEventListener('resize', measure);

    let mx = 0, my = 0, cx = 0, cy = 0;
    let scrollT = window.scrollY, scrollC = window.scrollY, prevScroll = window.scrollY;
    let vel = 0, speed = 1, phase = 0, flipped = false, pigA = 0, pigV = 0;
    let last = performance.now();

    window.addEventListener('mousemove', (e) => {
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
    window.addEventListener('scroll', () => { scrollT = window.scrollY; }, { passive: true });

    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      cx = lerp(cx, mx, 0.07); cy = lerp(cy, my, 0.07);
      scrollC = lerp(scrollC, scrollT, 0.09);
      const rawVel = scrollC - prevScroll; prevScroll = scrollC;
      vel = lerp(vel, rawVel, 0.2);

      // ---- girl scrolls with the page (parallax: ~42% of scroll speed)
      const k = document.body.classList.contains('portal-boy') ? 1 : 0.42; // boy leaves with the page
      const up = (scrollC * k) / s;
      const ry = -up + cy * 7;
      if (rig) rig.style.transform =
        `translate(${(cx * 14).toFixed(2)}px, ${ry.toFixed(2)}px) rotate(${(cx * 0.9).toFixed(3)}deg)`;

      // ---- reading choreography (faster when you scroll fast)
      const targetSpeed = reduce ? 0.4 : 1 + Math.min(Math.abs(vel) / 10, 3.5);
      speed = lerp(speed, targetSpeed, 0.08);
      phase += (dt / 9) * speed;
      if (phase >= 1) { phase -= 1; flipped = false; }
      if (!flipped && phase > 0.93 && flip) {
        flipped = true;
        flip.classList.remove('flipping'); void flip.getBBox(); flip.classList.add('flipping');
      }
      const t = now / 1000;
      const oL = readOffset(phase, PATH_L), oR = readOffset(phase, PATH_R);
      const wob = Math.sin(t * 9) * 1.2;
      if (readL) readL.style.transform = `translate(${(oL[0] + cx * 5).toFixed(2)}px, ${(oL[1] + wob).toFixed(2)}px)`;
      if (readR) readR.style.transform = `translate(${(oR[0] + cx * 5).toFixed(2)}px, ${(oR[1] - wob).toFixed(2)}px)`;

      // ---- head follows the reading + looks toward the cursor, dips when scrolling
      if (head) {
        const readAng = ((oL[0] + 45) / 145 - 0.5) * 5;
        const dip = clamp(vel * 0.35, -9, 9);
        head.style.transform =
          `translate(${(cx * 6).toFixed(2)}px, ${(dip + cy * 3).toFixed(2)}px) rotate(${(readAng + cx * 3.5).toFixed(2)}deg)`;
      }

      // ---- pigtails: spring that swings when scrolling
      pigV += (clamp(-vel * 0.55, -14, 14) - pigA) * 0.12; pigV *= 0.82; pigA += pigV;
      if (pigL) pigL.style.transform = `rotate(${pigA.toFixed(2)}deg)`;
      if (pigR) pigR.style.transform = `rotate(${(-pigA).toFixed(2)}deg)`;

      // ---- dots glow when a fingertip touches them
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const tips = d.x < 500 ? tipsL : tipsR, o = d.x < 500 ? oL : oR;
        let near = false;
        for (let k = 0; k < tips.length; k++) {
          const dx = tips[k][0] + o[0] - d.x, dy = tips[k][1] + o[1] - d.y;
          if (dx * dx + dy * dy < 30 * 30) { near = true; break; }
        }
        if (near !== d.lit) { d.lit = near; d.el.classList.toggle('lit', near); }
      }

      // ---- multi-plane background parallax
      const set = (el, x, y) => { if (el) el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`; };
      const sc = scrollC / s;
      set(layers.sun, -cx * 16, -cy * 9 - sc * 0.05);
      set(layers.ca, cx * 10, -sc * 0.07);
      set(layers.cb, cx * 26, -sc * 0.10);
      set(layers.cc, -cx * 26, -sc * 0.12);
      set(layers.hills, -cx * 8, -cy * 3 - sc * 0.08);
      set(layers.hills2, -cx * 10, -cy * 4 - sc * 0.09);
      set(layers.tree, -cx * 14, -cy * 6 - sc * 0.10);
      set(layers.house, -cx * 12, -cy * 5 - sc * 0.11);
      set(layers.meadow, -cx * 6, -sc * 0.26);

      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ======================== PAGE EFFECTS ======================== */
  function initPageEffects() {
    // progress bar + header shadow
    const bar = document.createElement('div'); bar.id = 'fx-progress'; document.body.appendChild(bar);
    const header = $('header');
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? clamp(window.scrollY / max, 0, 1) : 0})`;
      if (header) header.classList.toggle('fx-scrolled', window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

    // scroll reveal
    const roots = '#page-landing, #page-auth';
    const sel = roots.split(',').map((r) => `${r.trim()} .glass-panel-elevated, ${r.trim()} .glass-panel, ${r.trim()} h1, ${r.trim()} h2, ${r.trim()} h3, ${r.trim()} footer`).join(',');
    const cand = $$(sel);
    const targets = cand.filter((el) => !cand.some((o) => o !== el && o.contains(el)));
    if (!reduce && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const el = en.target; io.unobserve(el);
          const idx = Array.from(el.parentElement.children).indexOf(el);
          el.style.animationDelay = Math.min(idx * 70, 280) + 'ms';
          el.classList.add('fx-in');
          el.addEventListener('animationend', () => {
            el.classList.remove('fx-pre', 'fx-in'); el.style.animationDelay = '';
          }, { once: true });
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
      targets.forEach((el) => { el.classList.add('fx-pre'); io.observe(el); });
    }

    // tilt + spotlight cards
    const fine = window.matchMedia('(pointer: fine)').matches;
    if (fine && !reduce) {
      $$('#page-landing .glass-panel-elevated, #page-auth .glass-panel-elevated').forEach((card) => {
        if (card.querySelector('input, textarea, select')) { addSpot(card); return; }
        card.classList.add('fx-tilt'); addSpot(card);
        card.addEventListener('mousemove', (e) => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
          card.style.transform = `perspective(900px) rotateX(${((0.5 - py) * 3.2).toFixed(2)}deg) rotateY(${((px - 0.5) * 3.8).toFixed(2)}deg)`;
        });
        card.addEventListener('mouseleave', () => { card.style.transform = ''; });
      });
    }
    function addSpot(card) {
      if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
      const spot = document.createElement('div'); spot.className = 'fx-spot'; card.appendChild(spot);
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        spot.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        spot.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
      card.classList.add('fx-hasspot');
      if (!card.classList.contains('fx-tilt')) card.classList.add('fx-tilt'), card.style.transformStyle = 'flat';
    }

    // buttons: ripple + magnetic pull
    $$('#page-landing button, #page-auth button').forEach((btn) => {
      btn.classList.add('fx-btn');
      btn.addEventListener('click', (e) => {
        const r = btn.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
        const rip = document.createElement('span'); rip.className = 'fx-ripple';
        rip.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
        btn.appendChild(rip); setTimeout(() => rip.remove(), 700);
      });
      if (fine && !reduce) {
        btn.addEventListener('mousemove', (e) => {
          const r = btn.getBoundingClientRect();
          btn.style.translate = `${((e.clientX - r.left - r.width / 2) * 0.12).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * 0.2).toFixed(1)}px`;
        });
        btn.addEventListener('mouseleave', () => { btn.style.translate = ''; });
      }
    });

    // sparkle trail (tiny braille dots following the cursor)
    if (fine && !reduce) {
      const cv = document.createElement('canvas'); cv.id = 'fx-trail'; document.body.appendChild(cv);
      const ctx = cv.getContext('2d'); let parts = [];
      const fit = () => { cv.width = innerWidth; cv.height = innerHeight; };
      fit(); window.addEventListener('resize', fit);
      let lx = 0, ly = 0;
      window.addEventListener('mousemove', (e) => {
        const d = Math.hypot(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY;
        if (d < 4) return;
        parts.push({ x: lx + (Math.random() - .5) * 8, y: ly + (Math.random() - .5) * 8, vx: (Math.random() - .5) * .6,
          vy: -.3 - Math.random() * .5, life: 1, r: 1.8 + Math.random() * 2.2, c: Math.random() > .5 ? '82,183,136' : '255,209,102' });
        if (parts.length > 70) parts.shift();
      }, { passive: true });
      (function draw() {
        ctx.clearRect(0, 0, cv.width, cv.height);
        parts = parts.filter((p) => p.life > 0.02);
        parts.forEach((p) => {
          p.x += p.vx; p.y += p.vy; p.life *= 0.93;
          ctx.beginPath(); ctx.fillStyle = `rgba(${p.c},${p.life})`; ctx.arc(p.x, p.y, p.r * p.life + .4, 0, 6.283); ctx.fill();
        });
        requestAnimationFrame(draw);
      })();
    }
  }

  function initPortalBoy() {
    const auth = document.getElementById('page-auth');
    if (!auth) return;
    const sync = () => document.body.classList.toggle('portal-boy', !auth.classList.contains('hidden'));
    new MutationObserver(sync).observe(auth, { attributes: true, attributeFilter: ['class'] });
    sync();
    // keep the login box just below the boy: tell CSS how tall the sticky header is
    const hdr = document.querySelector('header');
    const setHdr = () => { if (hdr) document.documentElement.style.setProperty('--hdr', hdr.offsetHeight + 'px'); };
    setHdr(); window.addEventListener('resize', setHdr);
  }
  function boot() { initScene(); initPageEffects(); initPortalBoy(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

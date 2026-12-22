/* motion.js — shared, restrained motion layer for the Lisboa prototypes.
   Progressive enhancement: the page is complete without it.
   Hooks (data attributes):
     [data-intro]          load sequence, staggered in DOM order
     .ln > span            headline lines rise out of a mask (inside [data-intro-lines])
     [data-unveil]         image frame un-clips from the bottom on load
     .reveal               fade + rise once when scrolled into view
     [data-stagger]        children cascade in when the group enters
     [data-words]          paragraph lights up word by word with scroll
     [data-parallax="n"]   gentle vertical drift (n = yPercent, default 6)
     [data-draw]           SVG path draws itself with scroll
     [data-tabs]           accessible tab groups (buttons[data-tab] + panels[data-panel])
   ?motion in the URL forces animations on when the OS asks for reduced motion. */
(() => {
  const root = document.documentElement;
  const force = /[?&]motion\b/.test(location.search);
  const reduce = !force && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (force) root.classList.add('force-motion');

  /* Nav: hairline after scrolling, hides on scroll down, returns on scroll up */
  const nav = document.querySelector('[data-nav]');
  if (nav) {
    // Read scroll once per frame (rAF) and touch the DOM only when a state actually changes
    let last = scrollY, ticking = false, scrolled = null, hidden = false;
    const update = () => {
      ticking = false;
      const y = scrollY, s = y > 10;
      if (s !== scrolled) { scrolled = s; nav.classList.toggle('scrolled', s); }
      let h = hidden;
      if (y > 640 && y > last + 4) h = true;
      if (y < last - 4 || y < 640) h = false;
      if (h !== hidden) { hidden = h; nav.classList.toggle('hide', h); }
      last = y;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* Tabs (works without GSAP) */
  document.querySelectorAll('[data-tabs]').forEach(g => {
    const tabs = [...g.querySelectorAll('[data-tab]')];
    const panels = [...g.querySelectorAll('[data-panel]')];
    const show = id => {
      tabs.forEach(t => { const on = t.dataset.tab === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
      panels.forEach(p => { const on = p.dataset.panel === id; p.hidden = !on;
        if (on && window.gsap && !reduce) gsap.fromTo(p, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .5, ease: 'power2.out' }); });
      g.dispatchEvent(new CustomEvent('tabchange', { detail: id }));
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(t.dataset.tab));
      t.addEventListener('keydown', e => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
        const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); show(n.dataset.tab);
      });
    });
  });

  /* Opening hours: <script type="application/json" id="hours">{"1":["09:00","18:00"],...,"0":null}</script>
     fills [data-status] text, toggles .open on [data-status-dot], marks tr[data-days] for today (Lisbon time) */
  const hoursEl = document.getElementById('hours');
  if (hoursEl) {
    const H = JSON.parse(hoursEl.textContent), toM = t => +t.slice(0, 2) * 60 + +t.slice(3);
    const DAYN = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
    const now = () => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
      const g = t => p.find(x => x.type === t).value; return { d: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(g('weekday')), m: (+g('hour') % 24) * 60 + +g('minute') }; };
    const paint = () => {
      const { d, m } = now(), h = H[d]; let open = false, text = 'Fechado';
      if (h && m >= toM(h[0]) && m < toM(h[1])) { open = true; text = `Aberto agora · fecha às ${h[1]}`; }
      else for (let i = 0; i < 8; i++) { const dd = (d + i) % 7, hh = H[dd]; if (!hh) continue;
        if (i === 0 && m < toM(hh[0])) { text = `Fechado · abre hoje às ${hh[0]}`; break; }
        if (i > 0) { text = `Fechado · abre ${i === 1 ? 'amanhã' : DAYN[dd]} às ${hh[0]}`; break; } }
      document.querySelectorAll('[data-status]').forEach(e => e.textContent = text);
      document.querySelectorAll('[data-status-dot]').forEach(e => e.classList.toggle('open', open));
      document.querySelectorAll('tr[data-days]').forEach(tr => tr.classList.toggle('today', tr.dataset.days.split(',').includes(String(d))));
    };
    paint(); setInterval(paint, 60000);
  }

  /* Split [data-words] paragraphs into word spans */
  const wordGroups = [...document.querySelectorAll('[data-words]')].map(el => {
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const f = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (/^\s+$/.test(t)) f.append(t);
          else { const s = document.createElement('span'); s.className = 'w'; s.textContent = t; f.append(s); }
        });
        n.replaceWith(f);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(el);
    return { el, words: [...el.querySelectorAll('.w')] };
  });

  const done = () => root.classList.remove('m');
  if (reduce || !window.gsap || !window.ScrollTrigger) { done(); return; }
  gsap.registerPlugin(ScrollTrigger);
  gsap.ticker.lagSmoothing(0); // follow real time: a slow or backgrounded tab never leaves text half-animated
  // 60fps: every tween runs on the GPU compositor (translate3d), and the mobile URL bar
  // showing/hiding does not trigger a full ScrollTrigger re-measure mid-scroll
  gsap.config({ force3D: true });
  ScrollTrigger.config({ ignoreMobileResize: true });
  root.classList.add('js');
  const E = 'power3.out';

  /* Load sequence */
  const tl = gsap.timeline({ defaults: { ease: E }, onStart: done });
  const lines = document.querySelectorAll('[data-intro-lines] .ln > span');
  // y:0 on both ends discards the CSS pre-hide offset, so lines always land fully visible
  if (lines.length) tl.fromTo(lines, { y: 0, yPercent: 112 }, { y: 0, yPercent: 0, duration: 1.05, stagger: .09 }, .1);
  document.querySelectorAll('[data-unveil]').forEach(f => {
    tl.fromTo(f, { clipPath: 'inset(100% 0% 0% 0% round var(--unveil-r, 24px))' },
      { clipPath: 'inset(0% 0% 0% 0% round var(--unveil-r, 24px))', duration: 1.5, ease: 'power4.inOut', clearProps: 'clipPath' }, 0);
    const img = f.querySelector('img'); if (img) tl.fromTo(img, { scale: 1.16 }, { scale: 1, duration: 1.9 }, 0);
  });
  const intro = document.querySelectorAll('[data-intro]');
  if (intro.length) tl.fromTo(intro, { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: .9, stagger: .08 }, .4);
  if (!tl.getChildren().length) done();
  // Safety net: whatever happens with frames, the hero is complete after 2.6s
  setTimeout(() => { tl.progress(1); done(); }, 2600);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && tl.progress() < 1) tl.progress(1); });

  addEventListener('load', () => ScrollTrigger.refresh()); // recalc after images/fonts change the layout

  /* Scroll reveals */
  // clearProps hands the element back to CSS when done, so finished reveals stop holding a GPU layer
  gsap.utils.toArray('.reveal').forEach(el => gsap.from(el, {
    y: 28, opacity: 0, duration: 1, ease: E, clearProps: 'transform', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));
  gsap.utils.toArray('[data-stagger]').forEach(g => gsap.from(g.children, {
    y: 34, opacity: 0, duration: 1, stagger: .09, ease: E, clearProps: 'transform', scrollTrigger: { trigger: g, start: 'top 86%', once: true } }));

  /* Words light up with scroll */
  wordGroups.forEach(({ el, words }) => ScrollTrigger.create({
    trigger: el, start: 'top 82%', end: 'bottom 48%', scrub: true,
    // only the words that crossed the threshold since the last frame are touched
    onUpdate: (() => { let lit = 0; return s => {
      const n = Math.round(s.progress * words.length); if (n === lit) return;
      for (let i = Math.min(n, lit); i < Math.max(n, lit); i++) words[i].classList.toggle('on', i < n);
      lit = n; }; })()
  }));

  /* Parallax */
  gsap.utils.toArray('[data-parallax]').forEach(el => {
    const amt = parseFloat(el.dataset.parallax) || 6;
    el.style.willChange = 'transform';
    // scrub .4: the drift eases toward the scroll position instead of stepping with every wheel tick
    gsap.fromTo(el, { yPercent: -amt / 2 }, { yPercent: amt / 2, ease: 'none',
      scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: .4 } });
  });

  /* SVG path drawing */
  gsap.utils.toArray('[data-draw]').forEach(p => {
    const len = p.getTotalLength();
    gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, ease: 'none',
      scrollTrigger: { trigger: p.closest('section') || p, start: 'top 75%', end: 'bottom 60%', scrub: true } });
  });
})();

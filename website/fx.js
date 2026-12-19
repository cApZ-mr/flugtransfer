// Scroll-Effekte der Startseite. Ohne JS bzw. mit "Bewegung reduzieren" bleibt die Seite statisch lesbar.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // Einblenden: Geschwister bekommen eine Staffelung (--i)
  $$('[data-reveal]').forEach(el => {
    const sibs = [...el.parentElement.children].filter(c => c.hasAttribute('data-reveal'));
    el.style.setProperty('--i', sibs.indexOf(el) % 6);
  });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('[data-reveal]').forEach(el => io.observe(el));

  // Datenschutz-Satz in Wörter zerlegen
  const words = $('.words');
  const hl = new Set(['nie', 'Kein', 'Keine', 'Tracking.', 'Werbung.', 'Analyse-Dienste.']);
  if (words) {
    words.innerHTML = words.textContent.trim().split(/\s+/)
      .map(w => `<span${hl.has(w) ? ' class="hl"' : ''}>${w}</span> `).join('');
  }
  const wordEls = words ? $$('span', words) : [];

  // Scroll-Story: Kapitel in der Bildschirmmitte bestimmt den Handy-Bildschirm
  const story = $('.story');
  const chapters = $$('.chapter');
  const countUp = el => {
    const to = +el.dataset.count, t0 = performance.now();
    const tick = t => {
      const k = clamp((t - t0) / 1200);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const setStep = i => {
    if (story.dataset.step === String(i)) return;
    story.dataset.step = i;
    chapters.forEach((c, j) => c.classList.toggle('on', j === i));
    if (i === 1 && !reduce) $$('[data-count]', story).forEach(countUp);
  };
  chapters[0]?.classList.add('on');
  const sio = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) setStep(chapters.indexOf(e.target));
  }), { rootMargin: innerWidth <= 900 ? '-62% 0px -37% 0px' : '-45% 0px -45% 0px' });  // mobil: Text liegt unter dem Handy
  chapters.forEach(c => sio.observe(c));

  // Karten: Licht folgt dem Zeiger
  $$('.card').forEach(c => c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${e.clientX - r.left}px`);
    c.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));

  if (reduce) { wordEls.forEach(w => w.classList.add('lit')); return; }

  // Scroll-gebundene Effekte, ein rAF pro Frame
  const bar = $('.progress i');
  const heroText = $('.hero-text'), heroPhone = $('.hero-phone');
  const rows = $$('.m-row'), marquee = $('.marquee');
  const route = $('.route');
  let mx = 0, my = 0, queued = false;

  const frame = () => {
    queued = false;
    const y = scrollY, h = innerHeight;
    bar.style.transform = `scaleX(${clamp(y / (document.documentElement.scrollHeight - h))})`;

    const p = clamp(y / (h * 0.85));
    if (p < 1 || heroText.style.opacity !== '0') {
      heroText.style.transform = `translate3d(0, ${-p * 140}px, 0) scale(${1 - p * 0.08})`;
      heroText.style.opacity = 1 - p * 1.25;
      heroText.style.filter = `blur(${p * 10}px)`;
      heroPhone.style.transform =
        `translate3d(0, ${-p * 60}px, ${-p * 300}px) rotateX(${8 + p * 30 - my * 6}deg) rotateY(${-14 + p * 14 + mx * 10}deg)`;
      heroPhone.style.opacity = 1 - p * 0.9;
    }

    const mr = marquee.getBoundingClientRect();
    if (mr.bottom > 0 && mr.top < h) rows.forEach(r =>
      r.style.transform = `translate3d(calc(-20% + ${(mr.top - h) * +r.dataset.speed}px), 0, 0)`);

    const rr = route.getBoundingClientRect();
    route.style.setProperty('--p', clamp((h * 0.6 - rr.top) / rr.height));

    const wr = words.getBoundingClientRect();
    const wp = clamp((h * 0.85 - wr.top) / (wr.height + h * 0.35));
    const n = Math.round(wp * wordEls.length);
    wordEls.forEach((w, i) => w.classList.toggle('lit', i < n));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  addEventListener('pointermove', e => {
    mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
    if (scrollY < innerHeight) queue();
  }, { passive: true });

  frame();
})();

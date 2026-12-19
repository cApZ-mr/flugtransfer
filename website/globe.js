// Hintergrund: Punkt-Globus wie die Weltkarte in der App. Dreht sich mit dem Scrollen von Frankfurt
// Richtung Westen, Flugbögen ab FRA leuchten nacheinander auf. Mit „Bewegung reduzieren“ ein stehendes Bild.
(() => {
  const canvas = document.getElementById('net'), land = window.GLOBE_LAND;
  if (!canvas || !land) return;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RAD = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  const FRA = [50.03, 8.57];
  const DEST = [[40.64, -73.78], [18.57, -68.36], [7.99, 98.31], [25.79, -80.29], [39.55, 2.74], [-33.97, 18.6], [21.04, -86.87], [13.69, 100.75]];

  // Einheitsvektoren vorberechnen (x: Osten, y: Norden, z: zum Betrachter bei lon 0)
  const vec = (lat, lon) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
  let dots = [];
  const buildDots = mobile => {
    dots = [];
    for (let i = 0; i < land.length; i += mobile ? 4 : 2) dots.push(vec(land[i], land[i + 1]));
  };

  // Großkreis mit leichter Höhe in der Mitte – wie die Bögen in der App
  const arcs = DEST.map(([la, lo]) => {
    const a = vec(...FRA), b = vec(la, lo);
    const d = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
    const pts = [];
    for (let k = 0; k <= 64; k++) {
      const t = k / 64, s = Math.sin(d);
      const wa = Math.sin((1 - t) * d) / s, wb = Math.sin(t * d) / s;
      const lift = 1 + Math.sin(Math.PI * t) * d * 0.09;
      pts.push([(wa * a[0] + wb * b[0]) * lift, (wa * a[1] + wb * b[1]) * lift, (wa * a[2] + wb * b[2]) * lift]);
    }
    return { pts, end: b };
  });

  let W, H, dpr, cx, cy, r, mobile;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.width = innerWidth * dpr; H = canvas.height = innerHeight * dpr;
    mobile = innerWidth <= 900;
    // Desktop: rechts hinter dem Handy, mobil: groß und unten angeschnitten
    cx = W * (mobile ? 0.5 : 0.7); cy = H * (mobile ? 0.8 : 0.6);
    r = Math.min(W, H) * (mobile ? 0.66 : 0.5);
    buildDots(mobile);
    LON_START = FRA[1] + (mobile ? 12 : 32); // mobil steht der Globus mittig, FRA soll nicht am Rand kleben
  };

  // Drehung: Mittelpunkt (lat0, lon0) → Bildschirm
  // Blick leicht östlich von FRA, damit Frankfurt links oben neben dem Handy liegt
  let LON_START = FRA[1] + 32;
  let lon0 = LON_START, lat0 = 22, sinA, cosA, sinB, cosB;
  const setView = () => {
    sinA = Math.sin(-lon0 * RAD); cosA = Math.cos(-lon0 * RAD);
    sinB = Math.sin(lat0 * RAD); cosB = Math.cos(lat0 * RAD);
  };
  const project = p => {
    const x1 = p[0] * cosA + p[2] * sinA, z1 = -p[0] * sinA + p[2] * cosA; // um die Polachse
    const y2 = p[1] * cosB - z1 * sinB, z2 = p[1] * sinB + z1 * cosB;       // nach vorn kippen
    return [cx + x1 * r, cy - y2 * r, z2];
  };
  // sichtbar, wenn vorne oder (angehoben) außerhalb der Scheibe
  const visible = q => q[2] > 0 || Math.hypot(q[0] - cx, q[1] - cy) > r;

  let start = performance.now(), progress = 0, drift = 0;
  const draw = now => {
    ctx.clearRect(0, 0, W, H);
    setView();

    // Kugel: dunkle Fläche mit grünem Rand-Schimmer
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
    g.addColorStop(0, 'rgba(214,242,74,0.07)'); g.addColorStop(0.7, 'rgba(255,255,255,0.015)'); g.addColorStop(1, 'rgba(214,242,74,0.10)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(214,242,74,0.18)'; ctx.lineWidth = dpr; ctx.stroke();

    // Landpunkte, vorne heller
    const s = (mobile ? 2 : 1.8) * dpr;
    for (const p of dots) {
      const q = project(p);
      if (q[2] <= 0) continue;
      ctx.fillStyle = `rgba(226,240,190,${0.12 + q[2] * 0.6})`;
      ctx.fillRect(q[0] - s / 2, q[1] - s / 2, s, s);
    }

    // Flugbögen: einer nach dem anderen leuchtet auf, abhängig von der Scrollposition
    const active = Math.min(arcs.length - 1, Math.floor(progress * arcs.length * 0.999));
    const t = reduce ? 1 : ((now - start) / 2600) % 1;
    arcs.forEach((a, i) => {
      const on = i === active, q = a.pts.map(project);
      ctx.setLineDash(on ? [] : [2 * dpr, 5 * dpr]);
      ctx.lineWidth = (on ? 2 : 1) * dpr;
      ctx.strokeStyle = on ? 'rgba(214,242,74,0.9)' : 'rgba(255,255,255,0.22)';
      if (on) { ctx.shadowColor = 'rgba(214,242,74,0.7)'; ctx.shadowBlur = 10 * dpr; }
      ctx.beginPath();
      let pen = false;
      q.forEach(p => { if (visible(p)) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false; });
      ctx.stroke();
      ctx.shadowBlur = 0; ctx.setLineDash([]);

      // Ziel-Punkt und auf dem aktiven Bogen ein fliegender Lichtpunkt
      const e = project(a.end);
      if (e[2] > 0) { ctx.fillStyle = on ? '#d6f24a' : 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(e[0], e[1], (on ? 3 : 2) * dpr, 0, 7); ctx.fill(); }
      if (on && !reduce) for (let k = 0; k < 12; k++) {
        const idx = Math.round((t - k * 0.012) * 64);
        if (idx < 0) break;
        const p = q[idx];
        if (!visible(p)) continue;
        ctx.fillStyle = `rgba(214,242,74,${0.9 * (1 - k / 12)})`;
        ctx.beginPath(); ctx.arc(p[0], p[1], (k ? 1.5 : 2.6) * dpr, 0, 7); ctx.fill();
      }
    });

    // Frankfurt als Heimat-Punkt mit Puls
    const f = project(vec(...FRA));
    if (f[2] > 0) {
      const pulse = reduce ? 0 : ((now - start) / 1600) % 1;
      ctx.strokeStyle = `rgba(214,242,74,${0.6 * (1 - pulse)})`; ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath(); ctx.arc(f[0], f[1], (4 + pulse * 14) * dpr, 0, 7); ctx.stroke();
      ctx.fillStyle = '#d6f24a'; ctx.beginPath(); ctx.arc(f[0], f[1], 3.5 * dpr, 0, 7); ctx.fill();
    }
  };

  // Scroll → Drehung nach Westen (FRA → Atlantik → Amerika → Pazifik → Asien), dazu langsames Eigendrehen
  let target = LON_START, last = performance.now();
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress = clamp(scrollY / max);
    target = LON_START - progress * 300;
    // oben voll sichtbar, darunter gedimmt, damit Text lesbar bleibt
    canvas.style.opacity = 1 - clamp(scrollY / innerHeight) * (mobile ? 0.7 : 0.55);
  };
  const loop = now => {
    requestAnimationFrame(loop);
    if (document.hidden) return;
    const dt = Math.min(64, now - last); last = now;
    drift -= dt * 0.0006;                            // ~0,6° pro Sekunde
    lon0 += (target + drift - lon0) * 0.08;          // weich nachziehen
    lat0 = 22 - progress * 14;                       // Richtung Süden kippen (Karibik, Asien)
    draw(now);
  };

  resize(); onScroll();
  addEventListener('resize', () => { resize(); onScroll(); if (reduce) draw(0); });
  if (reduce) { draw(0); return; }
  addEventListener('scroll', onScroll, { passive: true });
  requestAnimationFrame(loop);
})();

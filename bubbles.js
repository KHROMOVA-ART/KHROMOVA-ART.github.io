// Пузыри идут по общей орбите вокруг фигурки. После перетаскивания пузырь возвращается на своё место.
(() => {
  const canvas = document.querySelector(".hero__canvas");
  const items = [...document.querySelectorAll(".hero__bubble")].map((el) => ({ el, vx: 0, vy: 0 }));
  if (!canvas || !items.length) return;

  const desktop = window.matchMedia("(min-width: 1121px)");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const header = [...document.querySelectorAll(".topbar__group--intro, .topbar__right-frame .topbar__group")];
  const footer = document.querySelector(".hero__footer");
  const PERIOD = 105;
  const SIDE = 28;
  const DRAG_THRESHOLD = 5;
  let orbit = [];
  let edges;
  let phase = 0;
  let raf = 0;
  let last = 0;
  let visible = true;
  let covered = false;

  const at = (turn) => {
    const distance = (turn % 1) * orbit[orbit.length - 1].distance;
    let lo = 0;
    let hi = orbit.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (orbit[mid].distance <= distance) lo = mid;
      else hi = mid;
    }
    const a = orbit[lo];
    const b = orbit[hi];
    const t = (distance - a.distance) / (b.distance - a.distance);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };

  const paint = (it) => {
    const transform = `translate3d(${it.x.toFixed(2)}px, ${it.y.toFixed(2)}px, 0)`;
    if (it.el.style.transform !== transform) it.el.style.transform = transform;
  };

  const measure = () => {
    if (!desktop.matches || reduced.matches) return;
    const rect = canvas.getBoundingClientRect();
    const w = canvas.clientWidth;
    const h = Math.min(canvas.clientHeight, window.innerHeight);
    const top = Math.max(70, ...header.map((el) => el.getBoundingClientRect().bottom - rect.top + 16));
    const bottom = Math.min(h - 12, footer ? footer.getBoundingClientRect().top - rect.top - 14 : h - 70);
    edges = { w, top, bottom };

    let totalWidth = 0;
    let totalHeight = 0;
    let maxWidth = 0;
    let maxHeight = 0;
    for (const it of items) {
      it.w = it.el.offsetWidth;
      it.h = it.el.offsetHeight;
      totalWidth += it.w;
      totalHeight += it.h;
      maxWidth = Math.max(maxWidth, it.w);
      maxHeight = Math.max(maxHeight, it.h);
    }
    const rx = Math.max(1, w / 2 - SIDE - maxWidth * 0.57);
    const ry = Math.max(1, (bottom - top) / 2 - maxHeight * 0.57);
    const cy = (top + bottom) / 2;
    const unitW = totalWidth / items.length || 1;
    const unitH = totalHeight / items.length || 1;

    // Меряем путь в ширинах и высотах пузыря, чтобы на горизонтальных участках оставался зазор.
    const count = 128;
    const next = [];
    let distance = 0;
    for (let i = 0; i <= count; i++) {
      const angle = i / count * Math.PI * 2 - Math.PI / 2;
      const x = w / 2 + rx * Math.cos(angle);
      const y = cy + ry * Math.sin(angle);
      const prev = next[i - 1];
      if (prev) distance += Math.hypot((x - prev.x) / unitW, (y - prev.y) / unitH);
      next.push({ x, y, distance });
    }
    const firstLayout = !orbit.length;
    orbit = next;
    if (firstLayout) {
      items.forEach((it, i) => {
        Object.assign(it, at(phase + i / items.length));
        it.el.style.left = "0px";
        it.el.style.top = "0px";
        paint(it);
      });
    }
  };

  const keepInside = (it) => {
    const halfW = it.w * 0.57;
    const halfH = it.h * 0.57;
    it.x = Math.min(Math.max(it.x, SIDE + halfW), edges.w - SIDE - halfW);
    it.y = Math.min(Math.max(it.y, edges.top + halfH), Math.max(edges.top + halfH, edges.bottom - halfH));
  };

  const step = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!items.some((it) => it.hover || it.focus || it.drag)) phase = (phase + dt / PERIOD) % 1;

    items.forEach((it, i) => {
      if (it.drag) return;
      const target = at(phase + i / items.length);
      if (it.returning) {
        const dx = target.x - it.x;
        const dy = target.y - it.y;
        it.vx += (dx * 64 - it.vx * 15) * dt;
        it.vy += (dy * 64 - it.vy * 15) * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        keepInside(it);
        it.returning = Math.hypot(dx, dy) > 0.8 || Math.hypot(it.vx, it.vy) > 8;
      }
      if (!it.returning) Object.assign(it, target);
      paint(it);
    });
    raf = requestAnimationFrame(step);
  };

  const start = () => {
    if (raf || covered || !visible || document.hidden || !desktop.matches || reduced.matches) return;
    if (!orbit.length) measure();
    last = performance.now();
    raf = requestAnimationFrame(step);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const reset = () => {
    stop();
    orbit = [];
    items.forEach((it) => {
      Object.assign(it, { drag: null, hover: false, focus: false, returning: false, vx: 0, vy: 0 });
      Object.assign(it.el.style, { left: "", top: "", transform: "" });
      it.el.classList.remove("is-dragging");
    });
    start();
  };

  items.forEach((it) => {
    const { el } = it;
    let suppressClick = false;
    el.addEventListener("pointerenter", () => { it.hover = true; });
    el.addEventListener("pointerleave", () => { it.hover = false; });
    el.addEventListener("focus", () => { it.focus = el.matches(":focus-visible"); });
    el.addEventListener("blur", () => { it.focus = false; });

    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      suppressClick = false;
      if (!raf) return;
      it.drag = {
        id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: it.x - e.clientX, oy: it.y - e.clientY,
        samples: [{ x: e.clientX, y: e.clientY, time: performance.now() }], moved: false,
      };
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener("pointermove", (e) => {
      const d = it.drag;
      if (!d || d.id !== e.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < DRAG_THRESHOLD) return;
      d.moved = true;
      el.classList.add("is-dragging");
      e.preventDefault();
      it.x = e.clientX + d.ox;
      it.y = e.clientY + d.oy;
      keepInside(it);
      paint(it);
      const time = performance.now();
      d.samples.push({ x: e.clientX, y: e.clientY, time });
      while (d.samples.length > 2 && time - d.samples[0].time > 90) d.samples.shift();
    });

    const release = (e) => {
      const d = it.drag;
      if (!d || d.id !== e.pointerId) return;
      it.drag = null;
      el.classList.remove("is-dragging");
      if (!d.moved) return;
      suppressClick = true;
      it.returning = true;
      const a = d.samples[0];
      const b = d.samples[d.samples.length - 1];
      const dt = Math.max((b.time - a.time) / 1000, 0.016);
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      const factor = performance.now() - b.time < 100 ? Math.min(1 / dt, 480 / Math.max(distance, 1)) : 0;
      it.vx = (b.x - a.x) * factor;
      it.vy = (b.y - a.y) * factor;
    };
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
    el.addEventListener("click", (e) => {
      if (suppressClick && e.detail !== 0) e.preventDefault();
      suppressClick = false;
    });
    el.addEventListener("dragstart", (e) => e.preventDefault());
  });

  window.addEventListener("site:covered", (e) => {
    covered = e.detail;
    items.forEach((it) => { it.hover = false; });
    covered ? stop() : start();
  });
  desktop.addEventListener("change", reset);
  reduced.addEventListener("change", reset);
  window.addEventListener("resize", measure);
  document.fonts?.ready.then(measure);
  document.addEventListener("visibilitychange", () => { document.hidden ? stop() : start(); });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visible ? start() : stop();
  }).observe(canvas);

  start();
})();

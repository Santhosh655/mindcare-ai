(() => {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let dpr = 1;
  let raf = 0;
  let mx = 0.5;
  let my = 0.5;
  let tx = 0.5;
  let ty = 0.5;

  const orbs = [];

  function buildOrbs() {
    orbs.length = 0;
    const count = innerWidth <= 820 ? 3 : 5;
    for (let i = 0; i < count; i++) {
      orbs.push({
        bx: 0.18 + ((i * 0.21) % 0.72),
        by: 0.16 + ((i * 0.27) % 0.68),
        r: (innerWidth <= 820 ? 180 : 260) + i * 36,
        sx: 0.00018 + i * 0.00005,
        sy: 0.00014 + i * 0.00004,
        phase: i * 1.4,
        teal: i % 2 === 0,
        depth: 18 + i * 7
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = innerWidth;
    height = innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildOrbs();
    if (reduceMotion.matches) draw(0);
  }

  function isDark() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }

  function draw(now) {
    ctx.clearRect(0, 0, width, height);
    const dark = isDark();

    if (reduceMotion.matches) {
      const grad = ctx.createRadialGradient(
        width * 0.72,
        height * 0.25,
        20,
        width * 0.72,
        height * 0.25,
        Math.max(width, height) * 0.7
      );
      grad.addColorStop(0, dark ? 'rgba(13, 148, 136, 0.10)' : 'rgba(13, 148, 136, 0.07)');
      grad.addColorStop(1, 'rgba(13, 148, 136, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      return;
    }

    // Smooth cursor lerp
    tx += (mx - tx) * 0.04;
    ty += (my - ty) * 0.04;

    // 12s breathing cycle (~6s inhale, ~6s exhale)
    const breath = 1 + 0.09 * Math.sin((now / 12000) * Math.PI * 2);

    for (const o of orbs) {
      const ox =
        o.bx * width +
        Math.sin(now * o.sx + o.phase) * 44 +
        (tx - 0.5) * o.depth;
      const oy =
        o.by * height +
        Math.cos(now * o.sy + o.phase) * 36 +
        (ty - 0.5) * o.depth;
      const radius = o.r * breath;

      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, radius);
      if (o.teal) {
        grad.addColorStop(0, dark ? 'rgba(13, 148, 136, 0.13)' : 'rgba(13, 148, 136, 0.09)');
        grad.addColorStop(1, 'rgba(13, 148, 136, 0)');
      } else {
        grad.addColorStop(0, dark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(10, 10, 11, 0.04)');
        grad.addColorStop(1, 'rgba(128, 128, 128, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Faint teal glow near cursor
    const cx = tx * width;
    const cy = ty * height;
    const cGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 170);
    cGrad.addColorStop(0, dark ? 'rgba(13, 148, 136, 0.11)' : 'rgba(13, 148, 136, 0.07)');
    cGrad.addColorStop(1, 'rgba(13, 148, 136, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 170, 0, Math.PI * 2);
    ctx.fill();
  }

  function loop(now) {
    draw(now);
    if (!reduceMotion.matches && !document.hidden) {
      raf = requestAnimationFrame(loop);
    }
  }

  function start() {
    cancelAnimationFrame(raf);
    if (reduceMotion.matches) {
      draw(0);
    } else if (!document.hidden) {
      raf = requestAnimationFrame(loop);
    }
  }

  addEventListener('pointermove', (e) => {
    mx = e.clientX / Math.max(1, width);
    my = e.clientY / Math.max(1, height);
  }, { passive: true });

  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', start);
  reduceMotion.addEventListener('change', start);

  // Redraw immediately when theme changes
  window.MindCareBackground = { refresh: () => draw(performance.now()) };

  resize();
  start();
})();

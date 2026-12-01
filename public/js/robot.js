(() => {
  const robot = document.getElementById('robot');
  const bubble = document.getElementById('robotBubble');
  if (!robot) return;

  const eyes = [...robot.querySelectorAll('.eye')];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const AFFIRMATIONS = [
    'Take one slow breath.',
    'You are doing your best today.',
    'Small steps count.',
    'It is okay to pause and rest.',
    'You do not have to carry this alone.',
    'Be gentle with yourself.'
  ];

  let mx = innerWidth / 2;
  let my = innerHeight / 2;
  let x = 0;
  let y = 0;
  let rot = 0;
  let raf = 0;
  let state = 'idle';
  let bubbleTimer = null;
  let blinkTimer = null;

  addEventListener('pointermove', (e) => {
    mx = e.clientX;
    my = e.clientY;
  }, { passive: true });

  function showBubble(text, ms = 4000) {
    if (!bubble) return;
    clearTimeout(bubbleTimer);
    bubble.textContent = text;
    bubble.hidden = false;
    if (ms > 0) {
      bubbleTimer = setTimeout(() => {
        if (state !== 'calm') bubble.hidden = true;
      }, ms);
    }
  }

  function setState(nextState) {
    const valid = ['idle', 'listening', 'thinking', 'caring', 'calm'];
    state = valid.includes(nextState) ? nextState : 'idle';
    robot.classList.remove('state-idle', 'state-listening', 'state-thinking', 'state-caring', 'state-calm');
    robot.classList.add(`state-${state}`);

    if (state === 'calm') {
      showBubble("I'm here with you.", 0);
    } else if (bubble && bubble.textContent === "I'm here with you.") {
      bubble.hidden = true;
    }
  }

  function scheduleBlink() {
    clearTimeout(blinkTimer);
    const delay = 3000 + Math.random() * 3000;
    blinkTimer = setTimeout(() => {
      if (!document.hidden && !reduceMotion.matches) {
        robot.classList.add('blink');
        setTimeout(() => robot.classList.remove('blink'), 150);
      }
      scheduleBlink();
    }, delay);
  }

  robot.addEventListener('click', () => {
    if (state === 'calm') {
      showBubble("I'm here with you.", 0);
      return;
    }
    const line = AFFIRMATIONS[Math.floor(Math.random() * AFFIRMATIONS.length)];
    showBubble(line, 3600);
  });

  function tick(now) {
    const r = robot.getBoundingClientRect();
    const cx = r.left + r.width / 2 - x;
    const cy = r.top + r.height / 2 - y;
    const dx = mx - cx;
    const dy = my - cy;

    if (!reduceMotion.matches) {
      const lean = state === 'listening' ? 3 : 0;
      x += (clamp(dx * 0.06, -60, 60) - x) * 0.08;
      y += (clamp(dy * 0.06 - lean, -40, 40) - y) * 0.08;
      rot += (clamp(dx * 0.02, -12, 12) - rot) * 0.08;
      robot.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`;
    } else {
      robot.style.transform = '';
    }

    eyes.forEach((eye) => {
      const pupil = eye.querySelector('.pupil');
      if (!pupil) return;
      if (state === 'thinking' && !reduceMotion.matches) {
        const scanX = Math.sin(now / 450) * 3.5;
        pupil.setAttribute('transform', `translate(${scanX.toFixed(2)} 0)`);
        return;
      }
      const er = eye.getBoundingClientRect();
      const ex = er.left + er.width / 2;
      const ey = er.top + er.height / 2;
      const a = Math.atan2(my - ey, mx - ex);
      const d = Math.min(4, Math.hypot(mx - ex, my - ey) / 30);
      pupil.setAttribute('transform', `translate(${(Math.cos(a) * d).toFixed(2)} ${(Math.sin(a) * d).toFixed(2)})`);
    });

    if (!document.hidden) {
      raf = requestAnimationFrame(tick);
    }
  }

  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) {
      raf = requestAnimationFrame(tick);
    }
  });

  window.MindyRobot = { setState, showBubble };
  setState('idle');
  scheduleBlink();
  raf = requestAnimationFrame(tick);
})();

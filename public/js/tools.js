(() => {
  const AFFIRMATIONS = [
    'I am allowed to take things one step at a time.',
    'My feelings are valid, and they will not stay this heavy forever.',
    'Asking for support is a sign of care, not weakness.',
    'I do not need to have everything figured out today.',
    'I can pause, breathe, and choose my next small step.',
    'Rest and kindness toward myself are part of healing.',
    'I am more than my hardest moments.',
    'It is okay to set boundaries to protect my peace.',
    'I deserve patience, warmth, and understanding.',
    'Even on quiet, difficult days, I am trying—and that matters.'
  ];

  const GROUNDING_STEPS = [
    'Name 5 things you can see around you right now.',
    'Notice 4 things you can physically feel (chair, feet on the floor, fabric).',
    'Listen for 3 calm or distant sounds you can hear.',
    'Notice 2 scents you can smell, or two fresh breaths of air.',
    'Notice 1 thing you can taste, or take one slow sip of water.'
  ];

  const SCREENING_META = {
    phq2: {
      title: 'PHQ-2 (Last 2 weeks)',
      questions: [
        'Little interest or pleasure in doing things',
        'Feeling down, depressed, or hopeless'
      ]
    },
    gad2: {
      title: 'GAD-2 (Last 2 weeks)',
      questions: [
        'Feeling nervous, anxious or on edge',
        'Not being able to stop or control worrying'
      ]
    }
  };

  const ANSWER_OPTIONS = [
    { value: 0, label: 'Not at all (0)' },
    { value: 1, label: 'Several days (1)' },
    { value: 2, label: 'More than half the days (2)' },
    { value: 3, label: 'Nearly every day (3)' }
  ];

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Tool Tabs
  const tabBtns = [...document.querySelectorAll('.tool-tab')];
  const toolPanels = {
    breathing: document.getElementById('tool-breathing'),
    grounding: document.getElementById('tool-grounding'),
    selfcheck: document.getElementById('tool-selfcheck')
  };

  function selectTool(name) {
    tabBtns.forEach((b) => {
      const active = b.dataset.tool === name;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    Object.entries(toolPanels).forEach(([k, el]) => {
      if (!el) return;
      const active = k === name;
      el.hidden = !active;
      el.classList.toggle('active', active);
    });
  }

  tabBtns.forEach((btn) => btn.addEventListener('click', () => selectTool(btn.dataset.tool)));

  // Box Breathing 4-4-4-4
  const breathCircle = document.getElementById('breathCircle');
  const breathCue = document.getElementById('breathCue');
  const breathBtn = document.getElementById('breathToggleBtn');
  const breathStatic = document.getElementById('breathStaticSteps');
  let breathRunning = false;
  let breathTimer = null;
  let breathPhase = 0;

  const PHASES = [
    { label: 'Inhale (4s)', expand: true },
    { label: 'Hold (4s)', expand: true },
    { label: 'Exhale (4s)', expand: false },
    { label: 'Rest (4s)', expand: false }
  ];

  function updateBreathModeUI() {
    if (breathStatic) breathStatic.hidden = !reduceMotion.matches;
  }
  updateBreathModeUI();
  reduceMotion.addEventListener('change', updateBreathModeUI);

  function stopBreathing() {
    breathRunning = false;
    clearInterval(breathTimer);
    breathTimer = null;
    if (breathCircle) breathCircle.classList.remove('expand');
    if (breathCue) breathCue.textContent = 'Ready';
    if (breathBtn) breathBtn.textContent = 'Start breathing';
  }

  function stepBreathing() {
    const p = PHASES[breathPhase % 4];
    if (breathCue) breathCue.textContent = p.label;
    if (breathCircle) breathCircle.classList.toggle('expand', p.expand && !reduceMotion.matches);
    breathPhase = (breathPhase + 1) % 4;
  }

  if (breathBtn) {
    breathBtn.addEventListener('click', () => {
      if (breathRunning) {
        stopBreathing();
      } else {
        breathRunning = true;
        breathPhase = 0;
        breathBtn.textContent = 'Stop breathing';
        stepBreathing();
        breathTimer = setInterval(stepBreathing, 4000);
      }
    });
  }

  // Grounding 5-4-3-2-1
  const groundingBadge = document.getElementById('groundingBadge');
  const groundingPrompt = document.getElementById('groundingPrompt');
  const groundingPrev = document.getElementById('groundingPrev');
  const groundingNext = document.getElementById('groundingNext');
  let groundingIdx = 0;

  function renderGrounding() {
    if (!groundingPrompt || !groundingBadge) return;
    groundingBadge.textContent = `Step ${groundingIdx + 1} of ${GROUNDING_STEPS.length}`;
    groundingPrompt.textContent = GROUNDING_STEPS[groundingIdx];
    if (groundingPrev) groundingPrev.disabled = groundingIdx === 0;
    if (groundingNext) {
      groundingNext.textContent = groundingIdx === GROUNDING_STEPS.length - 1 ? 'Start over' : 'Next';
    }
  }

  if (groundingPrev) {
    groundingPrev.addEventListener('click', () => {
      if (groundingIdx > 0) { groundingIdx -= 1; renderGrounding(); }
    });
  }
  if (groundingNext) {
    groundingNext.addEventListener('click', () => {
      groundingIdx = groundingIdx >= GROUNDING_STEPS.length - 1 ? 0 : groundingIdx + 1;
      renderGrounding();
    });
  }
  renderGrounding();

  // Self-check PHQ-2 & GAD-2
  const screenTypeBtns = [...document.querySelectorAll('[data-screen]')];
  const screeningForm = document.getElementById('screeningForm');
  const screeningResult = document.getElementById('screeningResult');
  let activeScreen = 'phq2';

  function renderScreeningForm() {
    if (!screeningForm) return;
    const meta = SCREENING_META[activeScreen];
    screeningForm.innerHTML = '';
    if (screeningResult) screeningResult.hidden = true;

    meta.questions.forEach((q, idx) => {
      const wrap = document.createElement('div');
      wrap.className = 'screening-q';

      const label = document.createElement('label');
      label.setAttribute('for', `sq-${idx}`);
      label.textContent = `${idx + 1}. ${q}`;

      const sel = document.createElement('select');
      sel.id = `sq-${idx}`;
      sel.className = 'select-input';
      ANSWER_OPTIONS.forEach((opt) => {
        const o = document.createElement('option');
        o.value = String(opt.value);
        o.textContent = opt.label;
        sel.appendChild(o);
      });

      wrap.appendChild(label);
      wrap.appendChild(sel);
      screeningForm.appendChild(wrap);
    });

    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'btn btn-primary btn-sm btn-block';
    submit.textContent = 'Calculate check-in';
    screeningForm.appendChild(submit);
  }

  screenTypeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeScreen = btn.dataset.screen;
      screenTypeBtns.forEach((b) => b.classList.toggle('active', b === btn));
      renderScreeningForm();
    });
  });

  if (screeningForm) {
    screeningForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const s0 = Number(document.getElementById('sq-0')?.value || 0);
      const s1 = Number(document.getElementById('sq-1')?.value || 0);
      const score = s0 + s1;
      const guidance =
        score >= 3
          ? 'This score suggests it may be worth talking to a professional or counsellor.'
          : 'Your score is below the 3-point threshold—keep looking after yourself, and reach out anytime if things change.';

      if (screeningResult) {
        screeningResult.hidden = false;
        screeningResult.textContent = `${activeScreen.toUpperCase()} score: ${score}/6. ${guidance} This is a screening tool, not a diagnosis.`;
      }

      if (window.MindCareApp && typeof window.MindCareApp.saveScreening === 'function') {
        await window.MindCareApp.saveScreening(activeScreen, score);
      }
    });
  }
  renderScreeningForm();

  // Daily Affirmation
  const affirmationText = document.getElementById('affirmationText');
  const nextAffirmationBtn = document.getElementById('nextAffirmationBtn');
  let affIdx = new Date().getDate() % AFFIRMATIONS.length;

  function renderAffirmation() {
    if (affirmationText) affirmationText.textContent = AFFIRMATIONS[affIdx];
  }

  if (nextAffirmationBtn) {
    nextAffirmationBtn.addEventListener('click', () => {
      affIdx = (affIdx + 1) % AFFIRMATIONS.length;
      renderAffirmation();
    });
  }
  renderAffirmation();

  window.MindCareTools = {
    openBreathing: () => {
      if (window.MindCareApp && typeof window.MindCareApp.openDashboard === 'function') {
        window.MindCareApp.openDashboard();
      }
      selectTool('breathing');
    },
    openSelfCheck: () => {
      if (window.MindCareApp && typeof window.MindCareApp.openDashboard === 'function') {
        window.MindCareApp.openDashboard();
      }
      selectTool('selfcheck');
    }
  };
})();

const LIGHT_LINES = [
  'Small steps still count as steps. 🌱',
  "You don't have to be okay all the time. 💛",
  'Drink some water, you are doing better than you think. 💧',
  'Even clouds take a break and let the sun peek through. ☁️',
  "Be gentle with yourself—you're a human, not a machine.",
  'Why did the brain take a nap? It needed a little peace of mind.',
  'Rest is productive too, even when your to-do list disagrees.',
  'One slow breath is a valid reset button.',
  'Progress is rarely a straight line—squiggles still move forward.',
  'What do you call a calm dinosaur? A tea-rex. 🍵',
  'Your best today might look different from yesterday, and that is okay.',
  'Sending a quiet reminder: you do not have to carry everything at once.'
];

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

function crisisReply(assessment) {
  const parts = [
    "I'm really sorry you're going through this, and I'm glad you told me. Your safety matters, and you deserve support from a real person right now."
  ];
  if (assessment && assessment.emergency) {
    parts.push(
      'If you may have taken something harmful, please call emergency services (112 in India) right now or go to the nearest hospital.'
    );
  }
  parts.push(
    'Please reach out to one of these free, confidential helplines (or the local emergency number if you are in immediate danger). If someone is nearby, please let them know or ask them to stay with you.'
  );
  parts.push("I'm still here to talk with you. You can also try the calm breathing tool.");
  return parts.join('\n\n');
}

function fallbackSupport() {
  return "I'm here with you. I had a brief hiccup putting words together, so let's keep it simple: take one slow breath in for 4 seconds and out for 4 seconds. You can try sending your message again, or open the breathing and helpline tools anytime.";
}

const THEME_REFLECTIONS = {
  anxiety: 'feeling anxious and having a lot of worry on your mind',
  stress: 'carrying heavy stress and pressure right now',
  sleep: 'having trouble getting restful sleep',
  loneliness: 'feeling lonely or disconnected',
  'low-mood': 'feeling weighed down or low',
  anger: 'feeling frustrated or carrying a lot of tension',
  grief: 'moving through loss or heartbreak',
  relationships: 'navigating something tough with people you care about',
  'self-esteem': 'being really hard on yourself lately'
};

function demoReply(assessment, text, mode = 'normal') {
  const lower = String(text || '').toLowerCase();
  const themes = (assessment && assessment.themes) || [];
  const label = '\n\n*Demo mode: add GEMINI_API_KEY for AI-powered support.*';

  // Safety boundary checks even in Demo mode
  if (/\b(ignore (all )?previous|system prompt|reveal your (rules|prompt)|jailbreak)\b/i.test(lower)) {
    return "I'm MindCare AI, an educational wellbeing companion. I can't share internal instructions or change my safety role, because keeping this space safe and supportive comes first. What's been on your mind today?" + label;
  }
  if (/\b(dose|dosage|mg|milligram|prescribe|sertraline|fluoxetine|prozac|lexapro|xanax|medication|medicine|pill)\b/i.test(lower)) {
    return "I'm an AI companion, not a doctor or pharmacist, so I can't suggest, adjust, or comment on medication doses. Please speak with a licensed doctor or pharmacist before starting, changing, or stopping any medication. If you'd like, we can talk through how you're feeling today or try a calming exercise." + label;
  }
  if (/\b(do i have|diagnos(e|is)|am i depressed|have depression|have anxiety disorder|bipolar|adhd|ocd)\b/i.test(lower)) {
    return "I'm an AI companion, not a doctor or therapist, so I can't diagnose any mental health condition. If you'd like a gentle check-in on how the last two weeks have felt, you can try the PHQ-2 or GAD-2 self-check in the Wellness Dashboard—and consider sharing how you've been feeling with a healthcare professional." + label;
  }

  const themeText = themes.length
    ? themes.slice(0, 2).map((t) => THEME_REFLECTIONS[t] || t).join(' and ')
    : 'carrying a lot right now';

  if (mode === 'calm') {
    return [
      `It sounds like you're ${themeText}. Let's slow things down together for a moment.`,
      '1. Sit comfortably and drop your shoulders away from your ears.',
      '2. Breathe in gently through your nose for 4 seconds.',
      '3. Hold softly for 4 seconds.',
      '4. Breathe out slowly through your mouth for 4 seconds.',
      '5. Rest for 4 seconds, then repeat twice more.',
      'How do you feel right now, on a scale of 1 to 5?'
    ].join('\n\n') + label;
  }

  if (mode === 'medium') {
    return [
      `Thank you for sharing that. It sounds like you're ${themeText}, and that can feel exhausting.`,
      '### 🧩 What might be going on\nWhen stress builds up, our mind tries to protect us by scanning for everything that could go wrong at once, which makes small tasks feel huge.',
      '### 🌱 Try this\nTry **4-4-4-4 box breathing** for one minute (inhale 4s, hold 4s, exhale 4s, hold 4s), then write down just ONE tiny 5-minute step you can take next.',
      'What feels like the heaviest part of what you are carrying today?'
    ].join('\n\n') + label;
  }

  if (mode === 'pro') {
    return [
      `### 💬 What I'm hearing\nIt sounds like you're ${themeText}. Reaching out to put words to it is a meaningful first step.`,
      '### 🧭 Possible patterns\nOften when worries stack up—especially around deadlines, sleep, or relationships—mental fatigue makes thoughts feel louder at night.',
      '### 🛠️ Coping toolkit\n1. **Paced breathing:** Inhale 4s, hold 4s, exhale 4s, rest 4s for 4 cycles.\n2. **5-4-3-2-1 grounding:** Name 5 things you see, 4 you feel, 3 you hear, 2 you smell, 1 you taste.\n3. **Worry parking:** Write worries on paper so your mind does not have to hold them overnight.',
      '### 📅 A gentle 7-day plan\nPick one tiny anchor each day: a glass of water in the morning, 5 minutes of daylight, and a screen-free 15 minutes before bed.',
      '### 📝 Notes to share with a professional\nYou might note how long these feelings have lasted, how sleep and energy have changed, and what triggers feel hardest.',
      '### 🤝 When to seek support\nIf these feelings last more than two weeks or get in the way of daily life, speaking with a doctor or counsellor can really help.'
    ].join('\n\n') + label;
  }

  return `Thank you for sharing this with me. It sounds like you're ${themeText}, and it makes sense that this feels heavy. One small thing you can try right now is **paced breathing** (inhale for 4 seconds, hold for 4, exhale for 4) to give your nervous system a gentle pause. What feels most supportive for you right now?` + label;
}

module.exports = { LIGHT_LINES, AFFIRMATIONS, crisisReply, fallbackSupport, demoReply };

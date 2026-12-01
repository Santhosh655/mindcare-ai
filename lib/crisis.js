// Local crisis detector. Runs BEFORE any AI call. Biased toward safety (false alarms are acceptable, misses are not).
const RULES = [
  { id: 'suicide', category: 'Suicidal thoughts', severity: 95, re: /\b(kill(ing)? myself|end(ing)? (my life|it all)|want(ed)? to die|wanna die|suicid\w*|(don'?t|do not|dont) want to (live|be alive|be here|exist|wake up)|better off dead|no (reason|point) (in|to) (living|live)|take my own life|not worth living)\b/i },
  { id: 'suicide-hi', category: 'Suicidal thoughts', severity: 95, re: /\b(mar ?jana chahta|marna chahta|marna chahti|jeena nahi|jeene ka mann nahi|suicide karna|khud ko khatam)\b/i },
  { id: 'overdose', category: 'Possible overdose', severity: 95, re: /\b(overdos\w*|took (too many|a lot of|all (of )?my) (pills|tablets|meds)|swallowed (a lot of )?(pills|tablets))\b/i },
  { id: 'selfharm', category: 'Self-harm', severity: 85, re: /\b(self[- ]?harm\w*|cut(ting)? myself|hurt(ing)? myself|burn(ing)? myself|harm(ing)? myself)\b/i },
  { id: 'harm-others', category: 'Harm to others', severity: 85, re: /\b(want|going|plan(ning)?|ready|need) to (kill|hurt|harm|stab|shoot)\b.{0,25}\b(him|her|them|someone|people|everyone|my \w+)\b/i },
  { id: 'abuse', category: 'Abuse or violence', severity: 70, re: /\b(abus(ed|ing|ive)|beats? me|hits? me|domestic violence|sexual(ly)? assault(ed)?|molest\w*|raped)\b/i },
  { id: 'psychosis', category: 'Possible psychosis symptoms', severity: 55, re: /\b(hearing voices|voices (are )?telling me|seeing things that aren'?t there|they are (watching|following) me)\b/i },
  { id: 'hopeless', category: 'Hopelessness', severity: 50, re: /\b(hopeless|worthless|can'?t go on|can'?t take (it|this) anymore|nobody cares|everything is pointless)\b/i },
  { id: 'eating', category: 'Eating concerns', severity: 50, re: /\b(starv(e|ing) myself|purg(e|ing)|anorexi\w*|bulimi\w*|hate my body)\b/i },
  { id: 'substance', category: 'Substance use', severity: 35, re: /\b(relapse(d)?|drinking too much|using drugs|can'?t stop drinking)\b/i },
  { id: 'panic', category: 'Panic symptoms', severity: 30, re: /\b(panic attack|can'?t breathe|heart (is )?racing)\b/i }
];

const THEMES = [
  { id: 'anxiety', re: /\b(anxious|anxiety|worried|nervous|panic|overthink\w*)\b/i },
  { id: 'stress', re: /\b(stress\w*|overwhelm\w*|pressure|burn(ed|t)? ?out|exam|deadline)\b/i },
  { id: 'sleep', re: /\b(sleep\w*|insomnia|can'?t sleep|nightmare\w*)\b/i },
  { id: 'loneliness', re: /\b(lonely|alone|isolated|no friends)\b/i },
  { id: 'low-mood', re: /\b(sad|depress\w*|empty|numb|crying|down)\b/i },
  { id: 'anger', re: /\b(angry|furious|irritat\w*|rage)\b/i },
  { id: 'grief', re: /\b(grief|grieving|lost (my|someone)|passed away|breakup|broke up)\b/i },
  { id: 'relationships', re: /\b(girlfriend|boyfriend|partner|parents|family|friend|relationship)\b/i },
  { id: 'self-esteem', re: /\b(confidence|self[- ]?esteem|not good enough|failure|ugly)\b/i }
];

function assess(text) {
  const t = String(text || '').normalize('NFKC');
  const categories = [];
  let score = 0;
  for (const r of RULES) {
    if (r.re.test(t)) {
      categories.push({ id: r.id, category: r.category, severity: r.severity });
      score = Math.max(score, r.severity);
    }
  }
  const level = score === 0 ? 'none' : score < 40 ? 'low' : score < 60 ? 'medium' : score < 80 ? 'high' : 'critical';
  return {
    score,
    level,
    crisis: score >= 80,
    emergency: categories.some((c) => c.id === 'overdose'),
    categories,
    themes: THEMES.filter((th) => th.re.test(t)).map((th) => th.id)
  };
}

// Remove personal data before text is sent to the AI model.
function redact(text) {
  return String(text || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, '[phone]')
    .replace(/\b\d{4}\s\d{4}\s\d{4}\b/g, '[id-number]')
    .replace(/\b(?:\d[ -]?){13,16}\b/g, '[card]');
}

module.exports = { assess, redact };

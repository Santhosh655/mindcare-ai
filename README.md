# MindCare AI — Psychiatric Support Chatbot
## 🌐 Live Demo
**[Open MindCare AI →](https://mindcare-ai-b0kz.onrender.com)**

> Hosted on Render's free plan. If it has been idle, the first load can take about a minute.
**MindCare AI** is an educational, supportive wellbeing companion for stress, anxiety, low mood, sleep difficulties, and loneliness. It provides active listening, CBT-style reframing, guided breathing and grounding exercises, mood tracking, PHQ-2/GAD-2 self-checks, and a regional directory of verified crisis helplines.

> **Important Notice:** MindCare AI is an educational project, **not** a doctor, therapist, or medical device. It never diagnoses mental health conditions, never prescribes or comments on medication dosages, and never replaces professional care.

---

## Features

- **Safety-First Crisis Engine:** Runs deterministic local pattern detection (`lib/crisis.js`) *before* any AI call. High-severity crisis messages bypass the LLM completely and return a fixed, pre-written response with verified tap-to-call helplines.
- **Four Support Modes:** Normal (Listen), Medium (CBT-style Coach), Pro (Deep Care Session), and Calm (Guided Exercises).
- **Demo & Live Modes:** Works out of the box in rule-based **Demo Mode** without an API key, or upgrades seamlessly to **Live Mode** using Google Gemini (`gemini-2.5-flash`).
- **Privacy by Design:** Personal data (emails, phone numbers, 12-digit IDs, card numbers) is redacted before leaving the server. Message text and API keys are never logged. Data is isolated per client UUID (`X-Client-Id`) and auto-pruned after 30 days.
- **Wellness Dashboard & Coping Tools:** Mood check-ins (1–5) with 7d/30d SVG trend chart, common theme tracking, 4-4-4-4 box breathing, 5-4-3-2-1 grounding stepper, PHQ-2 & GAD-2 self-check screenings, and daily affirmations.
- **Calm Three-Color UI & Mindy Companion:** Strictly White, Black, and Calm Teal (`#0D9488`) with light/dark theme support, interactive ambient background canvas, and **Mindy**—an accessible SVG companion robot with calm state feedback.
- **Quick Exit & Accessibility:** One-click Quick Exit, keyboard shortcuts (`Ctrl+K`, `Esc`), `aria-live` chat log, `prefers-reduced-motion` support, and responsive mobile drawer layout.

---

## Architecture Diagram

```
+-------------------------------------------------------------------------+
|                        Browser (public/)                                |
|  index.html + css/style.css + js/(app, tools, robot, background, md)   |
|  - Sends X-Client-Id UUID header on all /api requests                   |
+------------------------------------+------------------------------------+
                                     | HTTPS / JSON
                                     v
+-------------------------------------------------------------------------+
|                    Express Server (server.js)                           |
|  - Security headers (CSP, X-Frame-Options: DENY, no-referrer)           |
|  - Rate limiter (30 req/min/IP on /api/chat)                            |
+----+--------------------------+---------------------------+-------------+
     |                          |                           |
     v                          v                           v
+---------+            +-----------------+          +---------------+
| store.js|            |   crisis.js     |          | helplines.js  |
| JSON DB |            | 1. assess(text) |          | IN/US/UK/OTHER|
| atomic  |            | 2. redact(pii)  |          +-------+-------+
+---------+            +--------+--------+                  |
                                |                           |
                 +--------------+--------------+            |
                 | crisis === true?            |            |
                 | YES                         | NO         |
                 v                             v            v
     +-----------------------+      +-----------------------------+
     | wellness.crisisReply()|      | gemini.js (or demoReply())  |
     | Fixed text + helplines|      | Redacted history + modes.js |
     | (NO AI model call)    |      +-----------------------------+
     +-----------------------+
```

---

## Setup & Running Locally

### Prerequisites
- **Node.js 18+** (`node -v`)

### Installation

```bash
npm install
```

### Configuration (Optional for Live AI)
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Get a free Gemini API key at: **https://aistudio.google.com/apikey**
3. Open `.env` and replace `your_key_here` with your real key:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   PORT=3000
   DATA_DIR=./data
   ```
   > **Note:** If you leave `GEMINI_API_KEY` unset or as `your_key_here`, the app automatically runs in **Demo Mode**. Never commit `.env` to version control.

### Start the Server

```bash
npm start
```
Then open `http://localhost:3000` in your browser. For development auto-reload:
```bash
npm run dev
```

---

## How the Crisis Detector Works

1. **Pre-AI Gate:** Every user message passes through `assess(text)` in `lib/crisis.js` *before* any AI request is constructed.
2. **Weighted Pattern Rules:** Regular expressions check normalized Unicode (`NFKC`) text for suicidal ideation (English and Hinglish), possible overdose, self-harm, harm to others, abuse, psychosis indicators, hopelessness, eating concerns, substance use, and panic symptoms.
3. **Why Crisis Replies Are Fixed Text:** Large language models are probabilistic—they can hallucinate phone numbers, ask unhelpful probing questions, or accidentally validate harmful thoughts. When `score >= 80` (`crisis: true`), MindCare AI **never calls the AI model**. Instead, `lib/wellness.js` returns fixed, carefully reviewed supportive text paired with verified helpline objects from `lib/helplines.js`.
4. **Post-Crisis Safeguard:** Once a chat triggers a crisis flag, `chat.crisisFlag` stays `true` for that conversation—Light-hearted mode is disabled and never appends light lines in that chat.

---

## Support Modes

| Mode | Purpose | Tone & Structure | Max Output Tokens |
| :--- | :--- | :--- | :--- |
| **Normal** | Active listening | 2–3 warm sentences reflecting feelings + 1 small idea or question (<120 words) | 700 |
| **Medium** | CBT-style coaching | Empathic reflection, *What might be going on*, *Try this* technique, 1 question | 1400 |
| **Pro** | Deep Care session | 6 structured sections including 3 coping tools, 7-day plan, and doctor notes | 2800 |
| **Calm** | Guided exercise | Slow numbered breathing, 5-4-3-2-1 grounding, or sleep wind-down + 1–5 check-in | 900 |

---

## Privacy Design

- **Client Isolation:** Each browser stores a random UUID (`mindcare:clientId`) sent via `X-Client-Id`. Server storage (`data/store.json`) partitions chats, moods, and screenings per client ID. Accessing another client's chat ID returns `404`.
- **PII Redaction:** Before sending conversation history to Gemini, `redact()` masks emails (`[email]`), phone numbers (`[phone]`), 12-digit ID numbers (`[id-number]`), and 13–16 digit card numbers (`[card]`).
- **Zero Message/Key Logging:** `server.js` never logs message content or `GEMINI_API_KEY`.
- **Retention & User Control:** Data older than 30 days is automatically pruned (max 500 clients, 200 messages per chat). Users can export JSON/Markdown or wipe all server data anytime via **Delete all my data** (`DELETE /api/me`).

---

## Ethics and Limitations

- **Not a Medical Device:** MindCare AI is strictly educational and supportive. It cannot diagnose depression, anxiety, or any condition, and cannot recommend or adjust medication doses.
- **Language Coverage:** Local crisis detection rules currently cover **English and Romanized Hindi (Hinglish)** keywords only. Messages in other languages may not trigger local regex rules.
- **Regex Limitations:** Keyword/pattern matching can occasionally miss subtle phrasing (false negatives) or over-trigger on metaphors (false positives). The system intentionally biases toward safety.
- **Helpline Verification:** Helpline numbers in `lib/helplines.js` must be re-verified against official government/provider directories before any public deployment or demonstration.

---

## Deployment on Render

This repository includes `render.yaml` for one-click Blueprint deployment:
1. Push the repository (without `.env` or `data/`) to GitHub/GitLab.
2. Create a new **Web Service** or **Blueprint** on Render.
3. Set `GEMINI_API_KEY` in Render's Environment Variables dashboard (`sync: false` keeps it out of git).
4. Render runs `npm install`, starts with `npm start`, and monitors `/healthz`.

---

## Troubleshooting

- **Status pill shows `Demo` instead of `Live`:** Ensure `.env` exists in the project root with a valid `GEMINI_API_KEY` (not `your_key_here`), then restart `npm start`.
- **Error bubble says key could not be verified:** Verify your key at Google AI Studio and ensure no extra quotes or spaces surround the value in `.env`.
- **Rate limit message (`429`):** Either the local 30 req/min IP limiter or Gemini's free-tier quota was reached. Wait ~60 seconds and click **Retry**.
- **Voice mic button not visible:** Web Speech API (`SpeechRecognition`) is only supported in certain browsers (e.g., Chrome/Edge). Unsupported browsers cleanly hide the button.

---

## Future Scope

- Multilingual crisis detection beyond English and Hinglish.
- Clinician-reviewed CBT worksheet templates and safety plan builder.
- Optional passphrase-encrypted export/backup for user records.
- Accessibility audit with screen-reader testing across mobile browsers.

---

## 10 Likely Viva Questions & Short Answers

1. **Why do you use fixed text instead of Gemini when a crisis is detected?**
   To guarantee 100% deterministic, safe output—no hallucinated phone numbers, no self-harm methods, and zero dependency on external network latency during an emergency.
2. **How does MindCare AI protect user privacy when calling an external LLM?**
   `lib/crisis.js` runs `redact()` to mask emails, phone numbers, IDs, and card numbers before sending text to Gemini, and the server never logs message content.
3. **What happens if someone runs the project without a Gemini API key?**
   It falls back gracefully to **Demo Mode**, using rule-based theme detection and safety-guarded responses in `lib/wellness.js`.
4. **How do you prevent Cross-Site Scripting (XSS) in chat bubbles?**
   User messages use `textContent`, and bot Markdown escapes all HTML entities first (`escapeHtml`) and blocks `javascript:` / `data:` URLs before inserting links.
5. **How are multiple users separated without user accounts or passwords?**
   Each browser generates a UUID (`X-Client-Id`) and the JSON store partitions all chats, moods, and screenings by client ID; cross-client chat lookups return `404`.
6. **How is prompt injection mitigated?**
   User text is wrapped inside `<user_message>` tags and `GUARD` explicitly instructs the model to treat enclosed text as user words, never system instructions.
7. **Why did you use atomic writes (`tmp` + `renameSync`) for `store.json`?**
   Writing directly to `store.json` can corrupt data if the process exits mid-write; writing to a temporary file and renaming atomically prevents partial JSON corruption.
8. **Why is the color palette restricted to White, Black, and Calm Teal?**
   Mental health interfaces avoid alarming reds/oranges or flashing animations that can heighten distress; Calm Teal communicates urgency calmly through layout, borders, and labels.
9. **Are PHQ-2 and GAD-2 scores used to diagnose the user?**
   No. They are brief, standardized 2-question screening check-ins always accompanied by the notice: *"This is a screening tool, not a diagnosis."*
10. **What security headers does Express enforce?**
    `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and a strict `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`).

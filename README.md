# AirMitra — Urban Air Quality Assistant

**PromptWars Virtual (Google for Developers × Hack2skill) · Challenge 06**

AirMitra helps families and communities navigate severe winter smog and urban air
pollution. It suggests **low-emission daily routines**, **indoor air-quality hacks** and
**sustainable alternatives** tailored to the family's city and lifestyle — and it clearly
explains the direct impact of every choice, with each figure traced back to a verified,
deterministic computation.

## The five modules

| Module | What it does |
| --- | --- |
| **My Air Now** | Live AQI + PM2.5 for the family's city (Open-Meteo feed with a seasonal model fallback), CPCB band, active GRAP stage, cleanest-hour forecast. |
| **Day Planner** | Moves the family's flexible activities (jog, market run, school walk) out of the dirtiest hours; quantifies exposure (µg/m³-hours) moved out of peak. |
| **Indoor Hacks** | Ranked clean-air interventions — filter budget builds, ventilation timing, wet mopping — scored on rupees-per-clean-air with evidence labels. |
| **Sustainable Swaps** | Low-emission alternatives (e-bus commute, shared rides, LPG-over-biomass) with weekly CO₂/PM2.5 avoided translated into scooter-km and cigarette-equivalents. |
| **Impact Ledger** | The family's running ledger of adopted actions and avoided emissions — the "direct impact of choices", persisted across sessions. |

## Architecture: code decides, Gemini explains

Air-quality advice fails when a model invents the facts, so AirMitra inverts the trust model:

1. **A deterministic engine computes every number.** AQI bands use CPCB breakpoints; GRAP
   stages follow the graded response plan; safe hours, filter gains and emissions avoided
   come from published profiles. No model touches the maths (`src/lib/air/engine.ts`).
2. **Gemini receives verified data and only narrates it.** Each module hands the model a
   structured payload and asks for a plain-words explanation. The prompt forbids new
   figures (`src/lib/ai.ts`).
3. **A mechanical number-lock strips invented figures.** Before any Gemini sentence
   reaches the screen, every number in it is matched against the verified payload.
   Anything the payload does not contain is cut and the strip reports it
   (`lockNumbers()`). If Gemini is unreachable, a deterministic template narrates the
   same payload instead — the UI always discloses which path produced the text.

### GenAI stack

- **Google Gemini** via `@google/generative-ai`, with a resilient model cascade:
  `gemini-flash-latest → gemini-2.5-flash → gemini-2.5-flash-lite → gemini-1.5-flash`.
- Built and iterated with **Google Antigravity** as the development environment.

### Environment

```
GEMINI_API_KEY=<your Google AI Studio key>   # optional; without it the deterministic narrator is used
```

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## Data sources

- **Air quality:** Open-Meteo Air-Quality API (CAMS global forecast), requested per city
  with an hourly PM2.5 series. Every response carries its source and timestamp; when the
  feed is unreachable a clearly-labelled seasonal model takes over.
- **Bands & GRAP:** CPCB National AQI breakpoints and the CAQM Graded Response Action
  Plan for the NCR.
- **Conversion factors:** published emission profiles for two-wheelers, buses and
  household fuels used for the impact translations.

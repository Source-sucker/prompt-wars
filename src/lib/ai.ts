// AirMitra explain layer: Gemini narrates a verified payload, never invents it.
// A mechanical number-lock strips any figure the model adds that is absent
// from the payload. Falls back to a deterministic template if Gemini is
// unreachable or no GEMINI_API_KEY is configured.

import { GoogleGenerativeAI } from "@google/generative-ai";

const CANDIDATE_MODELS = [
  "gemini-flash-latest", // Aliases to the newest GA Flash model — no dead round-trips
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-1.5-flash", // Legacy fallback for older API projects
];

const EXTRA_ALLOWED = new Set(["2.5", "10", "24", "45", "0.5"]);

function collectAllowedNumbers(payload: unknown): Set<string> {
  const set = new Set<string>();
  const walk = (v: unknown) => {
    if (v == null) return;
    if (typeof v === "number") {
      set.add(String(v));
      set.add(String(Math.round(v)));
      set.add(v.toFixed(1));
      set.add(v.toFixed(2));
      return;
    }
    if (typeof v === "string") {
      for (const m of v.matchAll(/\d+(?:\.\d+)?/g)) set.add(m[0]);
      return;
    }
    if (Array.isArray(v)) v.forEach(walk);
    else if (typeof v === "object") Object.values(v as Record<string, unknown>).forEach(walk);
  };
  walk(payload);
  return set;
}

export function lockNumbers(text: string, payload: unknown): { text: string; locked: number } {
  const allowed = collectAllowedNumbers(payload);
  let locked = 0;
  const out = text.replace(/\d+(?:\.\d+)?/g, (n) => {
    if (allowed.has(n) || EXTRA_ALLOWED.has(n)) return n;
    locked++;
    return "…";
  });
  return { text: out, locked };
}

const TOPIC_PROMPTS: Record<string, string> = {
  air: "Explain the current air quality to a family in 2-3 short sentences. Mention the band, the main health move for the next few hours, and the cleanest hour. Warm, practical, no jargon.",
  planner: "Explain the suggested schedule shifts in 2-3 short sentences. Emphasise the total exposure moved out of peak hours and name the single best swap (hour A to hour B).",
  indoor: "Explain the ranked indoor plan in 2-3 short sentences. Lead with the top hack and why it wins on rupees-per-clean-air, then mention the cheapest zero-cost habit.",
  swaps: "Explain the swap impact in 2-3 short sentences. Name the biggest weekly CO2 or PM2.5 saving and one concrete translation (scooter-km or cigarette-equivalents).",
  ledger: "Summarise the family's weekly impact ledger in 2-3 warm sentences. Praise the streak, name the total avoided numbers, and suggest one next action.",
};

export interface ExplainResult {
  text: string;
  locked: number;
  model: string;
}

export async function explain(topic: string, payload: unknown): Promise<ExplainResult> {
  const instruction = TOPIC_PROMPTS[topic] ?? TOPIC_PROMPTS.air;
  const apiKey = process.env.GEMINI_API_KEY || "";
  if (!apiKey) {
    return { text: fallbackText(topic, payload), locked: 0, model: "template-fallback" };
  }
  const system =
    "You are AirMitra, an honest air-quality guide for Indian families in winter smog. " +
    "You receive a VERIFIED PAYLOAD computed by deterministic code. You may use ONLY the numbers present in it " +
    "(times like 07:00 and units like PM2.5 are fine). Never add a new figure, percentage, price or health claim. " +
    "Be warm, concrete and brief. Plain text only, no markdown, no bullet points.";
  const user = `VERIFIED PAYLOAD:\n${JSON.stringify(payload)}\n\nTask: ${instruction}`;
  try {
    const genai = new GoogleGenerativeAI(apiKey);
    let lastError: unknown = null;
    for (const name of CANDIDATE_MODELS) {
      try {
        const model = genai.getGenerativeModel({ model: name });
        const result = await model.generateContent([
          { text: `Instruction: ${system}` },
          { text: user },
        ]);
        const raw = (result.response.text() ?? "").trim();
        if (!raw) throw new Error("empty completion");
        const { text, locked } = lockNumbers(raw, payload);
        return { text, locked, model: name };
      } catch (e) {
        lastError = e;
      }
    }
    throw lastError ?? new Error("all Gemini candidates failed");
  } catch {
    return {
      text: fallbackText(topic, payload),
      locked: 0,
      model: "template-fallback",
    };
  }
}

function fallbackText(topic: string, payload: unknown): string {
  const p = (payload as Record<string, unknown>) ?? {};
  switch (topic) {
    case "air": {
      const cur = (p.current ?? {}) as Record<string, unknown>;
      const clean = (p.cleanest ?? {}) as Record<string, unknown>;
      const grap = (p.grap ?? {}) as Record<string, unknown>;
      return `Your city's air sits in the ${String(cur.bandLabel ?? "current")} band at PM2.5 ${String(cur.pm25 ?? "—")} µg/m³ (AQI ${String(cur.aqi ?? "—")}). ${String(grap.summary ?? "")} The cleanest hour ahead is ${String(clean.hourLabel ?? "—")} at PM2.5 ${String(clean.pm25 ?? "—")} — schedule outdoor chores there.`;
    }
    case "planner": {
      const res = (p.plan ?? {}) as Record<string, unknown>;
      return `Shifting your flexible activities out of the ${String(res.dirtiestHourLabel ?? "peak")} peak moves ${String(res.totalExposureMoved ?? "—")} µg/m³-hours of exposure out of your family's week. The cleanest window is ${String(res.cleanestHourLabel ?? "—")} at PM2.5 ${String(res.cleanestPm25 ?? "—")}. Apply the biggest single shift first — it does most of the work.`;
    }
    case "indoor": {
      const top = ((p.hacks ?? []) as Array<Record<string, unknown>>)[0] ?? {};
      return `Start with ${String(top.title ?? "the top hack")}: an estimated ${String(top.effectiveReduction ?? "—")}% PM2.5 cut for ₹${String(top.costInr ?? "—")}, based on ${String(top.evidence ?? "field studies")}. Pair it with zero-cost habits — ventilation timing and wet mopping compound the effect.`;
    }
    case "swaps": {
      const totals = (p.totals ?? {}) as Record<string, unknown>;
      return `These swaps avoid ${String(totals.co2Kg ?? "—")} kg CO₂ and ${String(totals.pmGrams ?? "—")} g PM2.5 per week — like taking a scooter off the road for ${String(totals.scooterKm ?? "—")} km, and ${String(totals.cigarettes ?? "—")} cigarettes' worth of particulate not emitted — while saving ₹${String(totals.rupees ?? "—")}.`;
    }
    default: {
      return `Your ledger this week records every verified action and its impact number. Keep the streak going and add one more module action to compound it.`;
    }
  }
}

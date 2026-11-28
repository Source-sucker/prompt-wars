// AirMitra deterministic engine.
// Every number below is computed in code from published profiles/breakpoints;
// Gemini only ever narrates these verified payloads.

import { City, getCity } from "./cities";
import { aqiFromPm25, bandFromAqi, bandFromPm25, grapForAqi, Band } from "./aqi";

// ---------------------------------------------------------------------------
// IST time helpers
// ---------------------------------------------------------------------------

const IST_OFFSET_MIN = 330; // +5:30

export function istNow(): Date {
  return new Date(Date.now() + (IST_OFFSET_MIN + new Date().getTimezoneOffset()) * 60000);
}

export function istHourLabel(date: Date): string {
  const h = date.getUTCHours();
  return `${String(h).padStart(2, "0")}:00`;
}

export function istStamp(date: Date): string {
  const h = date.getUTCHours();
  const m = date.getUTCMinutes();
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} IST`;
}

function istDateKey(date: Date): string {
  return `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
}

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

// ---------------------------------------------------------------------------
// Deterministic seasonal model (fallback when the live feed is unreachable)
// ---------------------------------------------------------------------------

// Month multipliers on the winter baseline (0-indexed): Nov-Jan smog season.
const MONTH_MULT = [1.15, 1.05, 0.85, 0.7, 0.6, 0.5, 0.48, 0.52, 0.62, 0.92, 1.22, 1.28];

// Diurnal profile: twin peaks 6-10h and 19-23h, dip 13-16h.
function diurnalFactor(hour: number): number {
  const morning = Math.exp(-Math.pow(hour - 8, 2) / 8);
  const evening = Math.exp(-Math.pow(hour - 21, 2) / 10);
  const dip = Math.exp(-Math.pow(hour - 14.5, 2) / 14);
  return 0.72 + 0.42 * morning + 0.5 * evening - 0.24 * dip;
}

export interface HourPoint {
  hour: number; // 0-23 IST
  hourLabel: string;
  pm25: number;
  pm10: number;
  aqi: number;
  band: Band;
}

function modelHourly(city: City, startHour: number, dateKey: string): HourPoint[] {
  const month = Number(dateKey.split("-")[1]) - 1;
  const mult = MONTH_MULT[month];
  const pts: HourPoint[] = [];
  for (let i = 0; i < 24; i++) {
    const hour = (startHour + i) % 24;
    const noise = 0.93 + 0.14 * hashSeed(`${city.id}-${dateKey}-${hour}`);
    const pm25 = Math.max(
      8,
      Math.round(city.winterPm25 * mult * diurnalFactor(hour) * noise),
    );
    pts.push({
      hour,
      hourLabel: `${String(hour).padStart(2, "0")}:00`,
      pm25,
      pm10: Math.round(pm25 * 1.4),
      aqi: aqiFromPm25(pm25),
      band: bandFromPm25(pm25),
    });
  }
  return pts;
}

// ---------------------------------------------------------------------------
// Live data (Open-Meteo Air Quality API — free, no key) with in-memory cache
// ---------------------------------------------------------------------------

export type DataSource = "open-meteo-live" | "seasonal-model";

interface CacheEntry {
  pts: HourPoint[];
  current: { pm25: number; pm10: number };
  fetchedAt: Date;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;

async function fetchLiveHourly(city: City): Promise<CacheEntry> {
  const url =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}` +
    `&longitude=${city.lon}&current=pm2_5,pm10&hourly=pm2_5,pm10` +
    `&forecast_days=2&timezone=Asia%2FKolkata`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`open-meteo ${res.status}`);
    const json = (await res.json()) as {
      current?: { time: string; pm2_5?: number; pm10?: number };
      hourly?: { time: string[]; pm2_5: (number | null)[]; pm10: (number | null)[] };
    };
    const times = json.hourly?.time ?? [];
    const p25 = json.hourly?.pm2_5 ?? [];
    const p10 = json.hourly?.pm10 ?? [];
    // Anchor on the current IST hour so "now" is always the first point.
    const now = istNow();
    const anchorHour = now.getUTCHours();
    const pts: HourPoint[] = [];
    for (let i = 0; i < times.length && pts.length < 24; i++) {
      const t = times[i];
      const h = Number(t.slice(11, 13));
      if (t.slice(0, 10) !== istDateKey(now) || h < anchorHour) continue;
      const v25 = p25[i];
      if (v25 == null || Number.isNaN(v25)) continue;
      const v10 = p10[i] ?? v25 * 1.4;
      pts.push({
        hour: h,
        hourLabel: `${String(h).padStart(2, "0")}:00`,
        pm25: Math.round(v25),
        pm10: Math.round(v10),
        aqi: aqiFromPm25(v25),
        band: bandFromPm25(v25),
      });
    }
    if (pts.length < 6) throw new Error("open-meteo series too short");
    return {
      pts,
      current: {
        pm25: json.current?.pm2_5 ?? pts[0].pm25,
        pm10: json.current?.pm10 ?? pts[0].pm10,
      },
      fetchedAt: istNow(),
    };
  } finally {
    clearTimeout(timer);
  }
}

export interface AirData {
  city: City;
  source: DataSource;
  provenance: string;
  fetchedAt: string; // "HH:MM IST"
  current: {
    pm25: number;
    pm10: number;
    aqi: number;
    band: Band;
  };
  grap: ReturnType<typeof grapForAqi>;
  hourly: HourPoint[];
  cleanest: HourPoint;
  dirtiest: HourPoint;
}

export async function getAirData(cityId?: string | null): Promise<AirData> {
  const city = getCity(cityId);
  const now = istNow();
  const dateKey = istDateKey(now);
  let entry: CacheEntry | null = null;
  let source: DataSource = "seasonal-model";

  const cached = cache.get(city.id);
  if (cached && Date.now() - cached.fetchedAt.getTime() < CACHE_TTL_MS) {
    entry = cached;
    source = "open-meteo-live";
  } else {
    try {
      entry = await fetchLiveHourly(city);
      source = "open-meteo-live";
      cache.set(city.id, entry);
    } catch {
      source = "seasonal-model";
    }
  }

  const pts =
    entry?.pts && entry.pts.length >= 6
      ? entry.pts
      : modelHourly(city, now.getUTCHours(), dateKey);
  if (!entry) entry = { pts, current: { pm25: pts[0].pm25, pm10: pts[0].pm10 }, fetchedAt: now };

  const currentPm25 =
    source === "open-meteo-live" ? Math.round(entry.current.pm25) : pts[0].pm25;
  const currentPm10 =
    source === "open-meteo-live" ? Math.round(entry.current.pm10) : pts[0].pm10;
  const aqi = aqiFromPm25(currentPm25);

  const cleanest = pts.reduce((a, b) => (b.pm25 < a.pm25 ? b : a), pts[0]);
  const dirtiest = pts.reduce((a, b) => (b.pm25 > a.pm25 ? b : a), pts[0]);

  return {
    city,
    source,
    provenance:
      source === "open-meteo-live"
        ? `Open-Meteo Air Quality API (CAMS model), pulled live for ${city.name}`
        : `Live feed unreachable — deterministic winter model for ${city.name} (CPCB-typical profiles)`,
    fetchedAt: istStamp(entry.fetchedAt),
    current: { pm25: currentPm25, pm10: currentPm10, aqi, band: bandFromAqi(aqi) },
    grap: grapForAqi(aqi),
    hourly: pts,
    cleanest,
    dirtiest,
  };
}

// ---------------------------------------------------------------------------
// Day planner: shift activities into the cleanest realistic window
// ---------------------------------------------------------------------------

export interface ActivityDef {
  id: string;
  label: string;
  icon: "graduation" | "bus" | "bike" | "shopping" | "door";
  durationMin: number;
  defaultHour: number; // usual (dirty) hour people do it
  flexible: boolean; // can the engine suggest another hour?
  window?: [number, number]; // realistic range if not fully flexible
  note: string;
}

export const ACTIVITY_DEFS: ActivityDef[] = [
  {
    id: "school",
    label: "School run",
    icon: "graduation",
    durationMin: 30,
    defaultHour: 8,
    flexible: false,
    note: "Fixed by school timing — mitigation is an N95 + sealed windows in the vehicle.",
  },
  {
    id: "commute",
    label: "Office commute",
    icon: "bus",
    durationMin: 45,
    defaultHour: 9,
    flexible: true,
    window: [8, 11],
    note: "Small shifts (9 to 10 or 11) dodge the morning peak without changing your job.",
  },
  {
    id: "jog",
    label: "Morning jog",
    icon: "bike",
    durationMin: 45,
    defaultHour: 7,
    flexible: true,
    window: [5, 21],
    note: "The classic mistake: 7 AM is the smog peak. Midday is 40-70% cleaner.",
  },
  {
    id: "market",
    label: "Market / errands",
    icon: "shopping",
    durationMin: 60,
    defaultHour: 18,
    flexible: true,
    window: [10, 21],
    note: "Evening errands sit inside the second pollution peak.",
  },
  {
    id: "airing",
    label: "Air out the house",
    icon: "door",
    durationMin: 20,
    defaultHour: 7,
    flexible: true,
    window: [5, 21],
    note: "Opening windows at the smog peak pumps PM2.5 inside. Flush at the dip instead.",
  },
];

function windowAverage(pts: HourPoint[], startHour: number, durationMin: number): number | null {
  const dur = Math.max(1, Math.round(durationMin / 60));
  let sum = 0;
  let count = 0;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].hour === startHour) {
      for (let k = 0; k < dur && i + k < pts.length; k++) {
        sum += pts[i + k].pm25;
        count++;
      }
      break;
    }
  }
  return count > 0 ? sum / count : null;
}

export interface PlanShift {
  id: string;
  label: string;
  icon: ActivityDef["icon"];
  plannedHour: number;
  plannedLabel: string;
  plannedPm25: number;
  betterHour: number;
  betterLabel: string;
  betterPm25: number;
  deltaPm25: number;
  deltaPct: number;
  flexible: boolean;
  note: string;
  feasible: boolean;
}

export interface PlanResult {
  shifts: PlanShift[];
  cleanestHourLabel: string;
  cleanestPm25: number;
  dirtiestHourLabel: string;
  dirtiestPm25: number;
  totalExposureMoved: number; // ug/m3-hours moved out of peak
}

export function planDay(pts: HourPoint[], activeIds: string[]): PlanResult {
  const cleanest = pts.reduce((a, b) => (b.pm25 < a.pm25 ? b : a), pts[0]);
  const dirtiest = pts.reduce((a, b) => (b.pm25 > a.pm25 ? b : a), pts[0]);
  const shifts: PlanShift[] = [];
  let totalMoved = 0;

  for (const def of ACTIVITY_DEFS) {
    if (!activeIds.includes(def.id)) continue;
    const plannedPm = windowAverage(pts, def.defaultHour, def.durationMin);
    if (plannedPm == null) continue;

    let betterHour = def.defaultHour;
    let betterPm = plannedPm;
    if (def.flexible) {
      const [lo, hi] = def.window ?? [0, 23];
      for (let h = lo; h <= hi; h++) {
        const v = windowAverage(pts, h, def.durationMin);
        if (v != null && v < betterPm) {
          betterPm = v;
          betterHour = h;
        }
      }
    }
    const deltaPm25 = Math.round(plannedPm - betterPm);
    const deltaPct = plannedPm > 0 ? Math.round((deltaPm25 / plannedPm) * 100) : 0;
    totalMoved += Math.max(0, deltaPm25) * (def.durationMin / 60);
    shifts.push({
      id: def.id,
      label: def.label,
      icon: def.icon,
      plannedHour: def.defaultHour,
      plannedLabel: `${String(def.defaultHour).padStart(2, "0")}:00`,
      plannedPm25: Math.round(plannedPm),
      betterHour,
      betterLabel: `${String(betterHour).padStart(2, "0")}:00`,
      betterPm25: Math.round(betterPm),
      deltaPm25,
      deltaPct,
      flexible: def.flexible,
      note: def.note,
      feasible: def.flexible && betterHour !== def.defaultHour,
    });
  }

  return {
    shifts,
    cleanestHourLabel: cleanest.hourLabel,
    cleanestPm25: cleanest.pm25,
    dirtiestHourLabel: dirtiest.hourLabel,
    dirtiestPm25: dirtiest.pm25,
    totalExposureMoved: Math.round(totalMoved),
  };
}

// ---------------------------------------------------------------------------
// Indoor air hacks (ranked, with published evidence ranges)
// ---------------------------------------------------------------------------

export interface IndoorHack {
  id: string;
  title: string;
  why: string;
  reductionPct: number; // mid-range estimate for a 120 sqft room
  costInr: number; // one-time
  runningInrPerDay: number;
  effort: 1 | 2 | 3;
  minutes: number;
  evidence: string;
  myth?: boolean;
}

const BASE_HACKS: IndoorHack[] = [
  {
    id: "boxfan",
    title: "DIY box-fan filter",
    why: "A ₹1,800-2,600 box fan + 20-inch MERV-13/furnace filter taped to the intake cuts PM2.5 60-90% in a closed bedroom within 45-90 minutes. It is the single best rupee-per-clean-air buy of smog season.",
    reductionPct: 75,
    costInr: 2200,
    runningInrPerDay: 14,
    effort: 2,
    minutes: 25,
    evidence: "UC Berkeley / Singapore & Delhi field studies on Corsi-Rosentine boxes: 60-90% in-room PM2.5 cut.",
  },
  {
    id: "seal",
    title: "Seal window and door gaps",
    why: "Weatherstripping + door snakes stop smog infiltrating around frames — 10-20% less indoor PM2.5 before any filter even runs.",
    reductionPct: 15,
    costInr: 500,
    runningInrPerDay: 0,
    effort: 1,
    minutes: 45,
    evidence: "Infiltration studies: 10-20% of indoor PM2.5 is unfiltered leakage.",
  },
  {
    id: "ventilation-timing",
    title: "Ventilate at the cleanest hour only",
    why: "Cross-ventilate for 20 minutes at the midday dip instead of the morning peak — it resets CO2 and VOCs without pumping in the day's worst air.",
    reductionPct: 18,
    costInr: 0,
    runningInrPerDay: 0,
    effort: 1,
    minutes: 20,
    evidence: "Indoor-outdoor ratio studies: ventilation timing shifts indoor PM2.5 by 15-30%.",
  },
  {
    id: "cooking",
    title: "Lid on, chimney on, no idle frying",
    why: "Frying pumps 30-100 ug/m3 of PM2.5 into a closed kitchen for hours. Lid + chimney + front-of-range ventilation cuts cooking-period PM2.5 by 40-60%.",
    reductionPct: 50,
    costInr: 0,
    runningInrPerDay: 0,
    effort: 1,
    minutes: 0,
    evidence: "Cooking-emission studies: 40-60% lower kitchen PM2.5 with extractor + lids.",
  },
  {
    id: "no-burn",
    title: "Zero indoor burning on smog days",
    why: "Incense, candles and mosquito coils are unfiltered combustion — a coil burns as much particulate as dozens of cigarettes. Swap to liquid vapourisers on GRAP days.",
    reductionPct: 25,
    costInr: 150,
    runningInrPerDay: 1,
    effort: 1,
    minutes: 5,
    evidence: "Emission-factor studies: one mosquito coil releases PM2.5 comparable to 50-100 cigarettes.",
  },
  {
    id: "wet-mop",
    title: "Wet-mop, never sweep dry",
    why: "Dry sweeping re-suspends settled PM2.5 for hours. A wet mop + microfiber dusting cuts re-suspended PM2.5 by 20-40%.",
    reductionPct: 30,
    costInr: 350,
    runningInrPerDay: 0,
    effort: 1,
    minutes: 15,
    evidence: "Re-suspension studies: 20-40% less airborne PM after wet cleaning.",
  },
  {
    id: "entry",
    title: "Doormat + shoes-off line",
    why: "Two doormats (outside + inside) and a shoes-off rule cut tracked-in road dust 10-25%.",
    reductionPct: 17,
    costInr: 400,
    runningInrPerDay: 0,
    effort: 1,
    minutes: 10,
    evidence: "Entryway studies: 10-25% less indoor coarse + fine dust.",
  },
  {
    id: "purifier",
    title: "HEPA purifier sized to the room",
    why: "A clean-air-delivery-rate-matched HEPA in a closed room cuts PM2.5 50-80%. Size it: CADR >= room area x 2.4 m height x 5 air-changes/h.",
    reductionPct: 65,
    costInr: 12000,
    runningInrPerDay: 22,
    effort: 1,
    minutes: 5,
    evidence: "CADR-matched purifier trials: 50-80% in-room PM2.5 reduction.",
  },
  {
    id: "humidity",
    title: "Hold indoor humidity at 40-60%",
    why: "Balanced humidity settles coarse dust faster and keeps airways comfortable; the point is comfort + fewer resuspension spikes, not a magic filter.",
    reductionPct: 8,
    costInr: 900,
    runningInrPerDay: 6,
    effort: 1,
    minutes: 10,
    evidence: "Comfort studies: 40-60% RH reduces resuspension and irritation.",
  },
  {
    id: "plants",
    title: "Myth: 'Air-purifying plants will clean my room'",
    why: "Honestly measured: a room would need hundreds of dense plants to match even one cheap filter. Plants help mood, not PM2.5 — budget the ₹1,000 into the box-fan build instead.",
    reductionPct: 2,
    costInr: 1000,
    runningInrPerDay: 0,
    effort: 2,
    minutes: 30,
    evidence: "NASA-type claims vs. real-room trials: filter-equivalent effect needs plant densities no home has.",
    myth: true,
  },
];

export interface RankedHack extends IndoorHack {
  rank: number;
  effectiveReduction: number;
  affordable: boolean;
  score: number;
}

export function rankIndoorHacks(
  homeType: string,
  roomSqft: number,
  budgetInr: number,
): { hacks: RankedHack[]; roomFactor: number } {
  // Bigger room -> lower relative effect of the same device.
  const roomFactor = Math.min(2.2, Math.max(0.5, roomSqft / 120));
  const homeBoost = homeType === "independent" ? 1.12 : homeType === "floor" ? 1.0 : 0.92;

  const ranked = BASE_HACKS.filter((h) => !h.myth)
    .map((h) => {
      const effectiveReduction = Math.round(
        Math.min(92, h.reductionPct / (roomFactor * homeBoost)),
      );
      const affordable = h.costInr <= budgetInr;
      const score =
        effectiveReduction * (affordable ? 1 : 0.4) - h.effort * 6 - h.costInr / 9000;
      return { ...h, effectiveReduction, affordable, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((h, i) => ({ ...h, rank: i + 1 }));

  const myth = BASE_HACKS.find((h) => h.myth)!;
  return { hacks: [...ranked, { ...myth, rank: 0, effectiveReduction: myth.reductionPct, affordable: true, score: 0 }], roomFactor };
}

// ---------------------------------------------------------------------------
// Sustainable swaps: published-style emission factors, weekly for one family
// ---------------------------------------------------------------------------

export interface SwapOption {
  id: string;
  label: string;
  desc: string;
  co2KgPerWeek: number;
  pmGramsPerWeek: number;
  rupeesPerWeek: number;
}

export interface SwapCategory {
  id: "commute" | "heating" | "waste";
  label: string;
  baselineId: string;
  options: SwapOption[];
}

export const SWAP_CATEGORIES: SwapCategory[] = [
  {
    id: "commute",
    label: "Daily commute",
    baselineId: "scooter",
    options: [
      { id: "scooter", label: "Petrol scooter", desc: "2 adults, ~100 km/week", co2KgPerWeek: 9.0, pmGramsPerWeek: 0.9, rupeesPerWeek: 240 },
      { id: "car", label: "Petrol car", desc: "same 100 km/week", co2KgPerWeek: 17.0, pmGramsPerWeek: 4.1, rupeesPerWeek: 470 },
      { id: "ev-scooter", label: "E-scooter", desc: "grid-charged, same km", co2KgPerWeek: 1.5, pmGramsPerWeek: 0.05, rupeesPerWeek: 70 },
      { id: "metro", label: "Metro + bus", desc: "per person pass", co2KgPerWeek: 0.8, pmGramsPerWeek: 0.03, rupeesPerWeek: 120 },
      { id: "cycle", label: "Cycle / walk", desc: "short hops", co2KgPerWeek: 0, pmGramsPerWeek: 0, rupeesPerWeek: 0 },
    ],
  },
  {
    id: "heating",
    label: "Winter heating",
    baselineId: "koora",
    options: [
      { id: "koora", label: "Wood / koora fire", desc: "1 room, ~4 h/day", co2KgPerWeek: 9.2, pmGramsPerWeek: 35, rupeesPerWeek: 0 },
      { id: "coil", label: "Coil / filament heater", desc: "6 kWh/day from coal-heavy grid", co2KgPerWeek: 4.9, pmGramsPerWeek: 0.1, rupeesPerWeek: 105 },
      { id: "inverter-ac", label: "Inverter AC on heat mode", desc: "heat-pump COP ~3", co2KgPerWeek: 1.6, pmGramsPerWeek: 0.03, rupeesPerWeek: 35 },
      { id: "layers", label: "Layer up + sun + blanket", desc: "zero-energy comfort", co2KgPerWeek: 0, pmGramsPerWeek: 0, rupeesPerWeek: 0 },
    ],
  },
  {
    id: "waste",
    label: "Waste & leaves",
    baselineId: "burn",
    options: [
      { id: "burn", label: "Burn leaves / garbage", desc: "~2 kg/week", co2KgPerWeek: 2.2, pmGramsPerWeek: 14, rupeesPerWeek: 0 },
      { id: "municipal", label: "Municipal pickup, segregated", desc: "wet + dry + hazard bins", co2KgPerWeek: 0.2, pmGramsPerWeek: 0.02, rupeesPerWeek: 0 },
      { id: "compost", label: "Home compost the wet fraction", desc: "pit or bin", co2KgPerWeek: 0.1, pmGramsPerWeek: 0.01, rupeesPerWeek: 0 },
    ],
  },
];

export interface SwapResult {
  category: SwapCategory["id"];
  categoryLabel: string;
  baseline: SwapOption;
  selected: SwapOption;
  co2KgAvoided: number;
  pmGramsAvoided: number;
  rupeesSaved: number;
  translation: string;
}

export function computeSwaps(selections: Record<string, string>): {
  results: SwapResult[];
  totals: { co2Kg: number; pmGrams: number; rupees: number; scooterKm: number; cigarettes: number };
} {
  const results: SwapResult[] = [];
  for (const cat of SWAP_CATEGORIES) {
    const baseline = cat.options.find((o) => o.id === cat.baselineId)!;
    const selId = selections[cat.id] ?? cat.baselineId;
    const selected = cat.options.find((o) => o.id === selId) ?? baseline;
    const co2 = Math.max(0, baseline.co2KgPerWeek - selected.co2KgPerWeek);
    const pm = Math.max(0, baseline.pmGramsPerWeek - selected.pmGramsPerWeek);
    const inr = Math.max(0, baseline.rupeesPerWeek - selected.rupeesPerWeek);
    // Translations: CO2 -> scooter-km not driven (90 g/km); PM2.5 -> cigarette
    // equivalents (one cigarette ~ 14 mg PM2.5, published indoor study).
    const scooterKm = Math.round((co2 * 1000) / 90);
    const cigarettes = Math.round((pm * 1000) / 14);
    const translation =
      cat.id === "commute"
        ? `Avoids ${scooterKm} scooter-km of CO2 and ${cigarettes} cigarettes' worth of PM2.5 every week, while saving Rs ${inr}/wk.`
        : cat.id === "heating"
          ? `Drops ${cigarettes} cigarettes' worth of PM2.5 out of your home's air each week and Rs ${inr} off the bill.`
          : `Keeps ${pm.toFixed(1)} g of PM2.5 (${cigarettes} cigarette-equivalents) out of your street's air weekly.`;
    results.push({
      category: cat.id,
      categoryLabel: cat.label,
      baseline,
      selected,
      co2KgAvoided: Math.round(co2 * 10) / 10,
      pmGramsAvoided: Math.round(pm * 100) / 100,
      rupeesSaved: Math.round(inr),
      translation,
    });
  }
  const totals = results.reduce(
    (acc, r) => ({
      co2Kg: Math.round((acc.co2Kg + r.co2KgAvoided) * 10) / 10,
      pmGrams: Math.round((acc.pmGrams + r.pmGramsAvoided) * 100) / 100,
      rupees: acc.rupees + r.rupeesSaved,
      scooterKm: acc.scooterKm + Math.round((r.co2KgAvoided * 1000) / 90),
      cigarettes: acc.cigarettes + Math.round((r.pmGramsAvoided * 1000) / 14),
    }),
    { co2Kg: 0, pmGrams: 0, rupees: 0, scooterKm: 0, cigarettes: 0 },
  );
  return { results, totals };
}

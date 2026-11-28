// Deterministic CPCB AQI + GRAP logic. Code decides — no model invents these.

export type BandKey =
  | "good"
  | "satisfactory"
  | "moderate"
  | "poor"
  | "very-poor"
  | "severe";

export interface Band {
  key: BandKey;
  label: string;
  color: string; // hex, used for charts / gauge stroke
  chip: string; // tailwind chip classes
  range: string;
  advice: string;
}

export const BANDS: Record<BandKey, Band> = {
  good: {
    key: "good",
    label: "Good",
    color: "#22c55e",
    chip: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    range: "0-50",
    advice: "Perfect day to be outside.",
  },
  satisfactory: {
    key: "satisfactory",
    label: "Satisfactory",
    color: "#a3e635",
    chip: "bg-lime-500/15 text-lime-300 border-lime-500/30",
    range: "51-100",
    advice: "Minor discomfort possible for sensitive people.",
  },
  moderate: {
    key: "moderate",
    label: "Moderate",
    color: "#facc15",
    chip: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
    range: "101-200",
    advice: "Sensitive groups: limit long outdoor exertion.",
  },
  poor: {
    key: "poor",
    label: "Poor",
    color: "#fb923c",
    chip: "bg-orange-500/15 text-orange-300 border-orange-500/30",
    range: "201-300",
    advice: "Move workouts indoors; N95 on busy roads.",
  },
  "very-poor": {
    key: "very-poor",
    label: "Very Poor",
    color: "#f87171",
    chip: "bg-red-500/15 text-red-300 border-red-500/30",
    range: "301-400",
    advice: "Keep kids' play indoors; run purifiers/box-fan filters.",
  },
  severe: {
    key: "severe",
    label: "Severe",
    color: "#ef4444",
    chip: "bg-rose-600/20 text-rose-300 border-rose-600/40",
    range: "401-500",
    advice: "Avoid all outdoor exertion; seal gaps, filter the air you have.",
  },
};

export function bandFromAqi(aqi: number): Band {
  if (aqi <= 50) return BANDS.good;
  if (aqi <= 100) return BANDS.satisfactory;
  if (aqi <= 200) return BANDS.moderate;
  if (aqi <= 300) return BANDS.poor;
  if (aqi <= 400) return BANDS["very-poor"];
  return BANDS.severe;
}

export function bandFromPm25(pm25: number): Band {
  return bandFromAqi(aqiFromPm25(pm25));
}

// CPCB PM2.5 24h breakpoints (ug/m3 -> sub-index), linear interpolation.
const PM25_BP: Array<[number, number, number, number]> = [
  [0, 30, 0, 50],
  [30.1, 60, 51, 100],
  [60.1, 90, 101, 200],
  [90.1, 120, 201, 300],
  [120.1, 250, 301, 400],
  [250.1, 500, 401, 500],
];

export function aqiFromPm25(pm25: number): number {
  const v = Math.max(0, pm25);
  for (const [lo, hi, alo, ahi] of PM25_BP) {
    if (v <= hi || hi === 500) {
      const clamped = Math.min(Math.max(v, lo), hi);
      return Math.round(alo + ((clamped - lo) / (hi - lo)) * (ahi - alo));
    }
  }
  return 500;
}

export interface GrapStage {
  stage: number; // 0 = none
  code: string;
  label: string;
  aqiRange: string;
  color: string;
  summary: string;
  measures: string[];
}

// GRAP (Graded Response Action Plan) as applied across NCR every winter.
export const GRAP_STAGES: GrapStage[] = [
  {
    stage: 0,
    code: "NO GRAP",
    label: "Below GRAP threshold",
    aqiRange: "AQI <= 200",
    color: "#22c55e",
    summary: "Air is manageable. Keep the habits that got you here.",
    measures: [
      "Normal outdoor routine is fine for most people",
      "Keep evening cross-ventilation to flush indoor air",
    ],
  },
  {
    stage: 1,
    code: "GRAP I",
    label: "Poor air",
    aqiRange: "AQI 201-300",
    color: "#fb923c",
    summary: "Stage I kicks in: the city starts dust and emission control.",
    measures: [
      "Mechanised road sweeping and water sprinkling on dusty stretches",
      "Strict PUC checks; visibly polluting vehicles challaned",
      "Construction sites must cover dust-prone material",
      "You: shift jogs to the afternoon dip, carry an N95 on two-wheelers",
    ],
  },
  {
    stage: 2,
    code: "GRAP II",
    label: "Very poor air",
    aqiRange: "AQI 301-400",
    color: "#f87171",
    summary: "Stage II: diesel generators restricted, cleaning intensified.",
    measures: [
      "DG set use restricted (unless essential services)",
      "Daily mechanised sweeping + night sprinkling",
      "Parking fee hikes near busy hubs to cut car traffic",
      "You: indoor filter runs 2x daily, kids' sports move indoors",
    ],
  },
  {
    stage: 3,
    code: "GRAP III",
    label: "Severe air",
    aqiRange: "AQI 401-450",
    color: "#ef4444",
    summary: "Stage III: schools go hybrid, construction largely stops.",
    measures: [
      "Classes up to Grade 5 shift to hybrid/online",
      "Non-essential construction and demolition banned",
      "BS-3 petrol / BS-4 diesel LMVs restricted in NCR",
      "You: no outdoor exertion at all; filter one 'clean room' at home",
    ],
  },
  {
    stage: 4,
    code: "GRAP IV",
    label: "Severe+ emergency",
    aqiRange: "AQI > 450",
    color: "#dc2626",
    summary: "Stage IV: emergency measures, 50% office capacity.",
    measures: [
      "Truck entry and public construction halted",
      "Offices at 50% capacity; schools up to Grade 5 closed",
      "You: keep windows sealed except the cleanest-hour flush",
      "Elderly/asthma: stay in the filtered room as much as possible",
    ],
  },
];

export function grapForAqi(aqi: number): GrapStage {
  if (aqi > 450) return GRAP_STAGES[4];
  if (aqi > 400) return GRAP_STAGES[3];
  if (aqi > 300) return GRAP_STAGES[2];
  if (aqi > 200) return GRAP_STAGES[1];
  return GRAP_STAGES[0];
}

export function grapForBand(band: BandKey): GrapStage {
  if (band === "severe") return GRAP_STAGES[3];
  if (band === "very-poor") return GRAP_STAGES[2];
  if (band === "poor") return GRAP_STAGES[1];
  return GRAP_STAGES[0];
}

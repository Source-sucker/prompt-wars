"use client";

// Module 1 — My Air Now: live AQI gauge, GRAP stage, provenance, hourly curve.

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Wind, MapPin, Gauge, Ban, WindArrowDown, Truck, School, Factory, RefreshCw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceDot,
} from "recharts";
import { SpringNumber } from "@/components/fx/numbers";
import { StarBorder } from "@/components/fx/cards";
import { useAirMitra } from "@/lib/store";
import { CITIES } from "@/lib/air/cities";
import type { AirData } from "@/lib/air/engine";
import { ModuleHeader, ProvenanceChip, AiExplain } from "./shared";

const GRAP_ICONS = [Wind, WindArrowDown, Truck, School, Factory];

function GaugeArc({ aqi, color }: { aqi: number; color: string }) {
  const progress = Math.min(aqi / 500, 1);
  // ticks at CPCB boundaries 50/100/200/300/400 on a 500 scale
  const ticks = [50, 100, 200, 300, 400];
  return (
    <div className="relative mx-auto w-full max-w-[300px]">
      <svg viewBox="0 0 260 150" className="w-full" role="img" aria-label={`AQI gauge showing ${aqi}`}>
        <path d="M 30 140 A 100 100 0 0 1 230 140" fill="none" stroke="#27272a" strokeWidth={16} strokeLinecap="round" />
        <motion.path
          d="M 30 140 A 100 100 0 0 1 230 140"
          fill="none"
          stroke={color}
          strokeWidth={16}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1 1"
          initial={{ strokeDashoffset: 1 }}
          animate={{ strokeDashoffset: 1 - progress }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        />
        {ticks.map((t) => {
          const ang = Math.PI * (t / 500);
          const x1 = 130 - 100 * Math.cos(ang);
          const y1 = 140 - 100 * Math.sin(ang);
          const x2 = 130 - 86 * Math.cos(ang);
          const y2 = 140 - 86 * Math.sin(ang);
          return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#52525b" strokeWidth={2} />;
        })}
        <text x={18} y={146} fill="#71717a" fontSize={11}>0</text>
        <text x={234} y={146} fill="#71717a" fontSize={11}>500</text>
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center pb-1">
        <span className="text-[11px] uppercase tracking-[0.2em] text-stone-500">Air Quality Index</span>
        <SpringNumber value={aqi} className="text-5xl font-bold tabular-nums text-stone-50" />
      </div>
    </div>
  );
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ value?: number; payload?: { hourLabel: string; bandLabel: string } }>;
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="rounded-lg border border-white/10 bg-stone-900/95 px-3 py-2 text-xs shadow-xl">
      <p className="font-semibold text-stone-100">{p.payload?.hourLabel} IST</p>
      <p className="text-stone-300">PM2.5 {p.value} µg/m³ · {p.payload?.bandLabel}</p>
    </div>
  );
}

export function MyAirModule() {
  const city = useAirMitra((s) => s.city);
  const setCity = useAirMitra((s) => s.setCity);
  const [data, setData] = useState<AirData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (cityId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/aqi?city=${cityId}`);
      const json = (await res.json()) as AirData;
      setData(json);
    } catch {
      setData(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(city), 0);
    return () => clearTimeout(t);
  }, [city, load]);

  const chartData = data?.hourly.map((h) => ({
    hourLabel: h.hourLabel,
    pm25: h.pm25,
    bandLabel: h.band.label,
  })) ?? [];
  const maxPm = Math.max(50, ...chartData.map((d) => d.pm25));
  const cleanestIdx = data
    ? data.hourly.reduce((acc, h, i) => (h.pm25 < data.hourly[acc].pm25 ? i : acc), 0)
    : 0;

  return (
    <div className="space-y-6">
      <ModuleHeader
        icon={Wind}
        eyebrow="Module 01 · Live awareness"
        title="My Air Now"
        desc="Live PM2.5 for your city, the active GRAP stage with the measures that actually apply to your family, and the provenance of every reading."
        right={
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <Select value={city} onValueChange={setCity}>
              <SelectTrigger className="w-[190px] border-white/15 bg-white/5 text-stone-100">
                <SelectValue placeholder="Select city" />
              </SelectTrigger>
              <SelectContent className="border-white/10 bg-stone-900 text-stone-100">
                {CITIES.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} · {c.region}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              onClick={() => load(city)}
              aria-label="Refresh air data"
              className="rounded-lg border border-white/15 bg-white/5 p-2 text-stone-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            </button>
          </div>
        }
      />

      {loading && !data ? (
        <div className="grid gap-4 lg:grid-cols-5">
          <Skeleton className="h-[320px] rounded-xl bg-white/5 lg:col-span-2" />
          <Skeleton className="h-[320px] rounded-xl bg-white/5 lg:col-span-3" />
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 lg:grid-cols-5">
            {/* Gauge card */}
            <Card className="border-white/10 bg-white/[0.04] lg:col-span-2">
              <CardContent className="flex h-full flex-col justify-between gap-4 p-6">
                <GaugeArc aqi={data.current.aqi} color={data.current.band.color} />
                <div className="flex flex-col items-center gap-2">
                  <Badge className={`${data.current.band.chip} border px-3 py-1 text-sm font-semibold`}>
                    {data.current.band.label} · {data.current.band.range}
                  </Badge>
                  <p className="text-center text-sm text-stone-400">{data.current.band.advice}</p>
                  <div className="mt-1 grid w-full grid-cols-2 gap-3 text-center">
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                      <p className="text-[11px] uppercase tracking-wider text-stone-500">PM2.5</p>
                      <SpringNumber value={data.current.pm25} className="text-lg font-semibold text-stone-100" />
                      <span className="text-xs text-stone-500"> µg/m³</span>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                      <p className="text-[11px] uppercase tracking-wider text-stone-500">PM10</p>
                      <SpringNumber value={data.current.pm10} className="text-lg font-semibold text-stone-100" />
                      <span className="text-xs text-stone-500"> µg/m³</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* GRAP card */}
            <StarBorder className="lg:col-span-3" color={`${data.grap.color}cc`} secondaryColor="rgba(251,191,36,0.4)">
              <div className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: data.grap.color }}
                    >
                      <Gauge className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-lg font-bold text-stone-100">{data.grap.code} · {data.grap.label}</p>
                      <p className="text-xs text-stone-400">{data.grap.aqiRange} · Graded Response Action Plan</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-stone-400">
                    stage {data.grap.stage}
                  </Badge>
                </div>
                <p className="mt-3 text-sm text-stone-300">{data.grap.summary}</p>
                <ul className="mt-4 space-y-2">
                  {data.grap.measures.map((m, i) => {
                    const Icon = GRAP_ICONS[Math.min(i, GRAP_ICONS.length - 1)];
                    return (
                      <motion.li
                        key={m}
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.15 + i * 0.09 }}
                        className="flex items-start gap-2.5 text-sm text-stone-300"
                      >
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        {m}
                      </motion.li>
                    );
                  })}
                </ul>
              </div>
            </StarBorder>
          </div>

          {/* Hourly curve */}
          <Card className="border-white/10 bg-white/[0.04]">
            <CardContent className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-stone-100">Next 24 hours of PM2.5</h3>
                  <p className="text-xs text-stone-400">
                    Cleanest hour ahead: <span className="font-semibold text-emerald-300">{data.cleanest.hourLabel}</span> at {data.cleanest.pm25} µg/m³ · dirtiest: <span className="font-semibold text-rose-300">{data.dirtiest.hourLabel}</span> at {data.dirtiest.pm25} µg/m³
                  </p>
                </div>
                <Badge variant="outline" className="gap-1 border-emerald-500/40 text-emerald-300">
                  <Ban className="h-3 w-3" aria-hidden="true" /> avoid outdoor exertion near peaks
                </Badge>
              </div>
              <div className="mt-4 h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="pmGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={data.current.band.color} stopOpacity={0.5} />
                        <stop offset="100%" stopColor={data.current.band.color} stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="hourLabel" tick={{ fill: "#a8a29e", fontSize: 11 }} tickLine={false} axisLine={{ stroke: "#3f3f46" }} interval={2} />
                    <YAxis domain={[0, Math.ceil(maxPm * 1.15)]} tick={{ fill: "#a8a29e", fontSize: 11 }} tickLine={false} axisLine={false} width={36} />
                    <Tooltip content={<ChartTooltip />} cursor={{ stroke: "#57534e", strokeDasharray: "4 4" }} />
                    <Area type="monotone" dataKey="pm25" stroke={data.current.band.color} strokeWidth={2.5} fill="url(#pmGrad)" isAnimationActive />
                    <ReferenceDot
                      x={chartData[cleanestIdx]?.hourLabel}
                      y={data.cleanest.pm25}
                      r={6}
                      fill="#10b981"
                      stroke="#022c22"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3">
                <ProvenanceChip source={data.source} provenance={data.provenance} fetchedAt={data.fetchedAt} />
              </div>
            </CardContent>
          </Card>

          <AiExplain
            topic="air"
            payload={{
              city: data.city.name,
              current: { ...data.current, bandLabel: data.current.band.label },
              grap: { code: data.grap.code, summary: data.grap.summary },
              cleanest: { hourLabel: data.cleanest.hourLabel, pm25: data.cleanest.pm25 },
              dirtiest: { hourLabel: data.dirtiest.hourLabel, pm25: data.dirtiest.pm25 },
            }}
          />
        </>
      ) : (
        <Card className="border-rose-500/30 bg-rose-500/5">
          <CardContent className="p-6 text-sm text-rose-200">
            Air data could not be loaded. Check your connection and hit refresh.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

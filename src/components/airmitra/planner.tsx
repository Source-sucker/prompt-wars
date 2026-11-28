"use client";

// Module 2 — Day Planner: toggle activities, engine shifts them into the
// cleanest realistic window; 24h heat strip visualises it.

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock,
  GraduationCap,
  Bus,
  Bike,
  ShoppingBasket,
  DoorOpen,
  ArrowRight,
  TriangleAlert,
  Play,
  CalendarDays,
  Check,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CountUp, SpringNumber } from "@/components/fx/numbers";
import { StarBorder, SpotlightCard } from "@/components/fx/cards";
import { useAirMitra } from "@/lib/store";
import type { PlanResult, PlanShift, HourPoint } from "@/lib/air/engine";
import { ModuleHeader, AiExplain } from "./shared";

const ICONS = { graduation: GraduationCap, bus: Bus, bike: Bike, shopping: ShoppingBasket, door: DoorOpen } as const;

interface PlanResponse {
  plan: PlanResult;
  source: string;
  provenance: string;
  fetchedAt: string;
}

export function PlannerModule() {
  const city = useAirMitra((s) => s.city);
  const activities = useAirMitra((s) => s.activities);
  const toggleActivity = useAirMitra((s) => s.toggleActivity);
  const addToLedger = useAirMitra((s) => s.addToLedger);
  const [hourly, setHourly] = useState<HourPoint[]>([]);
  const [result, setResult] = useState<PlanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [ran, setRan] = useState(false);

  const fetchPlan = useCallback(
    async (cityId: string, ids: string[]) => {
      setLoading(true);
      try {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ city: cityId, activities: ids }),
        });
        const json = (await res.json()) as PlanResponse;
        setResult(json.plan);
        setRan(true);
      } catch {
        setResult(null);
      }
      setLoading(false);
    },
    [],
  );

  // Load the hourly curve for the strip + auto-run the default plan once.
  useEffect(() => {
    const t = setTimeout(() => fetchPlan(city, activities), 0);
    return () => clearTimeout(t);
  }, [city]);

  const maxPm = useMemo(() => Math.max(1, ...hourly.map((h) => h.pm25)), [hourly]);

  // The strip needs the same hourly series the plan used; derive it from result fetch? We fetch /api/aqi for the strip.
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/aqi?city=${city}`);
        const json = (await res.json()) as { hourly: HourPoint[] };
        setHourly(json.hourly);
      } catch {
        setHourly([]);
      }
    })();
  }, [city]);

  const bandColor = (pm25: number) => {
    if (pm25 <= 60) return "#22c55e";
    if (pm25 <= 90) return "#a3e635";
    if (pm25 <= 120) return "#facc15";
    if (pm25 <= 250) return "#fb923c";
    if (pm25 <= 350) return "#f87171";
    return "#ef4444";
  };

  const shiftMarker = (hour: number, hourlyStart: number) => {
    // hourly[0].hour is the anchor hour of the strip
    return ((hour - hourlyStart) + 24) % 24;
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        icon={Clock}
        eyebrow="Module 02 · Low-emission routines"
        title="Day Planner"
        desc="Toggle the fixed anchors of your day — the engine shifts every flexible activity into the cleanest realistic hour and shows the exact PM2.5 you avoid by moving it."
        right={
          <Button
            onClick={() => fetchPlan(city, activities)}
            disabled={loading}
            className="bg-emerald-600 text-white hover:bg-emerald-500"
          >
            <Play className="mr-2 h-4 w-4" aria-hidden="true" />
            {loading ? "Computing…" : "Re-plan my day"}
          </Button>
        }
      />

      {/* Activity toggles */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {(
          [
            { id: "school", label: "School run", hour: 8, icon: "graduation" },
            { id: "commute", label: "Office commute", hour: 9, icon: "bus" },
            { id: "jog", label: "Morning jog", hour: 7, icon: "bike" },
            { id: "market", label: "Market / errands", hour: 18, icon: "shopping" },
            { id: "airing", label: "Air out the house", hour: 7, icon: "door" },
          ] as const
        ).map((a) => {
          const Icon = ICONS[a.icon];
          const active = activities.includes(a.id);
          return (
            <motion.button
              key={a.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => toggleActivity(a.id)}
              aria-pressed={active}
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                active
                  ? "border-emerald-500/50 bg-emerald-500/10"
                  : "border-white/10 bg-white/[0.03] hover:border-white/25"
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? "text-emerald-300" : "text-stone-500"}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-stone-200">{a.label}</p>
                <p className="text-xs text-stone-500">usual {String(a.hour).padStart(2, "0")}:00</p>
              </div>
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  active
                    ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-300"
                    : "border-white/15 bg-transparent"
                }`}
              >
                {active ? <Check className="h-3.5 w-3.5" /> : null}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* 24h heat strip */}
      <Card className="border-white/10 bg-white/[0.04]">
        <CardContent className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-stone-100">24-hour smog strip</h3>
            <div className="flex items-center gap-3 text-[11px] text-stone-400">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> peak</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> cleanest</span>
            </div>
          </div>
          {hourly.length > 0 ? (
            <div className="mt-4">
              <div className="flex h-14 gap-[3px] overflow-hidden rounded-lg">
                {hourly.map((h) => (
                  <motion.div
                    key={h.hour}
                    initial={{ scaleY: 0.6, opacity: 0.4 }}
                    animate={{ scaleY: 1, opacity: 1 }}
                    transition={{ duration: 0.5, delay: h.hour * 0.012 }}
                    title={`${h.hourLabel} IST · PM2.5 ${h.pm25} µg/m³ (${h.band.label})`}
                    className="group relative flex-1 origin-bottom rounded-sm"
                    style={{
                      backgroundColor: bandColor(h.pm25),
                      opacity: 0.35 + 0.65 * (h.pm25 / maxPm),
                    }}
                  >
                    <span className="absolute inset-x-0 -bottom-5 hidden text-center text-[9px] text-stone-400 sm:block">
                      {h.hour % 3 === 0 ? String(h.hour).padStart(2, "0") : ""}
                    </span>
                  </motion.div>
                ))}
              </div>
              {result?.shifts
                .filter((s) => s.feasible)
                .map((s) => (
                  <div key={s.id} className="mt-6 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="h-3 w-[2px] rounded bg-rose-400" aria-hidden="true" />
                      <span className="text-stone-400">{s.label}: planned {s.plannedLabel}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="h-3 w-[2px] rounded bg-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-300">move to {s.betterLabel}</span>
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <Skeleton className="mt-4 h-14 rounded-lg bg-white/5" />
          )}
        </CardContent>
      </Card>

      {/* Results */}
      {loading && !result ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40 rounded-xl bg-white/5" />
          <Skeleton className="h-40 rounded-xl bg-white/5" />
        </div>
      ) : result ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <SpotlightCard className="p-4">
              <p className="text-xs uppercase tracking-wider text-stone-500">Cleanest window</p>
              <p className="mt-1 text-2xl font-bold text-emerald-300">{result.cleanestHourLabel}</p>
              <p className="text-xs text-stone-400">PM2.5 {result.cleanestPm25} µg/m³</p>
            </SpotlightCard>
            <SpotlightCard className="p-4" glowColor="rgba(239,68,68,0.12)">
              <p className="text-xs uppercase tracking-wider text-stone-500">Dirtiest window</p>
              <p className="mt-1 text-2xl font-bold text-rose-300">{result.dirtiestHourLabel}</p>
              <p className="text-xs text-stone-400">PM2.5 {result.dirtiestPm25} µg/m³</p>
            </SpotlightCard>
            <SpotlightCard className="p-4" glowColor="rgba(251,191,36,0.12)">
              <p className="text-xs uppercase tracking-wider text-stone-500">Exposure moved out of peaks</p>
              <p className="mt-1 text-2xl font-bold text-amber-300">
                <CountUp to={result.totalExposureMoved} /> <span className="text-sm font-normal text-stone-400">µg/m³-hours</span>
              </p>
              <p className="text-xs text-stone-400">across all shifted activities</p>
            </SpotlightCard>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <AnimatePresence>
              {result.shifts.map((s: PlanShift) => (
                <motion.div
                  key={s.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.4 }}
                >
                  <SpotlightCard className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-stone-100">{s.label}</p>
                      {s.feasible ? (
                        <Badge className="border bg-emerald-500/15 text-emerald-300 border-emerald-500/30">shift ready</Badge>
                      ) : (
                        <Badge variant="outline" className="border-white/15 text-stone-400">
                          {s.flexible ? "already optimal" : "fixed by school"}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-center">
                        <p className="text-[10px] uppercase tracking-wider text-rose-300/80">planned</p>
                        <p className="text-lg font-bold text-stone-100">{s.plannedLabel}</p>
                        <p className="text-xs text-stone-400">{s.plannedPm25} µg/m³</p>
                      </div>
                      <motion.div
                        animate={{ x: [0, 6, 0] }}
                        transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
                      >
                        <ArrowRight className={`h-5 w-5 ${s.feasible ? "text-emerald-400" : "text-stone-600"}`} aria-hidden="true" />
                      </motion.div>
                      <div className={`rounded-lg border px-3 py-2 text-center ${s.feasible ? "border-emerald-500/30 bg-emerald-500/10" : "border-white/10 bg-white/[0.03]"}`}>
                        <p className="text-[10px] uppercase tracking-wider text-emerald-300/80">cleaner</p>
                        <p className="text-lg font-bold text-stone-100">{s.betterLabel}</p>
                        <p className="text-xs text-stone-400">{s.betterPm25} µg/m³</p>
                      </div>
                      {s.feasible ? (
                        <div className="ml-auto text-right">
                          <p className="text-xl font-bold text-emerald-300">
                            −{s.deltaPm25} <span className="text-xs font-normal text-stone-400">µg/m³</span>
                          </p>
                          <p className="text-xs text-emerald-400/80">−{s.deltaPct}% exposure</p>
                        </div>
                      ) : null}
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-stone-400">{s.note}</p>
                    {s.feasible ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-3 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                        onClick={() =>
                          addToLedger({
                            key: `planner:${s.id}:${s.betterLabel}`,
                            module: "planner",
                            title: `${s.label} moved to ${s.betterLabel}`,
                            impact: `−${s.deltaPm25} µg/m³ PM2.5 (−${s.deltaPct}%)`,
                            metrics: { exposureMoved: s.deltaPm25 },
                          })
                        }
                      >
                        <CalendarDays className="mr-2 h-4 w-4" aria-hidden="true" />
                        Add to my week
                      </Button>
                    ) : null}
                  </SpotlightCard>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <AiExplain topic="planner" payload={{ plan: result }} />
        </>
      ) : (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="flex items-center gap-3 p-6 text-sm text-amber-200">
            <TriangleAlert className="h-5 w-5" aria-hidden="true" />
            No plan yet — select at least one activity and re-plan.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

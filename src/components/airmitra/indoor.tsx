"use client";

// Module 3 — Indoor Air Hacks: home type + room size + budget in, ranked
// evidence-backed hacks out. Myth-buster included for honesty.

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HomeIcon, Sofa, Building2, Warehouse, Lightbulb, TriangleAlert, Plus, Check, Timer, Wallet, Flame } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { SpotlightCard } from "@/components/fx/cards";
import { CountUp } from "@/components/fx/numbers";
import { useAirMitra } from "@/lib/store";
import type { RankedHack } from "@/lib/air/engine";
import { ModuleHeader, AiExplain } from "./shared";

const HOME_TYPES = [
  { id: "apartment", label: "Apartment", icon: Building2 },
  { id: "floor", label: "Builder floor", icon: Sofa },
  { id: "independent", label: "Independent house", icon: Warehouse },
] as const;

interface IndoorResponse {
  roomFactor: number;
  hacks: RankedHack[];
}

function EffortDots({ effort }: { effort: number }) {
  return (
    <span className="flex items-center gap-1" aria-label={`effort ${effort} of 3`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={`h-1.5 w-1.5 rounded-full ${i <= effort ? "bg-emerald-400" : "bg-stone-700"}`} />
      ))}
    </span>
  );
}

export function IndoorModule() {
  const homeType = useAirMitra((s) => s.homeType);
  const setHomeType = useAirMitra((s) => s.setHomeType);
  const roomSqft = useAirMitra((s) => s.roomSqft);
  const setRoomSqft = useAirMitra((s) => s.setRoomSqft);
  const budgetInr = useAirMitra((s) => s.budgetInr);
  const setBudgetInr = useAirMitra((s) => s.setBudgetInr);
  const addToLedger = useAirMitra((s) => s.addToLedger);
  const ledger = useAirMitra((s) => s.ledger);
  const ledgerKeys = useMemo(() => ledger.map((e) => e.key), [ledger]);

  const [data, setData] = useState<IndoorResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (ht: string, sqft: number, budget: number) => {
    setLoading(true);
    try {
      const res = await fetch("/api/indoor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ homeType: ht, roomSqft: sqft, budgetInr: budget }),
      });
      setData((await res.json()) as IndoorResponse);
    } catch {
      setData(null);
    }
    setLoading(false);
  }, []);

  // Auto load + reload when controls settle (sliders move fast -> debounce).
  useEffect(() => {
    const t = setTimeout(() => load(homeType, roomSqft, budgetInr), 250);
    return () => clearTimeout(t);
  }, [homeType, roomSqft, budgetInr, load]);

  const hacks = data?.hacks ?? [];
  const realHacks = hacks.filter((h) => !h.myth);
  const myth = hacks.find((h) => h.myth);

  return (
    <div className="space-y-6">
      <ModuleHeader
        icon={HomeIcon}
        eyebrow="Module 03 · Indoor air quality"
        title="Indoor Air Hacks"
        desc="Tell it your home type, room size and budget — the engine ranks every hack by rupee-per-clean-air, each with an estimated PM2.5 cut and the study behind the number."
      />

      {/* Controls */}
      <Card className="border-white/10 bg-white/[0.04]">
        <CardContent className="grid gap-6 p-6 lg:grid-cols-3">
          <div>
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-stone-400">Home type</p>
            <div className="flex flex-wrap gap-2">
              {HOME_TYPES.map((h) => {
                const Icon = h.icon;
                const active = homeType === h.id;
                return (
                  <motion.button
                    key={h.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setHomeType(h.id)}
                    aria-pressed={active}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                      active
                        ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-200"
                        : "border-white/10 bg-white/[0.03] text-stone-300 hover:border-white/25"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {h.label}
                  </motion.button>
                );
              })}
            </div>
          </div>
          <div>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-400">Room size</p>
              <Badge variant="outline" className="border-white/15 text-stone-300">{roomSqft} sq ft</Badge>
            </div>
            <Slider
              value={[roomSqft]}
              onValueChange={(v) => setRoomSqft(v[0])}
              min={40}
              max={400}
              step={10}
              aria-label="Room size in square feet"
            />
          </div>
          <div>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-400">One-time budget</p>
              <Badge variant="outline" className="border-emerald-500/40 text-emerald-300">₹{budgetInr.toLocaleString("en-IN")}</Badge>
            </div>
            <Slider
              value={[budgetInr]}
              onValueChange={(v) => setBudgetInr(v[0])}
              min={0}
              max={30000}
              step={250}
              aria-label="Budget in rupees"
            />
          </div>
        </CardContent>
      </Card>

      {loading && !data ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44 rounded-xl bg-white/5" />
          <Skeleton className="h-44 rounded-xl bg-white/5" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {realHacks.map((h, idx) => (
                <motion.div
                  key={h.id}
                  layout
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.35, delay: idx * 0.04 }}
                >
                  <SpotlightCard className="h-full">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold ${
                              h.rank === 1
                                ? "bg-amber-400/15 text-amber-300"
                                : "bg-white/5 text-stone-300"
                            }`}
                          >
                            #{h.rank}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-stone-100">{h.title}</p>
                            {h.rank === 1 ? (
                              <Badge className="mt-1 bg-amber-400/15 text-amber-300 border border-amber-400/30">best rupee-per-clean-air</Badge>
                            ) : null}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-bold text-emerald-300">
                            <CountUp to={h.effectiveReduction} suffix="%" duration={0.8} />
                          </p>
                          <p className="text-[10px] uppercase tracking-wider text-stone-500">PM2.5 cut</p>
                        </div>
                      </div>

                      {/* animated reduction bar */}
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <motion.div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                          initial={{ width: 0 }}
                          animate={{ width: `${h.effectiveReduction}%` }}
                          transition={{ duration: 0.9, delay: 0.15 + idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-stone-300">{h.why}</p>
                      <p className="mt-2 text-xs italic leading-relaxed text-stone-500">{h.evidence}</p>

                      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-stone-400">
                        <Badge variant="outline" className="gap-1 border-white/15"><Wallet className="h-3 w-3" aria-hidden="true" /> ₹{h.costInr.toLocaleString("en-IN")}</Badge>
                        <Badge variant="outline" className="gap-1 border-white/15"><Flame className="h-3 w-3" aria-hidden="true" /> ₹{h.runningInrPerDay}/day</Badge>
                        <Badge variant="outline" className="gap-1 border-white/15"><Timer className="h-3 w-3" aria-hidden="true" /> {h.minutes} min setup</Badge>
                        <span className="ml-1 flex items-center gap-1.5">effort <EffortDots effort={h.effort} /></span>
                        {!h.affordable ? (
                          <Badge variant="outline" className="border-amber-500/40 text-amber-300">over budget</Badge>
                        ) : null}
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        disabled={ledgerKeys.includes(`indoor:${h.id}`)}
                        className={`mt-4 ${
                          ledgerKeys.includes(`indoor:${h.id}`)
                            ? "border-white/10 text-stone-500"
                            : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                        }`}
                        onClick={() =>
                          addToLedger({
                            key: `indoor:${h.id}`,
                            module: "indoor",
                            title: h.title,
                            impact: `−${h.effectiveReduction}% indoor PM2.5 · ₹${h.costInr.toLocaleString("en-IN")}`,
                            metrics: { indoorReductionPct: h.effectiveReduction, rupees: -h.costInr },
                          })
                        }
                      >
                        {ledgerKeys.includes(`indoor:${h.id}`) ? (
                          <>
                            <Check className="mr-2 h-4 w-4" aria-hidden="true" /> In my week
                          </>
                        ) : (
                          <>
                            <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Add to my week
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </SpotlightCard>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Myth buster */}
          {myth ? (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-amber-500/30 bg-amber-500/[0.06]">
                <CardContent className="flex items-start gap-4 p-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
                    <TriangleAlert className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-amber-200">{myth.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-stone-300">{myth.why}</p>
                    <p className="mt-1 text-xs italic text-stone-500">{myth.evidence}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ) : null}

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-stone-400">
            <Lightbulb className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            Estimates scale with your room: a {roomSqft} sq ft room gets a device-factor of ×{data?.roomFactor ?? 1} applied to lab ranges. Bigger room, bigger purifier needed.
          </div>

          <AiExplain
            topic="indoor"
            payload={{ roomFactor: data?.roomFactor, hacks: realHacks.slice(0, 3).map((h) => ({ title: h.title, effectiveReduction: h.effectiveReduction, costInr: h.costInr, evidence: h.evidence })) }}
          />
        </>
      )}
    </div>
  );
}

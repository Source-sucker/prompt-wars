"use client";

// Module 4 — Sustainable Swaps: pick better commute/heating/waste options,
// watch CO2, PM2.5 and rupees move with springs; every delta is translated
// into scooter-km and cigarette-equivalents.

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Recycle, Bus, Flame, Trash2, Leaf, Plus, Check, TrendingDown, Bike, TrainFront, Car, Layers, Cigarette } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SpotlightCard, StarBorder } from "@/components/fx/cards";
import { SpringNumber } from "@/components/fx/numbers";
import { useAirMitra } from "@/lib/store";
import { SWAP_CATEGORIES } from "@/lib/air/engine";
import type { SwapResult, SwapOption } from "@/lib/air/engine";
import { ModuleHeader, AiExplain } from "./shared";

const CATEGORY_ICONS = { commute: Bus, heating: Flame, waste: Trash2 } as const;

const OPTION_ICONS: Record<string, typeof Bike> = {
  scooter: Bike,
  car: Car,
  "ev-scooter": Car,
  metro: TrainFront,
  cycle: Bike,
  koora: Flame,
  coil: Flame,
  "inverter-ac": Layers,
  layers: Layers,
  burn: Flame,
  municipal: Trash2,
  compost: Leaf,
};

interface SwapsResponse {
  results: SwapResult[];
  totals: { co2Kg: number; pmGrams: number; rupees: number; scooterKm: number; cigarettes: number };
}

export function SwapsModule() {
  const swaps = useAirMitra((s) => s.swaps);
  const setSwap = useAirMitra((s) => s.setSwap);
  const addToLedger = useAirMitra((s) => s.addToLedger);
  const ledger = useAirMitra((s) => s.ledger);
  const ledgerKeys = useMemo(() => ledger.map((e) => e.key), [ledger]);
  const [data, setData] = useState<SwapsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (sel: Record<string, string>) => {
    setLoading(true);
    try {
      const res = await fetch("/api/swaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sel),
      });
      setData((await res.json()) as SwapsResponse);
    } catch {
      setData(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(swaps), 0);
    return () => clearTimeout(t);
  }, [swaps, load]);

  const bars = (r: SwapResult) => {
    const max = Math.max(r.baseline.co2KgPerWeek, r.selected.co2KgPerWeek, 0.001);
    return {
      base: (r.baseline.co2KgPerWeek / max) * 100,
      sel: (r.selected.co2KgPerWeek / max) * 100,
    };
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        icon={Recycle}
        eyebrow="Module 04 · Sustainable alternatives"
        title="Sustainable Swaps"
        desc="Choose what your household actually does this week — the engine converts each swap into kilograms of CO2, grams of PM2.5 and rupees, with plain-language translations."
      />

      {/* Selectors */}
      <div className="grid gap-4 lg:grid-cols-3">
        {SWAP_CATEGORIES.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.id];
          return (
            <Card key={cat.id} className="border-white/10 bg-white/[0.04]">
              <CardContent className="p-5">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <p className="text-sm font-semibold text-stone-100">{cat.label}</p>
                </div>
                <SwapSelector
                  category={cat.id}
                  options={cat.options}
                  selected={swaps[cat.id] ?? cat.baselineId}
                  onSelect={(id) => setSwap(cat.id, id)}
                />
              </CardContent>
            </Card>
          );
        })}
        {loading && !data
          ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-xl bg-white/5" />)
          : null}
      </div>

      {/* Impact + totals */}
      {data ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {data.results.map((r) => {
              const b = bars(r);
              return (
                <SpotlightCard key={r.category} className="p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-stone-100">{r.categoryLabel}</p>
                    {r.co2KgAvoided === 0 && r.pmGramsAvoided === 0 && r.rupeesSaved === 0 ? (
                      <Badge variant="outline" className="border-white/15 text-stone-400">no change vs baseline</Badge>
                    ) : (
                      <Badge className="border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">swap locked in</Badge>
                    )}
                  </div>

                  {/* CO2 comparison bars */}
                  <div className="mt-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs text-stone-400">
                      <span className="w-16 shrink-0">{r.baseline.label}</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                        <motion.div className="h-full rounded-full bg-rose-500/70" initial={{ width: 0 }} animate={{ width: `${b.base}%` }} transition={{ duration: 0.8 }} />
                      </div>
                      <span className="w-14 text-right tabular-nums">{r.baseline.co2KgPerWeek} kg</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-stone-300">
                      <span className="w-16 shrink-0 truncate">{r.selected.label}</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                        <motion.div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" initial={{ width: 0 }} animate={{ width: `${b.sel}%` }} transition={{ duration: 0.8, delay: 0.15 }} />
                      </div>
                      <span className="w-14 text-right tabular-nums">{r.selected.co2KgPerWeek} kg</span>
                    </div>
                  </div>

                  {/* animated deltas */}
                  <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                      <p className="flex items-center justify-center gap-1 text-lg font-bold text-emerald-300">
                        <TrendingDown className="h-4 w-4" aria-hidden="true" />
                        <SpringNumber value={r.co2KgAvoided} decimals={1} />
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-stone-500">kg CO₂/wk</p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                      <p className="flex items-center justify-center gap-1 text-lg font-bold text-teal-300">
                        <SpringNumber value={r.pmGramsAvoided} decimals={2} />
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-stone-500">g PM2.5/wk</p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                      <p className="flex items-center justify-center gap-1 text-lg font-bold text-amber-300">
                        ₹<SpringNumber value={r.rupeesSaved} />
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-stone-500">saved/wk</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-stone-400">{r.translation}</p>
                </SpotlightCard>
              );
            })}
          </div>

          {/* Weekly totals */}
          <StarBorder color="rgba(16,185,129,0.9)" secondaryColor="rgba(251,191,36,0.6)">
            <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="text-center">
                <p className="text-3xl font-bold text-emerald-300"><SpringNumber value={data.totals.co2Kg} decimals={1} /> <span className="text-sm font-normal text-stone-400">kg</span></p>
                <p className="mt-1 text-xs uppercase tracking-wider text-stone-500">CO₂ avoided / week</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-teal-300"><SpringNumber value={data.totals.pmGrams} decimals={2} /> <span className="text-sm font-normal text-stone-400">g</span></p>
                <p className="mt-1 text-xs uppercase tracking-wider text-stone-500">PM2.5 avoided / week</p>
              </div>
              <div className="text-center">
                <p className="flex items-center justify-center gap-1 text-sm text-stone-300">
                  <Bike className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <SpringNumber value={data.totals.scooterKm} /> scooter-km not driven
                </p>
                <p className="mt-1 text-xs text-stone-500">CO₂ translation</p>
              </div>
              <div className="text-center">
                <p className="flex items-center justify-center gap-1 text-sm text-stone-300">
                  <Cigarette className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <SpringNumber value={data.totals.cigarettes} /> cigarettes' worth of PM
                </p>
                <p className="mt-1 text-xs text-stone-500">PM2.5 translation</p>
              </div>
            </div>
          </StarBorder>

          <div className="flex flex-wrap gap-3">
            <Button
              className="bg-emerald-600 text-white hover:bg-emerald-500"
              onClick={() => {
                data.results.forEach((r) => {
                  if (r.co2KgAvoided > 0 || r.pmGramsAvoided > 0) {
                    addToLedger({
                      key: `swaps:${r.category}`,
                      module: "swaps",
                      title: `${r.baseline.label} → ${r.selected.label}`,
                      impact: `−${r.co2KgAvoided} kg CO₂ · −${r.pmGramsAvoided} g PM2.5 · ₹${r.rupeesSaved}/wk`,
                      metrics: { co2Kg: r.co2KgAvoided, pmGrams: r.pmGramsAvoided, rupees: r.rupeesSaved },
                    });
                  }
                });
              }}
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Add all swaps to my week
            </Button>
            <p className="flex items-center text-xs text-stone-500">
              {data.results.filter((r) => ledgerKeys.includes(`swaps:${r.category}`)).length}/{data.results.length} already in ledger
            </p>
          </div>

          <AiExplain topic="swaps" payload={data} />
        </>
      ) : null}
    </div>
  );
}

function SwapSelector({
  category,
  options,
  selected,
  onSelect,
}: {
  category: string;
  options: SwapOption[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="mt-3 space-y-2">
      {options.map((o) => {
        const Icon = OPTION_ICONS[o.id] ?? Leaf;
        const active = selected === o.id;
        return (
          <motion.button
            key={`${category}-${o.id}`}
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => onSelect(o.id)}
            aria-pressed={active}
            className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
              active
                ? "border-emerald-500/50 bg-emerald-500/10"
                : "border-white/10 bg-white/[0.02] hover:border-white/25"
            }`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${active ? "text-emerald-300" : "text-stone-500"}`} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className={`block truncate text-sm ${active ? "font-medium text-stone-100" : "text-stone-300"}`}>{o.label}</span>
              <span className="block truncate text-xs text-stone-500">{o.desc}</span>
            </span>
            {active ? <Check className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" /> : null}
          </motion.button>
        );
      })}
    </div>
  );
}

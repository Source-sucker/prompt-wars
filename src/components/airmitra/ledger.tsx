"use client";

// Module 5 — Impact Ledger & Family Card: the verified actions from modules
// 2-4 accumulate here and roll up into a shareable weekly family card.

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Copy, Check, Trash2, Flame, ShieldCheck, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CountUp, SpringNumber } from "@/components/fx/numbers";
import { TiltedCard, SpotlightCard } from "@/components/fx/cards";
import { useAirMitra } from "@/lib/store";
import { ModuleHeader, AiExplain } from "./shared";
import { useToast } from "@/hooks/use-toast";

const MODULE_BADGE: Record<string, { label: string; cls: string }> = {
  planner: { label: "Planner", cls: "border-sky-500/40 text-sky-300" },
  indoor: { label: "Indoor", cls: "border-emerald-500/40 text-emerald-300" },
  swaps: { label: "Swaps", cls: "border-amber-500/40 text-amber-300" },
};

export function LedgerModule() {
  const ledger = useAirMitra((s) => s.ledger);
  const familyName = useAirMitra((s) => s.familyName);
  const setFamilyName = useAirMitra((s) => s.setFamilyName);
  const removeFromLedger = useAirMitra((s) => s.removeFromLedger);
  const clearLedger = useAirMitra((s) => s.clearLedger);
  const city = useAirMitra((s) => s.city);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const totals = useMemo(() => {
    return ledger.reduce(
      (acc, e) => {
        const m = e.metrics ?? {};
        return {
          exposureMoved: acc.exposureMoved + (m.exposureMoved ?? 0),
          indoorReductionPct: Math.max(acc.indoorReductionPct, m.indoorReductionPct ?? 0),
          co2Kg: Math.round((acc.co2Kg + (m.co2Kg ?? 0)) * 10) / 10,
          pmGrams: Math.round((acc.pmGrams + (m.pmGrams ?? 0)) * 100) / 100,
          rupees: acc.rupees + (m.rupees ?? 0),
        };
      },
      { exposureMoved: 0, indoorReductionPct: 0, co2Kg: 0, pmGrams: 0, rupees: 0 },
    );
  }, [ledger]);

  const cardText = useMemo(() => {
    return [
      `${familyName}'s Clean-Air Week (${city.toUpperCase()})`,
      `Actions logged: ${ledger.length}`,
      `Exposure moved out of smog peaks: ${totals.exposureMoved} ug/m3-hours`,
      `Indoor PM2.5 cut: up to ${totals.indoorReductionPct}%`,
      `CO2 avoided: ${totals.co2Kg} kg/week`,
      `PM2.5 not emitted: ${totals.pmGrams} g/week`,
      `Fuel/electricity saved: Rs ${totals.rupees}/week`,
      ``,
      `Computed by AirMitra's deterministic engine. Gemini only explained the numbers - it was never allowed to invent one. Built for PromptWars Challenge 06 (Urban Air Quality Assistant).`,
    ].join("\n");
  }, [familyName, city, ledger.length, totals]);

  const copyCard = async () => {
    try {
      await navigator.clipboard.writeText(cardText);
      setCopied(true);
      toast({ title: "Family card copied", description: "Paste it into your family or society WhatsApp group." });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Copy failed", description: "Clipboard unavailable in this browser.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        icon={Users}
        eyebrow="Module 05 · Impact you can show"
        title="Impact Ledger & Family Card"
        desc="Every action you accepted in modules 2-4 lands here with its verified number. Roll the week up into a shareable card for your family or Residents' Welfare Association."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Ledger table */}
        <Card className="border-white/10 bg-white/[0.04] lg:col-span-3">
          <CardContent className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-100">This week's verified actions</h3>
              {ledger.length > 0 ? (
                <Button size="sm" variant="ghost" className="text-stone-400 hover:text-rose-300" onClick={clearLedger}>
                  <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" /> Clear
                </Button>
              ) : null}
            </div>
            {ledger.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 py-12 text-center">
                <Sparkles className="h-8 w-8 text-stone-600" aria-hidden="true" />
                <p className="mt-3 max-w-xs text-sm text-stone-400">
                  Nothing logged yet. Accept a schedule shift in the Day Planner, add an indoor hack, or lock in a swap — each lands here with its number.
                </p>
              </div>
            ) : (
              <div className="max-h-[340px] overflow-y-auto rounded-lg border border-white/10">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                      <TableHead className="text-stone-400">Action</TableHead>
                      <TableHead className="text-stone-400">Module</TableHead>
                      <TableHead className="text-stone-400">Impact</TableHead>
                      <TableHead className="w-10 text-stone-400"><span className="sr-only">Remove</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <AnimatePresence initial={false}>
                      {ledger.map((e) => {
                        const badge = MODULE_BADGE[e.module] ?? MODULE_BADGE.planner;
                        return (
                          <motion.tr
                            key={e.key}
                            layout
                            initial={{ opacity: 0, y: -8, backgroundColor: "rgba(16,185,129,0.12)" }}
                            animate={{ opacity: 1, y: 0, backgroundColor: "rgba(16,185,129,0)" }}
                            exit={{ opacity: 0 }}
                            className="border-b border-white/[0.06]"
                          >
                            <TableCell className="max-w-[180px] truncate text-stone-200">{e.title}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={badge.cls}>{badge.label}</Badge>
                            </TableCell>
                            <TableCell className="text-emerald-300">{e.impact}</TableCell>
                            <TableCell>
                              <button
                                onClick={() => removeFromLedger(e.key)}
                                aria-label={`Remove ${e.title} from ledger`}
                                className="rounded p-1 text-stone-500 transition hover:text-rose-300"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </TableCell>
                          </motion.tr>
                        );
                      })}
                    </AnimatePresence>
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Family card */}
        <div className="space-y-4 lg:col-span-2">
          <TiltedCard maxTilt={8}>
            <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/80 via-stone-950 to-amber-950/40 p-6 shadow-2xl">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-500/20 blur-3xl" aria-hidden="true" />
              <div className="flex items-center justify-between">
                <Badge className="border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
                  <ShieldCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> AirMitra Family Card
                </Badge>
                {ledger.length >= 3 ? (
                  <span className="flex items-center gap-1 text-xs font-medium text-amber-300">
                    <Flame className="h-4 w-4" aria-hidden="true" /> {ledger.length}-action streak
                  </span>
                ) : null}
              </div>
              <input
                value={familyName}
                onChange={(ev) => setFamilyName(ev.target.value)}
                aria-label="Family name"
                className="mt-4 w-full bg-transparent text-2xl font-bold text-stone-50 outline-none placeholder:text-stone-600"
                placeholder="Your family name"
              />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-white/10 bg-white/[0.05] p-3">
                  <p className="text-xl font-bold text-emerald-300"><SpringNumber value={totals.exposureMoved} /> <span className="text-xs font-normal text-stone-400">µg/m³·h</span></p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wider text-stone-400">exposure avoided</p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.05] p-3">
                  <p className="text-xl font-bold text-teal-300">{totals.indoorReductionPct}% <span className="text-xs font-normal text-stone-400">PM2.5</span></p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wider text-stone-400">indoor air cleaned</p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.05] p-3">
                  <p className="text-xl font-bold text-amber-300"><SpringNumber value={totals.co2Kg} decimals={1} /> <span className="text-xs font-normal text-stone-400">kg/wk</span></p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wider text-stone-400">CO₂ avoided</p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.05] p-3">
                  <p className="text-xl font-bold text-stone-100">₹<SpringNumber value={Math.max(0, totals.rupees)} /><span className="text-xs font-normal text-stone-400">/wk</span></p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wider text-stone-400">saved</p>
                </div>
              </div>
              <p className="mt-4 text-[11px] leading-relaxed text-stone-400">
                Every figure on this card comes from a deterministic engine — Gemini only narrated it. AirMitra · PromptWars Challenge 06.
              </p>
            </div>
          </TiltedCard>

          <div className="flex gap-3">
            <Button onClick={copyCard} className="flex-1 bg-emerald-600 text-white hover:bg-emerald-500">
              {copied ? <Check className="mr-2 h-4 w-4" aria-hidden="true" /> : <Copy className="mr-2 h-4 w-4" aria-hidden="true" />}
              {copied ? "Copied" : "Copy card for WhatsApp"}
            </Button>
          </div>
        </div>
      </div>

      {/* Week totals strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <SpotlightCard className="p-4 text-center">
          <p className="text-2xl font-bold text-emerald-300"><CountUp to={ledger.length} /></p>
          <p className="text-xs uppercase tracking-wider text-stone-500">actions this week</p>
        </SpotlightCard>
        <SpotlightCard className="p-4 text-center" glowColor="rgba(251,191,36,0.12)">
          <p className="text-2xl font-bold text-amber-300"><CountUp to={totals.exposureMoved} /></p>
          <p className="text-xs uppercase tracking-wider text-stone-500">µg/m³-hours avoided</p>
        </SpotlightCard>
        <SpotlightCard className="p-4 text-center" glowColor="rgba(20,184,166,0.12)">
          <p className="text-2xl font-bold text-teal-300"><CountUp to={totals.co2Kg} decimals={1} suffix=" kg" /></p>
          <p className="text-xs uppercase tracking-wider text-stone-500">CO₂ avoided</p>
        </SpotlightCard>
        <SpotlightCard className="p-4 text-center" glowColor="rgba(239,68,68,0.12)">
          <p className="text-2xl font-bold text-rose-300"><CountUp to={totals.pmGrams} decimals={2} suffix=" g" /></p>
          <p className="text-xs uppercase tracking-wider text-stone-500">PM2.5 not emitted</p>
        </SpotlightCard>
      </div>

      <AiExplain topic="ledger" payload={{ familyName, actions: ledger.length, totals }} />
    </div>
  );
}

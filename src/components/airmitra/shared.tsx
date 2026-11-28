"use client";

// Shared module scaffolding: section header, shell, AI explain strip,
// source chip. Kept small and reused by all five modules.

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, ShieldCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { LucideIcon } from "lucide-react";

export function ModuleHeader({
  icon: Icon,
  eyebrow,
  title,
  desc,
  right,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  desc: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-4">
        <span className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-400/90">
            {eyebrow}
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-stone-100 sm:text-3xl">
            {title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-400">{desc}</p>
        </div>
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}

export function ProvenanceChip({
  source,
  provenance,
  fetchedAt,
}: {
  source: "open-meteo-live" | "seasonal-model";
  provenance: string;
  fetchedAt: string;
}) {
  const live = source === "open-meteo-live";
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400">
      <Badge
        variant="outline"
        className={`gap-1.5 ${live ? "border-emerald-500/40 text-emerald-300" : "border-amber-500/40 text-amber-300"}`}
      >
        <span className="relative flex h-2 w-2">
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${live ? "bg-emerald-400" : "bg-amber-400"}`}
          />
          <span
            className={`relative inline-flex h-2 w-2 rounded-full ${live ? "bg-emerald-400" : "bg-amber-400"}`}
          />
        </span>
        {live ? "LIVE FEED" : "MODEL FALLBACK"}
      </Badge>
      <span>
        {provenance} · updated {fetchedAt}
      </span>
    </div>
  );
}

// AI explain strip: Gemini narrates a verified payload; number-lock enforced.
export function AiExplain({
  topic,
  payload,
  label = "Explain in plain words",
}: {
  topic: string;
  payload: unknown;
  label?: string;
}) {
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [result, setResult] = useState<{ text: string; locked: number; model: string } | null>(
    null,
  );

  const run = async () => {
    setState("loading");
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, payload }),
      });
      const json = await res.json();
      setResult(json);
    } catch {
      setResult({ text: "Explanation unavailable right now — the verified numbers above still stand.", locked: 0, model: "offline" });
    }
    setState("done");
  };

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-stone-200">
          <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
          Gemini explains <span className="text-stone-500">· figures locked to the payload</span>
        </div>
        {state !== "done" ? (
          <Button size="sm" variant="outline" onClick={run} disabled={state === "loading"}>
            {state === "loading" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            {state === "loading" ? "Thinking…" : label}
          </Button>
        ) : null}
      </div>
      <AnimatePresence>
        {state === "done" && result ? (
          <motion.div
            initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            className="mt-3 space-y-2"
          >
            <p className="text-sm leading-relaxed text-stone-300">{result.text}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <Badge variant="outline" className="gap-1 border-white/15 text-stone-400">
                <ShieldCheck className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                {result.model.startsWith("gemini") ? "Gemini · number-locked" : "deterministic fallback"}
              </Badge>
              {result.locked > 0 ? (
                <span>figure-lock stripped {result.locked} invented number(s)</span>
              ) : (
                <span>figure-lock: nothing invented</span>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, Github, Wind } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Hero } from "@/components/airmitra/hero";
import { Dock, MODULES, type ModuleId } from "@/components/airmitra/nav";
import { MyAirModule } from "@/components/airmitra/my-air";
import { PlannerModule } from "@/components/airmitra/planner";
import { IndoorModule } from "@/components/airmitra/indoor";
import { SwapsModule } from "@/components/airmitra/swaps";
import { LedgerModule } from "@/components/airmitra/ledger";
import { Reveal } from "@/components/fx/text";

const PRINCIPLES = [
  {
    title: "A deterministic engine computes every number",
    body: "AQI bands use CPCB breakpoints; GRAP stages follow the graded response plan; safe hours, filter gains and emissions avoided come from published profiles. No model touches the maths.",
  },
  {
    title: "Gemini receives verified data and only narrates it",
    body: "Each module hands the model a structured payload and asks for plain-words explanation. The prompt forbids new figures — and even if the model disobeys, the next layer catches it.",
  },
  {
    title: "A mechanical number-lock strips invented figures",
    body: "Before any Gemini sentence reaches the screen, every number in it is matched against the verified payload. Anything the payload does not contain is cut and the strip reports it.",
  },
];

export default function Home() {
  const [active, setActive] = useState<ModuleId>("my-air");

  const scrollToModule = () => {
    document.getElementById("modules")?.scrollIntoView({ behavior: "smooth" });
  };

  const changeModule = (id: ModuleId) => {
    setActive(id);
    requestAnimationFrame(() => {
      document.getElementById("modules")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-950 text-stone-200 selection:bg-emerald-500/30">
      {/* top bar */}
      <header className="relative z-50 border-b border-white/10">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Wind className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-stone-100">AirMitra</span>
            <Badge variant="secondary" className="ml-1 hidden bg-white/10 text-stone-300 sm:inline-flex">
              Challenge 06
            </Badge>
          </div>
          <nav aria-label="Repository">
            <Button variant="ghost" size="sm" asChild className="text-stone-300">
              <Link
                href="https://github.com/Source-sucker/urban-air-assistant"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Github className="mr-2 h-4 w-4" aria-hidden="true" />
                Repository
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Hero onStart={scrollToModule} />

        {/* Dock + module panels */}
        <div id="modules" className="scroll-mt-6">
          <Dock active={active} onChange={changeModule} />
          <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 20, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -12, filter: "blur(6px)" }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                {active === "my-air" ? <MyAirModule /> : null}
                {active === "planner" ? <PlannerModule /> : null}
                {active === "indoor" ? <IndoorModule /> : null}
                {active === "swaps" ? <SwapsModule /> : null}
                {active === "ledger" ? <LedgerModule /> : null}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Honest section */}
        <section id="honest" className="scroll-mt-24 border-t border-white/10 bg-white/[0.02]" aria-labelledby="honest-title">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
            <Reveal>
              <h2 id="honest-title" className="text-2xl font-bold tracking-tight text-stone-100 sm:text-3xl">
                Code decides, Gemini explains
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-stone-400 sm:text-base">
                Air-quality advice fails when a model invents the facts. AirMitra inverts the
                trust model with three mechanical commitments:
              </p>
            </Reveal>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {PRINCIPLES.map((p, i) => (
                <Reveal key={p.title} delay={i * 0.12}>
                  <div className="h-full rounded-xl border border-white/10 bg-white/[0.04] p-6">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-300">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-sm font-semibold text-stone-100">{p.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-stone-400">{p.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-auto border-t border-white/10 bg-white/[0.02] pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-xs text-stone-500 sm:flex-row sm:px-6 sm:text-left">
          <p>
            AirMitra — built for PromptWars Virtual (Google for Developers × Hack2skill), with Google Antigravity and Gemini.
          </p>
          <p>Air-quality data always carries its source and timestamp.</p>
        </div>
      </footer>
    </div>
  );
}

"use client";

// Floating sticky dock: module navigation with a sliding active indicator
// (framer-motion layoutId) — 21st.dev dock pattern.

import { motion } from "framer-motion";
import { Wind, Clock, HomeIcon, Recycle, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const MODULES = [
  { id: "my-air", label: "My Air Now", short: "Now", icon: Wind },
  { id: "planner", label: "Day Planner", short: "Plan", icon: Clock },
  { id: "indoor", label: "Indoor Hacks", short: "Indoor", icon: HomeIcon },
  { id: "swaps", label: "Sustainable Swaps", short: "Swaps", icon: Recycle },
  { id: "ledger", label: "Impact Ledger", short: "Impact", icon: Users },
] as const;

export type ModuleId = (typeof MODULES)[number]["id"];

export function Dock({ active, onChange }: { active: ModuleId; onChange: (id: ModuleId) => void }) {
  return (
    <nav
      aria-label="AirMitra modules"
      className="sticky top-3 z-50 mx-auto w-fit max-w-[96vw] overflow-x-auto rounded-2xl border border-white/10 bg-stone-950/80 p-1.5 shadow-2xl backdrop-blur-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex flex-nowrap items-center gap-1">
        {MODULES.map((m) => {
          const Icon = m.icon;
          const isActive = active === m.id;
          return (
            <li key={m.id}>
              <button
                onClick={() => onChange(m.id)}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors sm:px-4 ${
                  isActive ? "text-emerald-200" : "text-stone-400 hover:text-stone-100"
                }`}
              >
                {isActive ? (
                  <motion.span
                    layoutId="dock-active"
                    className="absolute inset-0 rounded-xl border border-emerald-500/40 bg-emerald-500/10"
                    transition={{ type: "spring", stiffness: 320, damping: 30 }}
                  />
                ) : null}
                <Icon className="relative h-4 w-4" aria-hidden="true" />
                <span className="relative hidden md:inline">{m.label}</span>
                <span className="relative md:hidden">{m.short}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

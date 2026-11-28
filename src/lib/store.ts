"use client";

// Shared client state: city, planner selections, indoor controls, swap picks,
// and the family's impact ledger. Persisted to localStorage.

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export interface LedgerMetrics {
  co2Kg?: number;
  pmGrams?: number;
  rupees?: number;
  exposureMoved?: number;
  indoorReductionPct?: number;
}

export interface LedgerEntry {
  key: string; // dedupe id, e.g. "indoor:boxfan"
  module: "planner" | "indoor" | "swaps";
  title: string;
  impact: string; // human string, e.g. "-146 ug/m3 PM2.5 on jog hours"
  metrics?: LedgerMetrics; // structured numbers for the weekly total
  ts: number;
}

interface AirMitraState {
  city: string;
  activities: string[];
  homeType: "apartment" | "independent" | "floor";
  roomSqft: number;
  budgetInr: number;
  swaps: Record<string, string>;
  familyName: string;
  ledger: LedgerEntry[];
  setCity: (city: string) => void;
  toggleActivity: (id: string) => void;
  setHomeType: (v: AirMitraState["homeType"]) => void;
  setRoomSqft: (v: number) => void;
  setBudgetInr: (v: number) => void;
  setSwap: (category: string, optionId: string) => void;
  setFamilyName: (v: string) => void;
  addToLedger: (entry: Omit<LedgerEntry, "ts">) => void;
  removeFromLedger: (key: string) => void;
  clearLedger: () => void;
}

export const useAirMitra = create<AirMitraState>()(
  persist(
    (set) => ({
      city: "delhi",
      activities: ["school", "commute", "jog", "market", "airing"],
      homeType: "apartment",
      roomSqft: 120,
      budgetInr: 3000,
      swaps: { commute: "scooter", heating: "koora", waste: "burn" },
      familyName: "Sharma Family",
      ledger: [],
      setCity: (city) => set({ city }),
      toggleActivity: (id) =>
        set((s) => ({
          activities: s.activities.includes(id)
            ? s.activities.filter((a) => a !== id)
            : [...s.activities, id],
        })),
      setHomeType: (homeType) => set({ homeType }),
      setRoomSqft: (roomSqft) => set({ roomSqft }),
      setBudgetInr: (budgetInr) => set({ budgetInr }),
      setSwap: (category, optionId) =>
        set((s) => ({ swaps: { ...s.swaps, [category]: optionId } })),
      setFamilyName: (familyName) => set({ familyName }),
      addToLedger: (entry) =>
        set((s) =>
          s.ledger.some((e) => e.key === entry.key)
            ? s
            : { ledger: [{ ...entry, ts: Date.now() }, ...s.ledger].slice(0, 40) },
        ),
      removeFromLedger: (key) => set((s) => ({ ledger: s.ledger.filter((e) => e.key !== key) })),
      clearLedger: () => set({ ledger: [] }),
    }),
    {
      name: "airmitra-profile-v1",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

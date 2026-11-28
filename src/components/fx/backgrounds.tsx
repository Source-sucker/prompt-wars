"use client";

// Background FX: Aurora (21st.dev "Aurora Background" pattern) + Particles
// (React Bits canvas field). Both are pure client components, GPU-cheap.

import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";

export function Aurora({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  const blobs = [
    { color: "rgba(16,185,129,0.16)", size: 640, x: "-8%", y: "-10%", dur: 26 },
    { color: "rgba(245,158,11,0.12)", size: 560, x: "55%", y: "-6%", dur: 32 },
    { color: "rgba(20,184,166,0.14)", size: 600, x: "30%", y: "45%", dur: 29 },
    { color: "rgba(239,68,68,0.07)", size: 480, x: "65%", y: "55%", dur: 35 },
  ];
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {blobs.map((b, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full blur-3xl"
          style={{
            width: b.size,
            height: b.size,
            left: b.x,
            top: b.y,
            background: `radial-gradient(circle at center, ${b.color} 0%, transparent 70%)`,
          }}
          animate={
            reduce
              ? undefined
              : { x: [0, 70, -40, 0], y: [0, -50, 40, 0], scale: [1, 1.15, 0.95, 1] }
          }
          transition={{ duration: b.dur, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
      {/* subtle grain-free vignette to keep edges dark */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.55)_100%)]" />
    </div>
  );
}

interface P {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  a: number;
  hue: string;
}

export function Particles({ density = 70, className = "" }: { density?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reduce) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    let parts: P[] = [];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const hues = ["rgba(52,211,153,", "rgba(251,191,36,", "rgba(110,231,183,"];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      parts = Array.from({ length: Math.round((density * w) / 1200) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.6 + Math.random() * 1.8,
        vx: (Math.random() - 0.5) * 0.15,
        vy: -0.08 - Math.random() * 0.25,
        a: 0.15 + Math.random() * 0.4,
        hue: hues[Math.floor(Math.random() * hues.length)],
      }));
    };

    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -4) {
          p.y = h + 4;
          p.x = Math.random() * w;
        }
        if (p.x < -4) p.x = w + 4;
        if (p.x > w + 4) p.x = -4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `${p.hue}${p.a})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };

    resize();
    tick();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [density, reduce]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}

// Auto-scrolling marquee strip (21st.dev "Marquee" pattern) — duplicated
// content translated on a CSS loop, pauses on hover.
export function Marquee({
  children,
  speed = 40,
  className = "",
}: {
  children: React.ReactNode;
  speed?: number;
  className?: string;
}) {
  return (
    <div className={`group relative overflow-hidden ${className}`} aria-hidden="false">
      <div
        className="flex w-max animate-marquee gap-4 group-hover:[animation-play-state:paused]"
        style={{ animationDuration: `${speed}s` }}
      >
        {children}
        {children}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-stone-950 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-stone-950 to-transparent" />
    </div>
  );
}

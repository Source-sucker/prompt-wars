"use client";

// Number FX: CountUp (counts from 0 when scrolled into view — React Bits
// "Count Up") and SpringNumber (spring-smoothed live value changes).

import { useEffect, useRef, useState } from "react";
import { animate, useMotionValueEvent, useReducedMotion, useSpring } from "framer-motion";

export function CountUp({
  to,
  duration = 1.4,
  decimals = 0,
  prefix = "",
  suffix = "",
  className = "",
}: {
  to: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [val, setVal] = useState(0);
  const [seen, setSeen] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!seen) return;
    const controls = animate(0, to, {
      duration: reduce ? 0.01 : duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setVal(v),
    });
    return () => controls.stop();
  }, [seen, to, duration, reduce]);

  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

// Spring-smoothed number for live-changing values (gauge, counters).
export function SpringNumber({
  value,
  decimals = 0,
  className = "",
}: {
  value: number;
  decimals?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const spring = useSpring(value, { stiffness: 90, damping: 22, mass: 0.9 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reduce) {
      spring.jump(value);
      return;
    }
    spring.set(value);
  }, [value, spring, reduce]);

  useMotionValueEvent(spring, "change", (v) => {
    const factor = Math.pow(10, decimals);
    setDisplay(Math.round(v * factor) / factor);
  });

  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(display);

  return <span className={className}>{formatted}</span>;
}

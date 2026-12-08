"use client";

import React, { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";

interface StatItem {
  target?: number;
  suffix?: string;
  staticValue?: string;
  label: string;
}

function CountUpValue({ target, suffix = "", staticValue }: Omit<StatItem, "label">) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });
  const [val, setVal] = useState(target ?? 0);
  const animatedOnce = useRef(false);

  useEffect(() => {
    if (!inView || target === undefined || animatedOnce.current) return;
    animatedOnce.current = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setVal(target);
      return;
    }
    const startVal = Math.round(target * 0.72);
    const duration = 700;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [inView, target]);

  if (staticValue) {
    return <span ref={ref}>{staticValue}</span>;
  }

  return (
    <span ref={ref}>
      {val.toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}

export function StatsStrip({ items }: { items: StatItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/15 pt-6 sm:flex sm:flex-wrap sm:items-start sm:justify-between sm:gap-x-7 sm:gap-y-4">
      {items.map((stat) => (
        <div key={stat.label} className="min-w-0 shrink-0">
          <p className="font-serif-display whitespace-nowrap text-lg font-semibold leading-tight tabular-nums text-[#F28D3D] sm:text-xl xl:text-[1.4rem]">
            <CountUpValue
              target={stat.target}
              suffix={stat.suffix}
              staticValue={stat.staticValue}
            />
          </p>
          <p className="mt-1 text-xs leading-snug text-[#E2F0E8]/85">{stat.label}</p>
        </div>
      ))}
    </div>
  );
}

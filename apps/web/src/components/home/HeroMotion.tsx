"use client";

import React, { useEffect, useRef } from "react";
import { motion } from "framer-motion";

/**
 * Dynamically loads GSAP + ScrollTrigger for subtle parallax & scroll storytelling
 * only on pages that mount it, respecting `prefers-reduced-motion`.
 */
export function HeroMotionWrapper({ children }: { children: React.ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let ctx: { revert: () => void } | null = null;
    (async () => {
      try {
        const gsapMod = await import("gsap");
        const stMod = await import("gsap/ScrollTrigger");
        const gsap = gsapMod.default;
        gsap.registerPlugin(stMod.ScrollTrigger);

        if (!containerRef.current) return;
        ctx = gsap.context(() => {
          gsap.to("[data-parallax-orb]", {
            y: 36,
            ease: "none",
            scrollTrigger: {
              trigger: containerRef.current,
              start: "top top",
              end: "bottom top",
              scrub: true
            }
          });
        }, containerRef);
      } catch {
        // Progressive enhancement: ignore if GSAP fails to load
      }
    })();

    return () => {
      ctx?.revert();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative">
      {children}
    </div>
  );
}

export function HeroStaggerLine({
  children,
  delay = 0
}: {
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <div className="overflow-hidden">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </div>
  );
}

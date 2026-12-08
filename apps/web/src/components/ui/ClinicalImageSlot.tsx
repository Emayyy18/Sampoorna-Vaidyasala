"use client";

import React, { useState } from "react";
import Image from "next/image";
import { clsx } from "clsx";

interface ClinicalImageSlotProps {
  src?: string;
  alt: string;
  title: string;
  subtitle?: string;
  consentNote?: string;
  variant?: "doctor" | "clinical" | "botanical";
  className?: string;
  aspectClass?: string;
  priority?: boolean;
}

/**
 * Displays a real image from `/public/images/...` if available, or falls back
 * seamlessly to a bespoke clinical-luxury botanical/dermatological illustration.
 */
export function ClinicalImageSlot({
  src,
  alt,
  title,
  subtitle,
  consentNote,
  variant = "clinical",
  className,
  aspectClass = "aspect-[4/3]",
  priority = false
}: ClinicalImageSlotProps) {
  const [hasError, setHasError] = useState(false);
  const showImage = Boolean(src) && !hasError;

  const gradientByVariant = {
    doctor: "from-[#063D22] via-[#0B542F] to-[#006737]",
    clinical: "from-[#E2F0E8] via-[#F0F7F3] to-[#FDF1E4]",
    botanical: "from-[#FDF1E4] via-[#E2F0E8]/70 to-[#FFFFFF]"
  }[variant];

  const isDark = variant === "doctor";

  return (
    <div
      className={clsx(
        "relative overflow-hidden rounded-2xl border border-[#063D22]/10",
        aspectClass,
        className
      )}
    >
      {showImage && src ? (
        <Image
          src={src}
          alt={alt}
          fill
          priority={priority}
          sizes="(max-width: 768px) 100vw, 50vw"
          className={variant === "doctor" ? "object-cover object-top" : "object-cover"}
          onError={() => setHasError(true)}
        />
      ) : (
        <div
          className={clsx(
            "relative flex h-full w-full flex-col justify-between bg-gradient-to-br p-6",
            gradientByVariant
          )}
          role="img"
          aria-label={alt}
        >
          {/* Decorative organic contour lines */}
          <svg
            viewBox="0 0 320 220"
            fill="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <circle
              cx="250"
              cy="60"
              r="95"
              stroke={isDark ? "#E2F0E8" : "#006737"}
              strokeWidth="1"
            />
            <circle
              cx="250"
              cy="60"
              r="65"
              stroke="#F28D3D"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <path
              d="M-20 175C50 135 130 195 215 150C260 126 300 130 340 155"
              stroke={isDark ? "#E2F0E8" : "#063D22"}
              strokeWidth="1.2"
              strokeOpacity="0.45"
            />
          </svg>

          <div className="relative z-10 flex items-center justify-between">
            <span
              className={clsx(
                "inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide uppercase",
                isDark
                  ? "bg-white/15 text-[#E2F0E8] backdrop-blur-xs"
                  : "bg-[#063D22]/8 text-[#063D22]"
              )}
            >
              {subtitle || "Clinical Care"}
            </span>
          </div>

          <div className="relative z-10 max-w-xs">
            <p
              className={clsx(
                "font-serif-display text-lg font-semibold leading-snug",
                isDark ? "text-white" : "text-[#063D22]"
              )}
            >
              {title}
            </p>
            {consentNote && (
              <p
                className={clsx(
                  "mt-1.5 text-[11px] leading-snug",
                  isDark ? "text-[#E2F0E8]/85" : "text-[#3B5244]"
                )}
              >
                {consentNote}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

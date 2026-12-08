"use client";

import React from "react";
import { clsx } from "clsx";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "brass" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", isLoading = false, disabled, children, ...props }, ref) => {
    const base =
      "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006737] focus-visible:ring-offset-2 disabled:opacity-55 disabled:pointer-events-none cursor-pointer select-none";

    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-[#063D22] text-white hover:bg-[#0B542F] shadow-[0_10px_24px_-12px_rgba(6,61,34,0.45)] active:scale-[0.98]",
      secondary:
        "bg-[#006737] text-white hover:bg-[#004E2A] shadow-[0_10px_24px_-12px_rgba(0,103,55,0.45)] active:scale-[0.98]",
      brass:
        "bg-gradient-to-r from-[#F28D3D] to-[#FF904D] text-[#063D22] font-semibold hover:from-[#E57D2B] hover:to-[#F28D3D] shadow-[0_10px_24px_-12px_rgba(242,141,61,0.6)] active:scale-[0.98]",
      outline:
        "border border-[#063D22]/20 bg-white/85 text-[#063D22] hover:border-[#F28D3D] hover:bg-[#FDF1E4]/75",
      ghost:
        "text-[#063D22] hover:bg-[#E2F0E8]/60",
      danger:
        "bg-[#A62B2B] text-white hover:bg-[#8A2222]"
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "min-h-[44px] px-4 text-sm",
      md: "min-h-[46px] px-5 text-sm sm:text-base",
      lg: "min-h-[52px] px-7 text-base"
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={clsx(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && (
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
            aria-hidden="true"
          />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

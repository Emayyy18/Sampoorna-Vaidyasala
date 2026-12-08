"use client";

import React, { useId } from "react";
import { clsx } from "clsx";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className, id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;

    return (
      <div className="w-full space-y-1.5">
        <label htmlFor={inputId} className="block text-sm font-medium text-[#063D22]">
          {label}
          {props.required && <span className="ml-1 text-[#A62B2B]" aria-hidden="true">*</span>}
        </label>
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={clsx(
            "min-h-[46px] w-full rounded-xl border bg-white px-4 py-2.5 text-base text-[#063D22] placeholder:text-[#3B5244]/60 transition-all duration-200",
            "focus:border-[#006737] focus:outline-none focus:shadow-[0_0_0_3px_rgba(0,103,55,0.2)]",
            error ? "border-[#A62B2B]" : "border-[#063D22]/15",
            className
          )}
          {...props}
        />
        {hint && !error && (
          <p id={hintId} className="text-xs text-[#3B5244]">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} role="alert" className="text-xs font-medium text-[#A62B2B]">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";

import React from "react";
import { Button } from "./Button";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export function EmptyState({ title, description, actionLabel, onAction, icon }: EmptyStateProps) {
  return (
    <div className="surface-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
      {icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E2F0E8]/70 text-[#006737]">
          {icon}
        </div>
      )}
      <h3 className="font-serif-display text-xl font-semibold text-[#063D22]">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-[#3B5244]">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="secondary" size="sm" className="mt-6">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

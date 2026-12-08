import React from "react";

interface OrganicDividerProps {
  fill?: string;
  flip?: boolean;
  className?: string;
}

export function OrganicDivider({
  fill = "#FCFBF7",
  flip = false,
  className = ""
}: OrganicDividerProps) {
  return (
    <div
      className={`w-full overflow-hidden leading-none ${flip ? "rotate-180" : ""} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 72"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-10 w-full sm:h-14"
        preserveAspectRatio="none"
      >
        <path
          d="M0 32C220 72 440 4 720 28C1000 52 1220 12 1440 38V72H0V32Z"
          fill={fill}
        />
      </svg>
    </div>
  );
}

import React from "react";

interface IconProps {
  className?: string;
}

/** Custom organic botanical-dermatology brand mark */
export function ClinicLogoMark({ className = "h-9 w-9" }: IconProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="36" height="36" rx="11" fill="#FCFBF7" stroke="#006737" strokeOpacity="0.18" strokeWidth="1.5" />
      <circle cx="17" cy="10.5" r="3.4" fill="#F28D3D" />
      <path d="M9 8.5C10 12 12 14 15 15C13.6 17 13.2 19 14.2 21.5C11.6 18.5 9.6 14.5 9 8.5Z" fill="#F28D3D" />
      <path
        d="M27 13.5C21.5 13 17.5 14 15.5 17.5C13.5 21 17.5 24.5 20.5 28C23 31 24 33.5 24 35C21 31.5 18 28 15 24C12.5 20 14 14.5 18 13C21 12 24.5 12.5 27 13.5Z"
        fill="#006737"
      />
      <path d="M10 20C10 26.5 15.5 30.5 22.5 34C16 31.5 10 28.5 10 20Z" fill="#006737" />
      <path d="M23.5 23C25.5 21 29 20 31 17.5C31.5 22.5 29.5 27.5 24 30.5C24.5 28 25 25.5 23.5 23Z" fill="#F28D3D" />
    </svg>
  );
}

/** Custom 1.5px stroke dermatology condition icons (no emojis, consistent geometry) */
export function PsoriasisIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 15.5C7 13 10.5 13 12 15C13.5 17 17 17 20 14.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M4 10.5C7 8 10.5 8 12 10C13.5 12 17 12 20 9.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="5.5" r="1.5" stroke="#F28D3D" strokeWidth="1.5" />
      <circle cx="8" cy="19" r="1.2" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="16" cy="19" r="1.2" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function VitiligoIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M12 3.5C14.8 6.4 14.8 10.2 12 12C9.2 13.8 9.2 17.6 12 20.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="16" cy="9" r="1.7" stroke="#F28D3D" strokeWidth="1.4" />
      <circle cx="8" cy="15" r="1.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function EczemaIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 8H20M4 13H20M4 18H20"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M9 8V13M15 13V18"
        stroke="#F28D3D"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M12 3.5L13.6 5.5H10.4L12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AcneScarIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 17C8 12.5 10.5 11 12 11C13.5 11 16 12.5 19 17"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="7" r="2.2" stroke="#F28D3D" strokeWidth="1.5" />
      <path d="M5 19.5H19" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function HairScalpIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 20V9C12 6.5 13.8 4.5 16 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M8 20V11C8 8.5 9.2 6.8 11 5.8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M16 20V12.5C16 10.5 17 9 18.5 8"
        stroke="#F28D3D"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M4.5 20H19.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function PigmentationIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke="#F28D3D" strokeWidth="1.5" />
      <path
        d="M12 3V5.5M12 18.5V21M3 12H5.5M18.5 12H21M5.6 5.6L7.4 7.4M16.6 16.6L18.4 18.4M18.4 5.6L16.6 7.4M7.4 16.6L5.6 18.4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TreatmentIcon({
  iconKey,
  className
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case "psoriasis":
      return <PsoriasisIcon className={className} />;
    case "vitiligo":
      return <VitiligoIcon className={className} />;
    case "eczema":
      return <EczemaIcon className={className} />;
    case "acne":
      return <AcneScarIcon className={className} />;
    case "hair":
      return <HairScalpIcon className={className} />;
    default:
      return <PigmentationIcon className={className} />;
  }
}

export function AccreditationSeal({ className = "h-8 w-8" }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="13" stroke="#F28D3D" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="9.5" stroke="#006737" strokeWidth="1.2" strokeDasharray="2 2" />
      <path
        d="M11.8 16.2L14.6 19L20.4 13.2"
        stroke="#063D22"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CLINIC_CONFIG, getWhatsAppUrl } from "@/config/clinic";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

describe("Clinic Config & Core UI Kit", () => {
  it("provides centralized clinic brand config and 3 consultation centres", () => {
    expect(CLINIC_CONFIG.name).toBe("Sampoorna Vaidyasala");
    expect(CLINIC_CONFIG.locations).toHaveLength(3);
    expect(CLINIC_CONFIG.locations.map((l) => l.slug)).toEqual([
      "gudiyattam",
      "chennai-tele",
      "vellore-outreach"
    ]);
    expect(CLINIC_CONFIG.phoneLines.map((p) => p.display)).toContain("90259 57054");
    expect(getWhatsAppUrl("en")).toContain("https://wa.me/919025957054");
  });

  it("renders accessible Button with touch-target height and loading state", () => {
    render(<Button isLoading>Confirm Booking</Button>);
    const btn = screen.getByRole("button", { name: /confirm booking/i });
    expect(btn).toBeDisabled();
    expect(btn.className).toContain("min-h-");
  });

  it("renders EmptyState with clear title and description", () => {
    render(
      <EmptyState
        title="No appointments scheduled"
        description="Book an in-clinic or video consultation across Tamil Nadu."
      />
    );
    expect(screen.getByText("No appointments scheduled")).toBeInTheDocument();
  });
});

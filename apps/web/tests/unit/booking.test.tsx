import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import enMessages from "@/i18n/messages/en.json";
import { ToastProvider } from "@/components/ui/Toast";
import { UrgentCallbackCard } from "@/components/booking/UrgentCallbackCard";

describe("Phase 4 Urgent Callback & Booking Validation", () => {
  it("validates name and mobile number on UrgentCallbackCard", () => {
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <ToastProvider>
          <UrgentCallbackCard locale="en" />
        </ToastProvider>
      </NextIntlClientProvider>
    );

    const submit = screen.getByRole("button", { name: /Get Call Back in 15 Mins/i });
    fireEvent.click(submit);

    expect(screen.getByText(/Please enter your name/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter a valid 10-digit Indian mobile number/i)).toBeInTheDocument();
  });

  it("formats .ics calendar download cleanly", async () => {
    const createUrl = vi.fn(() => "blob:test-ics");
    const revokeUrl = vi.fn();
    globalThis.URL.createObjectURL = createUrl;
    globalThis.URL.revokeObjectURL = revokeUrl;

    const { downloadAppointmentIcs } = await import("@/lib/ics");
    downloadAppointmentIcs({
      referenceCode: "SV-2026-1001",
      title: "Sampoorna Consultation",
      description: "Test",
      location: "Gudiyattam",
      startIso: "2026-12-03T05:00:00Z",
      endIso: "2026-12-03T05:20:00Z"
    });
    expect(createUrl).toHaveBeenCalledTimes(1);
    expect(revokeUrl).toHaveBeenCalledTimes(1);
  });
});

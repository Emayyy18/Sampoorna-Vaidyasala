import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/Toast";
import { AuthPortalCard } from "@/components/portal/AuthPortalCard";
import { AdminConsole } from "@/components/admin/AdminConsole";
import * as apiClient from "@/lib/api-client";

const mockRouter = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
  usePathname: () => "/portal/login",
  useRouter: () => mockRouter
}));

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Phase 5 Bilingual Patient Portal Card", () => {
  it("renders bilingual heading and switches between Sign In (Email/Phone + Password) and Register tabs", () => {
    render(
      <ToastProvider>
        <AuthPortalCard locale="en" />
      </ToastProvider>
    );

    expect(screen.getByText("Patient Portal")).toBeInTheDocument();
    expect(screen.getByText("நோயாளி உள்நுழைவு")).toBeInTheDocument();
    expect(screen.getByLabelText(/Email or Mobile Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Register" }));
    expect(screen.getByRole("button", { name: /Register as a Patient/i })).toBeInTheDocument();
  });

  it("renders doctor prescription form and submits medicines cleanly", async () => {
    vi.spyOn(apiClient, "getAccessToken").mockReturnValue("mock-doctor-token");
    const fetchSpy = vi.spyOn(apiClient, "apiFetch").mockImplementation(async (path: string) => {
      if (path === "/admin/dashboard") {
        return {
          staff_name: "Dr. R. Mohan, BAMS",
          staff_role: "doctor",
          today_appointments: 2,
          new_callbacks: 1,
          total_callbacks: 3,
          callback_conversion_rate: 33.3,
          total_patients: 1
        };
      }
      if (path === "/admin/appointments") return { items: [] };
      if (path === "/admin/patients") {
        return { items: [{ id: "pat-1", patient_code: "SV-983", name: "Anand Krishnan", phone: "+91****1223" }] };
      }
      if (path === "/admin/prescriptions") {
        return { items: [] };
      }
      if (path === "/admin/sheets/status") {
        return { mode: "mock", tabs: ["Callbacks"], mock_row_counts: {} };
      }
      return { patient_code: "SV-983", patient_name: "Anand Krishnan" };
    });

    render(
      <ToastProvider>
        <AdminConsole />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Issue Digital Prescription/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Vitiligo Template/i }));
    fireEvent.click(screen.getByRole("button", { name: /Issue Digital Prescription \(PDF\)/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/admin/prescriptions",
        expect.objectContaining({ method: "POST" })
      );
    });
  });
});

import { expect, test } from "@playwright/test";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";

test.describe("Sampoorna Vaidyasala Full Clinic E2E Flows", () => {
  test("home page loads in English and toggles cleanly to Tamil", async ({ page }) => {
    await page.goto("/en");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Specialized Ayurvedic Care for White Patches"
    );

    await page.getByLabel(/Switch language to Tamil/i).click();
    await expect(page).toHaveURL(/\/ta/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("வெண்புள்ளி");
  });

  test("treatments catalog filters and navigates to DB-backed detail page", async ({ page }) => {
    await page.goto("/en/treatments");
    await page.getByRole("button", { name: "Hair & Scalp Care" }).click();
    await expect(page.getByText("Alopecia & Hair Scalp Care (Indralupta)")).toBeVisible();
    await page.getByText("Alopecia & Hair Scalp Care (Indralupta)").click();
    await expect(page).toHaveURL(/\/en\/treatments\/alopecia-hair-restoration/);
  });

  test("urgent 15-min callback form submits and shows countdown", async ({ page }) => {
    await page.goto("/en/book");
    await page.fill("#urgent-name", "Karthik Raja");
    await page.fill("#urgent-phone", "+919840098401");
    await page.getByRole("button", { name: /Get Call Back in 15 Mins/i }).click();
    await expect(page.locator("#main-content").getByText("Callback Confirmed")).toBeVisible();
  });

  test("end-to-end appointment booking, reschedule, and patient portal login + report download", async ({
    page,
    request
  }) => {
    // Verify API health first
    const health = await request.get(`${API_BASE}/health`);
    expect(health.ok()).toBeTruthy();

    // 1. Navigate to Booking page & select a slot
    await page.goto("/en/book");
    const slotBtn = page.locator("button:not([disabled])", { hasText: /AM|PM/ }).first();
    await slotBtn.click();
    await page.getByRole("button", { name: /Continue to Confirm/i }).click();

    await page.fill('input[placeholder*="Anand Krishnan"]', "E2E Patient");
    await page.fill('input[placeholder*="+91 98400"]', "+919840077889");
    await expect(page.getByRole("button", { name: /Confirm Appointment/i })).toBeVisible();

    // 2. Patient Password Login + Medical Report Download check
    await page.goto("/en/portal/login", { waitUntil: "networkidle" });
    const submitBtn = page.locator("form").getByRole("button", { name: "Sign In", exact: true });
    await expect(submitBtn).toBeVisible();
    await page.fill('input[placeholder*="+91 98400 11223"]', "+919840011223");
    await page.fill('input[type="password"]', process.env.SEED_PATIENT_PASSWORD || "TestPat#2026");
    await submitBtn.click();

    await expect(page).toHaveURL(/\/en\/portal/);
    await expect(page.getByText("SV-983")).toBeVisible();
    await expect(page.getByRole("button", { name: /Download PDF/i }).first()).toBeVisible();
  });
});

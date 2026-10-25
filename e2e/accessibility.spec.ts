import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const auditRoutes = [
  "/",
  "/how-it-works/",
  "/methodology/",
  "/limitations/",
  "/app/fixtures/",
  "/app/deal/reconcile/?id=clean-match",
  "/app/deal/claims/?id=local",
  "/app/deal/reconcile/?id=wrong-form-year",
] as const;

for (const route of auditRoutes) {
  test("no serious or critical axe violations: " + route, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator(".workspace-skeleton")).toHaveCount(0);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const severe = results.violations.filter(
      (violation) =>
        violation.impact === "serious" || violation.impact === "critical",
    );
    expect(
      severe.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  });
}

test("keyboard reaches and activates core controls", async ({ page }) => {
  await page.goto("/app/deal/claims/?id=local");
  await page.getByLabel("Category").focus();
  await page.keyboard.type("Revenue");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Keyboard claim");
  await page.keyboard.press("Tab");
  await page.keyboard.type("100");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Add claim" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Claim added to this tab.")).toBeVisible();

  await page.goto("/app/deal/reconcile/?id=clean-match");
  const region = page.getByRole("region", {
    name: "Scrollable reconciliation table",
  });
  await region.focus();
  await expect(region).toBeFocused();
});

test("mobile workspace navigation opens by keyboard and closes on navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app/");
  await expect(page.locator(".desktop-app-nav")).toBeHidden();
  const summary = page.locator(".app-mobile-nav summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".app-mobile-nav")).toHaveAttribute("open", "");
  await page.getByRole("link", { name: "Scenarios" }).click();
  await expect(page).toHaveURL(/\/app\/fixtures\/$/);
  await expect(page.locator(".app-mobile-nav")).not.toHaveAttribute("open", "");
});

test("print keeps synthetic and non-attestation disclosures", async ({ page }) => {
  await page.goto("/app/deal/report/?id=clean-match");
  await expect(page.locator(".report")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".synthetic-ribbon")).toBeVisible();
  await expect(page.locator(".app-header")).toBeHidden();
  await expect(page.locator(".deal-tabs")).toBeHidden();
  await expect(
    page.getByText(/Not an audit, review, attestation, valuation, tax opinion/i),
  ).toBeVisible();
});

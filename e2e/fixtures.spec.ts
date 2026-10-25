import { expect, test, type Page, type Request } from "@playwright/test";

const fixtures = [
  ["clean-match", "Ready"],
  ["rounding-edge", "Review"],
  ["offsetting-variances", "Risk"],
  ["ambiguous-match", "Risk"],
  ["missing-evidence", "Risk"],
  ["wrong-form-year", "Locked"],
] as const;
const tabs = ["claims", "evidence", "reconcile", "report", "history"] as const;
const origin = "http://127.0.0.1:4173";

async function expectEngineState(page: Page, state: string) {
  await expect(page.getByText("Engine state")).toBeVisible();
  await expect(page.locator(".deal-heading__metric strong")).toHaveText(state);
}

function assertStaticTraffic(requests: readonly Request[]) {
  for (const request of requests) {
    expect(request.method(), request.url()).toBe("GET");
    expect(new URL(request.url()).origin, request.url()).toBe(origin);
  }
}

for (const [id, state] of fixtures) {
  test("fixture engine state: " + id, async ({ page }) => {
    const requests: Request[] = [];
    page.on("request", (request) => requests.push(request));
    await page.goto("/app/deal/claims/?id=" + id);
    await expectEngineState(page, state);
    await expect(page.locator("tbody tr").first()).toBeVisible();
    assertStaticTraffic(requests);
  });
}

for (const [id] of fixtures.slice(0, 5)) {
  test("trusted fixture traverses every engine view: " + id, async ({ page }) => {
    const requests: Request[] = [];
    page.on("request", (request) => requests.push(request));
    for (const tab of tabs) {
      await page.goto("/app/deal/" + tab + "/?id=" + id);
      await expect(page.locator(".workspace-skeleton")).toHaveCount(0);
      await expect(page.locator(".locked-panel")).toHaveCount(0);
      await expect(page.locator("main")).toBeVisible();
    }
    assertStaticTraffic(requests);
  });
}

test("unsupported form-year is refused without results or report", async ({
  page,
}) => {
  await page.goto("/app/deal/reconcile/?id=wrong-form-year");
  await expectEngineState(page, "Locked");
  await expect(page.locator(".locked-panel").getByText("UNSUPPORTED_FORM_YEAR", { exact: false })).toBeVisible();
  await expect(page.locator(".metric-grid")).toHaveCount(0);

  await page.goto("/app/deal/report/?id=wrong-form-year");
  await expect(page.locator(".locked-panel").getByText("UNSUPPORTED_FORM_YEAR", { exact: false })).toBeVisible();
  await expect(page.locator(".report")).toHaveCount(0);

  await page.goto("/app/deal/history/?id=wrong-form-year");
  await expect(
    page.getByRole("heading", { name: "Event history is not applicable." }),
  ).toBeVisible();
});

test("manual claim sheet persists in-tab, clears, and gates engine areas", async ({
  page,
}) => {
  await page.goto("/app/deal/claims/?id=local");
  await expectEngineState(page, "Claims only");
  await page.getByLabel("Category").fill("Revenue");
  await page.getByLabel("Claim").fill("Seller headline");
  await page.getByLabel("Amount").fill("$12,345.67");
  await page.getByRole("button", { name: "Add claim" }).click();
  await expect(page.getByRole("row", { name: /Revenue Seller headline/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("row", { name: /Revenue Seller headline/ })).toBeVisible();
  await page.getByRole("button", { name: "Clear tab" }).click();
  await expect(page.getByText("No claims yet.")).toBeVisible();

  for (const area of ["evidence", "reconcile", "report", "history"]) {
    await page.goto("/app/deal/" + area + "/?id=local");
    await expect(
      page.getByRole("heading", {
        name: "This workspace cannot open " + area + ".",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("Manual claim sheets can organize figures only."),
    ).toBeVisible();
  }
});

test("report fingerprint is the stored ReportGenerated fingerprint", async ({
  page,
}) => {
  await page.goto("/app/deal/report/?id=clean-match");
  await expect(page.locator(".report")).toBeVisible();
  await expect(page.locator(".report__watermark")).toContainText("SYNTHETIC DATA");
  await expect(page.locator(".report__status strong")).toHaveText("Current");
  const displayed = (await page.locator(".report footer code").textContent())?.trim();
  expect(displayed).toMatch(/^[a-f0-9]{64}$/);

  const stored = await page.evaluate(() =>
    sessionStorage.getItem("earnings-proof:event-log:v2:clean-match"),
  );
  expect(stored).not.toBeNull();
  const envelope = JSON.parse(stored!);
  const reportEvent = envelope.events.find(
    (event: { type: string }) => event.type === "ReportGenerated",
  );
  expect(reportEvent.snapshot.fingerprint).toBe(displayed);
  await expect(
    page.getByText(/Not an audit, review, attestation, valuation, tax opinion/i),
  ).toBeVisible();
});

test("history is contiguous and reload verifies stored replay", async ({ page }) => {
  await page.goto("/app/deal/history/?id=clean-match");
  await expect(page.getByRole("heading", { name: /events · sequence/ })).toBeVisible();
  const labels = await page.locator(".event-list time").allTextContents();
  expect(labels.length).toBeGreaterThan(5);
  expect(labels).toEqual(
    labels.map((_, index) => String(index + 1).padStart(2, "0")),
  );
  await expect(page.getByRole("button", { name: "Copy event JSON" })).toBeVisible();

  await page.reload();
  await expect(
    page.getByText("Replayed from this tab’s verified session log.", {
      exact: false,
    }),
  ).toBeVisible();
});

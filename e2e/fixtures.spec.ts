import { expect, test, type Page, type Request } from "./test-fixtures";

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
      const positive = {
        claims: ".semantic-table tbody tr",
        evidence: ".document-list article",
        reconcile: ".metric-grid, .semantic-table tbody tr",
        report: ".report footer code",
        history: ".event-list li",
      } as const;
      await expect(page.locator(positive[tab]).first()).toBeVisible();
    }
    assertStaticTraffic(requests);
  });
}

test("unsupported form-year is refused without results or report", async ({
  page,
}) => {
  await page.goto("/app/deal/claims/?id=wrong-form-year");
  await expect(page.locator(".semantic-table tbody tr").first()).toBeVisible();
  await page.goto("/app/deal/evidence/?id=wrong-form-year");
  await expect(page.locator(".document-list article").first()).toBeVisible();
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
  const originalUrl = page.url();
  await page.getByRole("button", { name: "Add claim" }).click();
  await expect(page).toHaveURL(originalUrl);
  await expect(page.getByRole("row", { name: /Revenue Seller headline.*\$12,345\.67/ })).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  expect(await page.evaluate(() => sessionStorage.getItem("earnings-proof:claim-sheet:v1"))).toContain("Seller headline");

  await page.reload();
  await expect(page.getByRole("row", { name: /Revenue Seller headline/ })).toBeVisible();
  await page.getByRole("button", { name: "Clear tab" }).click();
  await expect(page.getByText("No claims yet.")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("earnings-proof:claim-sheet:v1"))).toBeNull();
  await page.reload();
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
  await page.reload();
  await expect(page.locator(".report footer code")).toHaveText(displayed!);
  await page.goto("/app/deal/report/?id=rounding-edge");
  const other = (await page.locator(".report footer code").textContent())?.trim();
  expect(other).toMatch(/^[a-f0-9]{64}$/);
  expect(other).not.toBe(displayed);
  await page.goto("/app/deal/report/?id=clean-match");
  await expect(
    page.getByText(/Not an audit, review, attestation, valuation, tax opinion/i),
  ).toBeVisible();
});

test("history is contiguous and reload verifies stored replay", async ({ page }) => {
  await page.goto("/app/deal/history/?id=clean-match");
  await expect(page.getByRole("heading", { name: /events · sequence/ })).toBeVisible();
  const labels = await page.locator(".event-list time").allTextContents();
  expect(labels.length).toBeGreaterThan(5);
  const stored = await page.evaluate(() => sessionStorage.getItem("earnings-proof:event-log:v2:clean-match"));
  const envelope = JSON.parse(stored!);
  const sequences = envelope.events.map((event: { seq: number }) => event.seq);
  expect(sequences).toEqual(sequences.map((_: number, index: number) => index + 1));
  expect(labels).toEqual(sequences.map((seq: number) => String(seq).padStart(2, "0")));
  await expect(page.getByRole("heading", { name: envelope.events.length + " events · sequence " + sequences.at(-1) })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy event JSON" })).toBeVisible();

  await page.reload();
  await expect(
    page.getByText("Replayed from this tab’s verified session log.", {
      exact: false,
    }),
  ).toBeVisible();
});


test("tampered or reordered stored history is discarded and regenerated", async ({
  page,
}) => {
  await page.goto("/app/deal/history/?id=clean-match");
  await expect(page.locator(".event-list li").first()).toBeVisible();
  const original = await page.evaluate(() =>
    sessionStorage.getItem("earnings-proof:event-log:v2:clean-match"),
  );
  const tampered = await page.evaluate(() => {
    const key = "earnings-proof:event-log:v2:clean-match";
    const envelope = JSON.parse(sessionStorage.getItem(key)!);
    [envelope.events[0], envelope.events[1]] = [envelope.events[1], envelope.events[0]];
    const text = JSON.stringify(envelope);
    sessionStorage.setItem(key, text);
    return text;
  });
  expect(tampered).not.toBe(original);
  await page.reload();
  await expect(page.getByText("Generated by the deterministic local workflow.", { exact: false })).toBeVisible();
  const replacement = await page.evaluate(() =>
    sessionStorage.getItem("earnings-proof:event-log:v2:clean-match"),
  );
  expect(replacement).toBe(original);
  const events = JSON.parse(replacement!).events;
  expect(events.map((event: { seq: number }) => event.seq)).toEqual(
    events.map((_: unknown, index: number) => index + 1),
  );
});

test("mobile layouts expose public and app menus without page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".site-nav")).toBeHidden();
  await page.locator(".site-header summary").click();
  await expect(page.getByRole("link", { name: "How it works" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.goto("/app/deal/reconcile/?id=clean-match");
  await expect(page.locator(".desktop-app-nav")).toBeHidden();
  await page.locator(".app-mobile-nav summary").click();
  await expect(page.getByRole("link", { name: "Scenarios" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});


test("content tamper with intact sequence is discarded and regenerated", async ({
  page,
}) => {
  const key = "earnings-proof:event-log:v2:clean-match";
  await page.goto("/app/deal/history/?id=clean-match");
  await expect(page.locator(".event-list li").first()).toBeVisible();
  const original = await page.evaluate((storageKey) =>
    sessionStorage.getItem(storageKey), key);
  const tampered = await page.evaluate((storageKey) => {
    const envelope = JSON.parse(sessionStorage.getItem(storageKey)!);
    const report = envelope.events.find(
      (event: { type: string }) => event.type === "ReportGenerated",
    );
    report.snapshot.fingerprint = "0".repeat(64);
    const text = JSON.stringify(envelope);
    sessionStorage.setItem(storageKey, text);
    return text;
  }, key);
  expect(tampered).not.toBe(original);
  const originalSeq = JSON.parse(original!).events.map(
    (event: { seq: number }) => event.seq,
  );
  expect(JSON.parse(tampered).events.map(
    (event: { seq: number }) => event.seq,
  )).toEqual(originalSeq);

  await page.reload();
  await expect(
    page.getByText("Generated by the deterministic local workflow.", {
      exact: false,
    }),
  ).toBeVisible();
  const replacement = await page.evaluate((storageKey) =>
    sessionStorage.getItem(storageKey), key);
  expect(replacement).toBe(original);
});

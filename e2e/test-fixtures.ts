import {
  expect,
  test as base,
  type ConsoleMessage,
} from "@playwright/test";

type Fixtures = { browserBoundary: void };

export const test = base.extend<Fixtures>({
  browserBoundary: [
    async ({ page }, use) => {
      const failures: string[] = [];
      const expectedNotFoundDocuments = new Set<string>();
      await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (event) => {
          console.error(
            "CSP_VIOLATION:" + event.violatedDirective + ":" + event.blockedURI,
          );
        });
      });
      page.on("pageerror", (error) =>
        failures.push("pageerror: " + error.message),
      );
      page.on("console", (message: ConsoleMessage) => {
        if (message.type() !== "error") return;
        const expectedNavigation404 =
          message.text() ===
            "Failed to load resource: the server responded with a status of 404 (Not Found)" &&
          expectedNotFoundDocuments.has(page.url());
        if (!expectedNavigation404) failures.push("console: " + message.text());
      });
      page.on("response", (response) => {
        const resourceType = response.request().resourceType();
        if (resourceType === "document" && response.status() === 404) {
          expectedNotFoundDocuments.add(response.url());
          return;
        }
        if (response.status() >= 400 && resourceType !== "document") {
          failures.push("asset " + response.status() + ": " + response.url());
        }
      });
      page.on("requestfailed", (request) => {
        const reason = request.failure()?.errorText ?? "unknown";
        if (reason === "net::ERR_ABORTED") return;
        failures.push("requestfailed: " + request.url() + " " + reason);
      });
      await use();
      expect(failures, "browser boundary failures").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
export type { Page, Request } from "@playwright/test";

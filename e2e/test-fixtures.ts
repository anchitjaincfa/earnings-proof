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
        if (message.type() === "error") failures.push("console: " + message.text());
      });
      page.on("response", (response) => {
        if (
          response.status() >= 400 &&
          response.request().resourceType() !== "document"
        ) {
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

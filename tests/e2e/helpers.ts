import { expect, type Page } from "@playwright/test";
import type { Band } from "../../src/types";

export async function ready(page: Page) {
  await expect(page.locator("#main-content")).toBeVisible();
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
}
export async function open(page: Page, path = "/") {
  await page.goto(`/#${path}`);
  await ready(page);
}
export async function route(page: Page, path: string) {
  await page.evaluate((value) => {
    window.location.hash = value;
  }, path);
  await expect(page.locator("#main-content")).toBeVisible();
}
export async function start(
  page: Page,
  code = "KNO-01",
  form = "A",
  goalId?: string,
) {
  await open(page, `/tasks/${code}/${form}${goalId ? `?goal=${goalId}` : ""}`);
  if (code === "PHY-01" && form !== "P")
    await page
      .getByRole("radio", { name: /Already familiar and comfortable/ })
      .check();
  await page
    .getByRole("button", { name: /Begin (this check|practice|application)/ })
    .click();
  await expect(
    page.getByLabel("Response or output", { exact: false }),
  ).toBeVisible();
  return new URL(page.url()).hash.split("/attempts/")[1];
}
export async function preserve(page: Page, response: string) {
  await page.getByLabel("Response or output", { exact: false }).fill(response);
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
  await page.getByRole("button", { name: /Preserve (response|work)/ }).click();
  await expect(
    page.getByRole("heading", {
      name: /Self-check this attempt|Reflect without a performance band/,
    }),
  ).toBeVisible();
}
export async function fillCriteria(page: Page, states: string[] = []) {
  const rows = page.locator(".criterion-row");
  for (let i = 0; i < (await rows.count()); i++)
    await rows
      .nth(i)
      .locator(`input[value="${states[i] ?? "met"}"]`)
      .check();
}
export async function saveSelfCheck(
  page: Page,
  options: {
    band?: Band;
    states?: string[];
    bottleneck?: string;
    next?: string;
  } = {},
) {
  await fillCriteria(page, options.states);
  if (options.band)
    await page
      .getByLabel("Self-chosen result for this task only", { exact: false })
      .selectOption(options.band);
  if (options.bottleneck)
    await page
      .getByLabel("What would be useful to practise?")
      .selectOption(options.bottleneck);
  await page
    .getByLabel("My next useful action", { exact: false })
    .fill(options.next ?? "Fictional QA: use the next published activity.");
  await page
    .getByRole("button", {
      name: /Save my self-check|Append revised self-check/,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "What you recorded" }),
  ).toBeVisible();
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
}
export async function createGoalUI(
  page: Page,
  options: { outcome?: string; route?: "A" | "B" | "P" } = {},
) {
  await open(page, "/goals/new?cap=KNO-01");
  await page
    .getByLabel("What would you like to work toward?", { exact: true })
    .fill(
      options.outcome ?? "Fictional QA: include fees in worked cost examples",
    );
  await page
    .getByLabel("What would make this useful to you?", { exact: true })
    .fill("Fictional QA: check an output and choose a useful next action.");
  if (options.route)
    await page
      .getByRole("radio", {
        name:
          options.route === "A"
            ? /Try check A/
            : options.route === "B"
              ? /Try changed case B/
              : /Practise first/,
      })
      .check();
  await page.getByRole("button", { name: "Create my goal" }).click();
  await expect(
    page.getByRole("heading", { name: "Your development loop" }),
  ).toBeVisible();
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
  return new URL(page.url()).hash.split("/goals/")[1];
}

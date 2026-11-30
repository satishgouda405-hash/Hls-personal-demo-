import {
  test,
  expect,
  chromium,
  type Locator,
  type Page,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { buildWalkthroughCases } from "../../src/data/fixtures";
import { emptyHistory } from "../../src/model";
import { makeBackup, parseBackup } from "../../src/validation";
import {
  createGoalUI,
  open,
  preserve,
  ready,
  route,
  saveSelfCheck,
  start,
} from "./helpers";

async function chooseFile(
  page: Page,
  json: string,
  name = "fixture-backup.json",
) {
  await page
    .getByLabel("Choose a JSON backup file, read locally")
    .setInputFiles({
      name,
      mimeType: "application/json",
      buffer: Buffer.from(json),
    });
}
async function confirmRestore(page: Page, mode: "personal" | "sample") {
  await page
    .getByLabel("I understand this replaces the matching local history.")
    .check();
  await page
    .getByLabel(`Type RESTORE ${mode.toUpperCase()} to confirm`)
    .fill(`RESTORE ${mode.toUpperCase()}`);
  await page
    .getByRole("button", { name: `Confirm restore to ${mode}` })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await ready(page);
}
async function jsonDownload(page: Page) {
  const promise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON backup" }).click();
  const download = await promise,
    file = await download.path();
  return { json: await readFile(file!, "utf8"), download };
}

test("JSON/summary export, previewed restore, invalid restore, confirmed reset, and drafts round-trip", async ({
  page,
}) => {
  const goalId = await createGoalUI(page, { route: "P" });
  const attemptId = await start(page, "KNO-01", "P", goalId);
  await page
    .getByLabel("Response or output", { exact: false })
    .fill("Fictional QA backup draft: separate the fee.");
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
  await route(page, "/data");
  const { json } = await jsonDownload(page),
    backup = parseBackup(json);
  expect(backup.history.mode).toBe("personal");
  expect(backup.history.goals).toHaveLength(1);
  expect(backup.history.attempts[0].response).toContain(
    "Fictional QA backup draft",
  );
  const summaryPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export readable summary" }).click();
  const summaryDownload = await summaryPromise,
    summary = await readFile((await summaryDownload.path())!, "utf8");
  expect(summary).toContain("HLS-PILOT-1.1/KNO-01");
  expect(summary).toContain("Fictional QA backup draft");
  await page
    .getByRole("button", { name: "Erase personal history", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Confirm erase" }),
  ).toBeDisabled();
  await page.getByLabel("I understand there is no automatic undo.").check();
  await page
    .getByLabel("Type ERASE PERSONAL to confirm")
    .fill("ERASE PERSONAL");
  await page.getByRole("button", { name: "Confirm erase" }).click();
  await expect(page.locator(".data-overview")).toContainText(
    "0 goals · 0 activity records",
  );
  await chooseFile(page, '{"wrong":"format"}', "invalid.json");
  await expect(
    page.getByRole("alert").filter({ hasText: "not a compatible HLS backup" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".data-overview")).toContainText(
    "0 goals · 0 activity records",
  );
  await chooseFile(page, json);
  await expect(
    page.getByRole("heading", { name: "Preview restore—nothing changed yet" }),
  ).toBeVisible();
  await expect(page.locator(".data-overview")).toContainText(
    "0 goals · 0 activity records",
  );
  await page.getByRole("button", { name: "Cancel restore" }).click();
  await expect(page.locator(".data-overview")).toContainText(
    "0 goals · 0 activity records",
  );
  await chooseFile(page, json);
  await confirmRestore(page, "personal");
  await expect(page.locator(".data-overview")).toContainText(
    "1 goals · 1 activity records",
  );
  await route(page, `/attempts/${attemptId}`);
  await expect(
    page.getByLabel("Response or output", { exact: false }),
  ).toHaveValue("Fictional QA backup draft: separate the fee.");
  await page.reload();
  await ready(page);
  await expect(
    page.getByLabel("Response or output", { exact: false }),
  ).toHaveValue("Fictional QA backup draft: separate the fee.");
});

test("sample restore never overwrites personal history", async ({ page }) => {
  const goalId = await createGoalUI(page, {
    outcome: "Fictional QA personal lane, not a real personal goal",
  });
  await route(page, "/data");
  const sample = JSON.stringify(makeBackup(buildWalkthroughCases().N03));
  await chooseFile(page, sample);
  await expect(page.getByRole("dialog")).toContainText("SAMPLE history only");
  await confirmRestore(page, "sample");
  await expect(page.locator(".sample-banner")).toBeVisible();
  await page
    .getByRole("button", { name: "Back to my space", exact: true })
    .click();
  await ready(page);
  await route(page, `/goals/${goalId}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Fictional QA personal lane, not a real personal goal",
  );
});

test("forged/ineligible restore is rejected without changing the current history", async ({
  page,
}) => {
  await createGoalUI(page);
  await route(page, "/data");
  const bad = makeBackup(buildWalkthroughCases().N02);
  bad.history.attempts[1].reviews[0].band = "Functional";
  await chooseFile(page, JSON.stringify(bad));
  await expect(
    page.getByRole("alert").filter({ hasText: "ineligible evidence" }),
  ).toBeVisible();
  await expect(page.locator(".data-overview")).toContainText(
    "1 goals · 0 activity records",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("IndexedDB survives closing and reopening Chromium with the same browser profile", async ({}, testInfo) => {
  const profile = testInfo.outputPath("persistent-browser-profile");
  let context = await chromium.launchPersistentContext(profile, {
    headless: true,
    baseURL: "http://127.0.0.1:4173",
  });
  let page = context.pages()[0] ?? (await context.newPage());
  const id = await start(page, "KNO-01", "P");
  await page
    .getByLabel("Response or output", { exact: false })
    .fill("Fictional QA: retained across an actual browser restart.");
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
  await context.close();
  context = await chromium.launchPersistentContext(profile, {
    headless: true,
    baseURL: "http://127.0.0.1:4173",
  });
  try {
    page = context.pages()[0] ?? (await context.newPage());
    await open(page, `/attempts/${id}`);
    await expect(
      page.getByLabel("Response or output", { exact: false }),
    ).toHaveValue("Fictional QA: retained across an actual browser restart.");
  } finally {
    await context.close();
  }
});

test("a second tab is read-only while the first is the editor", async ({
  page,
  context,
}) => {
  await open(page);
  const second = await context.newPage();
  await second.goto("/#/goals/new");
  await expect(
    second.getByText("Another HLS tab is editing", { exact: true }),
  ).toBeVisible();
  await expect(
    second.getByLabel("What would you like to work toward?", { exact: true }),
  ).toBeDisabled();
  await page.close();
  await second.reload();
  await ready(second);
  await expect(
    second.getByLabel("What would you like to work toward?", { exact: true }),
  ).toBeEnabled();
});

test("observed application interactions send no progress over HTTP and request no external assets", async ({
  page,
  context,
}, testInfo) => {
  const initial: { url: string; method: string }[] = [];
  context.on("request", (request) =>
    initial.push({ url: request.url(), method: request.method() }),
  );
  const response = await page.goto("/");
  await ready(page);
  await page.waitForLoadState("networkidle");
  expect(response?.headers()["content-security-policy"]).toContain(
    "connect-src 'none'",
  );
  expect(
    initial.every(
      (request) =>
        request.url.startsWith("http://127.0.0.1:4173/") &&
        request.method === "GET",
    ),
  ).toBe(true);
  const afterLoad: { url: string; method: string }[] = [];
  context.on("request", (request) => {
    if (/^https?:/.test(request.url()))
      afterLoad.push({ url: request.url(), method: request.method() });
  });
  await route(page, "/goals/new?cap=KNO-01");
  await page
    .getByLabel("What would you like to work toward?", { exact: true })
    .fill("HLS-FICTIONAL-NETWORK-CHECK");
  await page
    .getByLabel("What would make this useful to you?", { exact: true })
    .fill("Fictional QA: no progress requests from UI activity.");
  await page.getByRole("button", { name: "Create my goal" }).click();
  await expect(
    page.getByRole("heading", { name: "Your development loop" }),
  ).toBeVisible();
  const goalId = new URL(page.url()).hash.split("/goals/")[1];
  await page.getByRole("link", { name: "Try check A", exact: true }).click();
  await page.getByRole("button", { name: "Begin this check" }).click();
  await preserve(
    page,
    "Fictional QA: 150 minus 15 plus 12 = 147; 13 remain. Checked.",
  );
  await saveSelfCheck(page, { band: "Functional" });
  await route(page, `/goals/${goalId}/review`);
  await page
    .getByLabel("What helped, changed, or did not help?", { exact: false })
    .fill("Fictional QA network observation during goal review.");
  await page
    .getByLabel("What would you like to do next?")
    .selectOption("pause");
  await page.getByRole("button", { name: "Save my review" }).click();
  await route(page, "/data");
  const { json } = await jsonDownload(page);
  await chooseFile(page, json);
  await confirmRestore(page, "personal");
  await page.waitForLoadState("networkidle");
  expect(afterLoad).toEqual([]);
  const report = {
    tested:
      "Production build on local static server; Chromium; fictional QA data only.",
    initialAssetRequests: initial.slice(0),
    interactionHttpRequests: afterLoad,
    observation:
      "No HTTP requests during goal creation, draft entry, preservation, self-check, goal review, export, and local restore.",
  };
  await testInfo.attach("network-observation", {
    body: JSON.stringify(report, null, 2),
    contentType: "application/json",
  });
  const post = await page.request.post("/", {
    data: "Fictional static-server method probe; not progress data.",
  });
  expect(post.status()).toBe(405);
});

async function tabTo(page: Page, target: Locator, max = 45) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((element) => element === document.activeElement))
      return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Target was not reachable by keyboard tab navigation.");
}

test("keyboard-only goal creation, visible focus, and native dialog focus/escape", async ({
  page,
}) => {
  await open(page);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to main content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  const create = page.getByRole("link", {
    name: "Choose an outcome",
    exact: true,
  });
  await tabTo(page, create);
  await page.keyboard.press("Enter");
  const outcome = page.getByLabel("What would you like to work toward?", {
    exact: true,
  });
  await tabTo(page, outcome);
  await page.keyboard.type("Fictional QA keyboard goal");
  await page.keyboard.press("Tab");
  await expect(
    page.getByLabel("What would make this useful to you?", { exact: true }),
  ).toBeFocused();
  await page.keyboard.type("Fictional QA: use a keyboard-accessible flow.");
  const button = page.getByRole("button", { name: "Create my goal" });
  await tabTo(page, button);
  const outline = await button.evaluate(
    (element) => getComputedStyle(element).outlineStyle,
  );
  expect(outline).not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Fictional QA keyboard goal",
  );
  await route(page, "/data");
  const erase = page.getByRole("button", {
    name: "Erase personal history",
    exact: true,
  });
  await tabTo(page, erase);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(() => !!document.activeElement?.closest("dialog")),
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".data-overview")).toContainText("1 goals");
});

test("phone-sized layout supports a complete practice flow without horizontal page overflow", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("today-phone.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await expect(
    page
      .getByRole("complementary", { name: "Main navigation" })
      .getByRole("link", { name: "My goals", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Toggle navigation" }),
  ).toHaveAttribute("aria-expanded", "false");
  await createGoalUI(page, { route: "P" });
  await page
    .getByRole("link", { name: "Begin with practice", exact: true })
    .click();
  await page.getByRole("button", { name: "Begin practice" }).click();
  await preserve(page, "Fictional mobile QA: 80 − 20 + 8 = 68; 2 remain.");
  await saveSelfCheck(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("practice-phone.png"),
    fullPage: true,
  });
});

test("text can be enlarged to 200% with no page-wide horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "30px";
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await route(page, "/goals/new");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByLabel("What would you like to work toward?", { exact: true }),
  ).toBeVisible();
});

test("axe automated checks on desktop core screens and the erase dialog", async ({
  page,
}, testInfo) => {
  const snapshots: { screen: string; violations: unknown[] }[] = [];
  async function scan(screen: string) {
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    snapshots.push({ screen, violations: result.violations });
    expect(
      result.violations,
      `${screen}: ${JSON.stringify(result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target) })))}`,
    ).toEqual([]);
  }
  await open(page);
  await scan("Today");
  await page.screenshot({
    path: testInfo.outputPath("today-desktop.png"),
    fullPage: true,
  });
  await route(page, "/explore");
  await scan("Catalogue");
  await route(page, "/goals/new");
  await scan("Goal editor");
  await start(page);
  await scan("Task workspace");
  await preserve(
    page,
    "Fictional accessibility QA: 150 − 15 + 12 = 147; 13 remain. Checked.",
  );
  await scan("Self-check");
  await route(page, "/data");
  await scan("Local data");
  await page
    .getByRole("button", { name: "Erase personal history", exact: true })
    .click();
  await scan("Erase confirmation dialog");
  await testInfo.attach("axe-observations", {
    body: JSON.stringify(snapshots, null, 2),
    contentType: "application/json",
  });
});

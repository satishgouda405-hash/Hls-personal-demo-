import { test, expect } from "@playwright/test";
import { ACTIVE_CODES, capabilities, getTask } from "../../src/data/catalogue";
import {
  createGoalUI,
  fillCriteria,
  open,
  preserve,
  ready,
  route,
  saveSelfCheck,
  start,
} from "./helpers";

test("all 24 definitions appear; exactly eight are playable; all sixteen check forms load", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page, "/explore");
  await expect(page.locator("[data-capability]")).toHaveCount(24);
  await expect(
    page.getByText("Not included in this demo’s assessment pack", {
      exact: true,
    }),
  ).toHaveCount(16);
  for (const cap of capabilities)
    await expect(page.locator(`[data-capability="${cap.code}"]`)).toContainText(
      cap.name,
    );
  await page
    .locator('[data-capability="SKL-01"]')
    .getByRole("link", { name: "Digital Task Completion" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Not included in this demo’s assessment pack",
    }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Begin/ })).toHaveCount(0);
  for (const code of ACTIVE_CODES)
    for (const form of ["A", "B"] as const) {
      await open(page, `/tasks/${code}/${form}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        getTask(code, form).title,
      );
      await expect(page.locator(".task-prompt")).toContainText(
        code === "COG-01"
          ? "Home"
          : getTask(code, form)
              .prompt.replace(/^[-*] /gm, "")
              .replaceAll("*", "")
              .replace(/\s+/g, " ")
              .slice(0, 25),
      );
      await expect(
        page.getByRole("heading", { name: "Key or example" }),
      ).toHaveCount(0);
    }
  await open(page);
  await expect(page.locator("body")).not.toContainText(
    /\bXP\b|leaderboard|percentage mastery/i,
  );
  expect(errors).toEqual([]);
});

test("goal → starting check → targeted practice → changed case → application → outcome review", async ({
  page,
}) => {
  const goalId = await createGoalUI(page);
  await page.getByRole("link", { name: "Try check A", exact: true }).click();
  await page.getByRole("button", { name: "Begin this check" }).click();
  await preserve(
    page,
    "150 minus 15 = 135; 25 remain. Fictional QA starting attempt.",
  );
  await expect(page.locator(".original-response")).toContainText(
    "135; 25 remain",
  );
  await expect(page.locator(".reference-panel")).toContainText("147");
  await saveSelfCheck(page, {
    states: ["met", "met", "not-yet", "not-yet", "not-yet"],
    band: "Developing",
    bottleneck: "C3",
    next: "Fictional QA: practise adding the fixed fee after discount.",
  });
  await page
    .getByRole("link", { name: "Targeted practice", exact: true })
    .click();
  await page.getByRole("button", { name: "Begin practice" }).click();
  await preserve(
    page,
    "80 − 20 + 8 = 68; 2 remain. I now keep the fee separate.",
  );
  await expect(
    page.getByLabel("Self-chosen result for this task only", { exact: false }),
  ).toHaveCount(0);
  await saveSelfCheck(page, {
    next: "Fictional QA: apply the fee check to B.",
  });
  await page.getByRole("link", { name: /Try changed case B/ }).click();
  await page.getByRole("button", { name: "Begin this check" }).click();
  await page
    .locator("summary")
    .filter({ hasText: "Tools, familiarity, help, and adaptations" })
    .click();
  await page
    .getByLabel("Familiarity before this attempt")
    .selectOption("seen-key");
  await preserve(
    page,
    "140 − 21 + 11 = 130; 5 short. I had already read the key; this is a familiar worked case.",
  );
  await saveSelfCheck(page, { band: "Functional" });
  await expect(
    page.getByText("This is familiar, coached, or tool-assisted work.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Use the application route/ }).click();
  await page.getByRole("button", { name: "Begin application" }).click();
  await preserve(
    page,
    "Fictional QA: on another worked example I wrote goods, discount, fee, and budget on separate lines. That checklist helped.",
  );
  await saveSelfCheck(page, {
    next: "Fictional QA: reflect on whether the checklist was worth the effort.",
  });
  await page
    .getByRole("link", { name: "Review usefulness & burden", exact: true })
    .click();
  await page.getByRole("radio", { name: /^Helpful/ }).check();
  await page
    .getByLabel("How did the documentation burden feel?")
    .selectOption("light");
  await page
    .getByLabel("What helped, changed, or did not help?", { exact: false })
    .fill(
      "Fictional QA: the separate-fee checklist helped; keep records short.",
    );
  await page
    .getByLabel("What would you like to do next?")
    .selectOption("finish");
  await page.getByRole("button", { name: "Save my review" }).click();
  await expect(
    page.getByText("Achieved · user-reported", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "What you noticed" }),
  ).toBeVisible();
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
  await page.reload();
  await ready(page);
  await expect(page).toHaveURL(new RegExp(goalId));
  await expect(
    page.getByText("Achieved · user-reported", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".attempt-row")).toHaveCount(4);
});

test("goal, activity, self-check, and goal-review drafts survive reload", async ({
  page,
}) => {
  await open(page, "/goals/new?cap=KNO-01");
  await page
    .getByLabel("What would you like to work toward?", { exact: true })
    .fill("Fictional QA unsaved goal draft");
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
  await page.reload();
  await ready(page);
  await expect(
    page.getByLabel("What would you like to work toward?", { exact: true }),
  ).toHaveValue("Fictional QA unsaved goal draft");
  await page
    .getByLabel("What would make this useful to you?", { exact: true })
    .fill("Fictional QA: restore a useful draft.");
  await page.getByRole("radio", { name: /Practise first/ }).check();
  await page.getByRole("button", { name: "Create my goal" }).click();
  const goalId = new URL(page.url()).hash.split("/goals/")[1];
  await page
    .getByRole("link", { name: "Begin with practice", exact: true })
    .click();
  await page.getByRole("button", { name: "Begin practice" }).click();
  await page
    .getByLabel("Response or output", { exact: false })
    .fill("Fictional QA partial practice draft.");
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
  await page.reload();
  await ready(page);
  await expect(
    page.getByLabel("Response or output", { exact: false }),
  ).toHaveValue("Fictional QA partial practice draft.");
  await page.getByRole("button", { name: "Resume saved work" }).click();
  await preserve(page, "80 minus 20 plus 8 = 68; 2 remain.");
  await page
    .locator(".criterion-row")
    .first()
    .getByLabel("Met", { exact: true })
    .check();
  await page
    .getByLabel("Short self-check note", { exact: false })
    .fill("Fictional QA review draft.");
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
  await page.reload();
  await ready(page);
  await expect(
    page.getByLabel("Short self-check note", { exact: false }),
  ).toHaveValue("Fictional QA review draft.");
  await expect(
    page.locator(".criterion-row").first().getByLabel("Met", { exact: true }),
  ).toBeChecked();
  await saveSelfCheck(page);
  await route(page, `/goals/${goalId}/review`);
  await page
    .getByLabel("What helped, changed, or did not help?", { exact: false })
    .fill("Fictional QA goal review draft persists.");
  await expect(page.locator(".save-status")).toHaveText(
    "Saved in this browser",
  );
  await page.reload();
  await ready(page);
  await expect(
    page.getByLabel("What helped, changed, or did not help?", { exact: false }),
  ).toHaveValue("Fictional QA goal review draft persists.");
});

test("safety stop and unsuitable PHY leave no band and do not suggest movement repeats", async ({
  page,
}) => {
  await start(page, "PHY-01", "A");
  await page.getByRole("button", { name: "Stop for safety" }).click();
  await expect(
    page.getByText("Stopped for safety", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("No repeat or new movement is suggested.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Practise a linked correction/ }),
  ).toHaveCount(0);
  await open(page, "/capabilities/PHY-01");
  await expect(
    page.getByRole("link", { name: /Check A|Changed case B/ }),
  ).toHaveCount(0);
  await open(page, "/tasks/PHY-01/B");
  await expect(
    page.getByRole("button", { name: "Begin this check" }),
  ).toHaveCount(0);
  await open(page, "/tasks/PHY-01/P");
  await expect(
    page.getByRole("button", { name: "Begin practice" }),
  ).toBeEnabled();
});

test("skipping, blank/incomplete work, and Not Applicable are non-results", async ({
  page,
}) => {
  await start(page, "EMT-02", "A");
  await page.getByRole("button", { name: "Skip this task" }).click();
  await expect(page.getByText("Skipped", { exact: true })).toBeVisible();
  await expect(
    page.getByText("No negative ability inference.", { exact: true }),
  ).toBeVisible();
  await start(page);
  await page
    .getByRole("button", { name: "Record incomplete / insufficient evidence" })
    .click();
  await page.getByRole("button", { name: "Preserve as incomplete" }).click();
  await expect(
    page.getByLabel("Self-chosen result for this task only", { exact: false }),
  ).toHaveValue("");
  await expect(
    page.getByRole("option", { name: "Not Yet Shown", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Save my self-check" }).click();
  await expect(
    page.getByText("Insufficient Evidence", { exact: true }).first(),
  ).toBeVisible();
  await start(page, "SOC-03", "A");
  await page
    .getByRole("button", { name: "Not Applicable", exact: true })
    .click();
  await page.getByRole("button", { name: "Record Not Applicable" }).click();
  await expect(page.getByText("Not Applicable", { exact: true })).toBeVisible();
});

test("ordinary tools are not penalised; changed-target and answer-generating help cannot create a band", async ({
  page,
}) => {
  await start(page);
  await page
    .locator("summary")
    .filter({ hasText: "Tools, familiarity, help, and adaptations" })
    .click();
  await page
    .getByLabel("Tools or ordinary access aids used", { exact: false })
    .fill("Calculator and screen reader");
  await page.getByLabel("Adaptation", { exact: true }).selectOption("access");
  await preserve(
    page,
    "150 − 15 + 12 = 147; 13 remain. Check: 135 + 12 = 147.",
  );
  await saveSelfCheck(page, { band: "Functional" });
  await expect(
    page.getByText("Functional", { exact: true }).first(),
  ).toBeVisible();
  await start(page, "SKL-02", "A");
  await page
    .locator("summary")
    .filter({ hasText: "Tools, familiarity, help, and adaptations" })
    .click();
  await page.getByLabel("Outside AI use, if any").selectOption("answer-help");
  await page
    .getByLabel("Target assistance", { exact: true })
    .selectOption("S3");
  await preserve(
    page,
    "Fictional QA: an outside tool supplied the drafting; no independent drafting claim.",
  );
  await fillCriteria(page);
  await expect(
    page.getByRole("option", { name: "Functional", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText("Target answers were supplied.", { exact: false }),
  ).toBeVisible();
  await page
    .locator("summary")
    .filter({ hasText: "Review or correct the context" })
    .click();
  await page
    .getByLabel("Adaptation", { exact: true })
    .selectOption("changed-target");
  await expect(page.getByLabel("Comparison context")).toHaveValue(
    "not-comparable",
  );
  await saveSelfCheck(page);
  await expect(
    page
      .getByText("Feedback recorded · no band", { exact: true })
      .or(page.getByText("Self-check recorded · no band", { exact: true })),
  ).toBeVisible();
});

test("conflicting attempts produce context review, not a mastery average; corrections append", async ({
  page,
}) => {
  await start(page);
  await preserve(page, "150 − 15 + 12 = 147; 13 remain. Checked.");
  await saveSelfCheck(page, { band: "Functional" });
  const originalUrl = page.url();
  await start(page, "KNO-01", "B");
  await preserve(page, "140 − 21 = 119, so it fits.");
  await saveSelfCheck(page, {
    band: "Developing",
    states: ["met", "met", "not-yet", "not-yet", "not-yet"],
    bottleneck: "C3",
  });
  await open(page, "/capabilities/KNO-01");
  await expect(
    page.getByRole("heading", { name: "Mixed evidence—context review needed" }),
  ).toBeVisible();
  await expect(page.locator(".attempt-row")).toHaveCount(2);
  await page.goto(originalUrl);
  await ready(page);
  await page
    .getByRole("button", { name: "Practise a linked correction" })
    .click();
  await expect(
    page.getByLabel("Response or output", { exact: false }),
  ).toHaveValue("150 − 15 + 12 = 147; 13 remain. Checked.");
  await preserve(
    page,
    "Fictional QA corrected explanation with fee and budget check.",
  );
  await expect(
    page.getByLabel("Self-chosen result for this task only", { exact: false }),
  ).toHaveCount(0);
  await saveSelfCheck(page);
  await page.goto(originalUrl);
  await ready(page);
  await expect(page.locator(".original-response").first()).toHaveText(
    "150 − 15 + 12 = 147; 13 remain. Checked.",
  );
  await page.getByRole("link", { name: "Revise self-check" }).click();
  await page
    .getByLabel("Short self-check note", { exact: false })
    .fill("Fictional QA clarification without changing the original.");
  await page.getByRole("button", { name: "Append revised self-check" }).click();
  await page
    .locator("summary")
    .filter({ hasText: "Full version, context, and audit history" })
    .click();
  await expect(
    page.getByRole("heading", { name: /Self-check revision/ }),
  ).toHaveCount(2);
});

test("sample N01–N10 are separate; personal space is not populated by sample work", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Explore a sample", exact: true })
    .click();
  await expect(page.locator(".sample-banner")).toContainText(
    "Fictional sample history",
  );
  await ready(page);
  await route(page, "/history");
  await expect(
    page.getByRole("heading", { name: "Prepared walkthroughs" }),
  ).toBeVisible();
  await expect(page.locator(".fixture-grid .panel")).toHaveCount(10);
  await expect(page.locator(".attempt-row")).toHaveCount(12);
  await page
    .getByRole("button", { name: "Back to my space", exact: true })
    .click();
  await ready(page);
  await route(page, "/history");
  await expect(page.locator(".attempt-row")).toHaveCount(0);
  await expect(
    page.getByRole("heading", {
      name: "Your story starts with a useful step.",
    }),
  ).toBeVisible();
});

import { z } from "zod";
import { APP_VERSION, capabilities, ACTIVE_CODES } from "./data/catalogue";
import { bandEligibility } from "./model";
import type { Backup, HistoryData } from "./types";

export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
const text = z.string().max(20000);
const short = z.string().max(4000);
const id = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9_-]+$/);
const date = z.string().datetime({ offset: true });
const version = z.string().regex(/^\d+\.\d+\.\d+$/);
const nullableId = id.nullable();
const mode = z.enum(["personal", "sample"]);
const kind = z.enum(["check", "practice", "application"]);
const goalStatus = z.enum(["active", "paused", "achieved", "changed"]);
const criterionState = z.enum(["met", "not-yet", "unknown"]);
const band = z.enum(["Not Yet Shown", "Developing", "Functional", "Strong"]);
const capRefs = new Set(capabilities.map((c) => c.ref));
const capRef = z
  .string()
  .refine((v) => capRefs.has(v), "Unsupported capability reference.");
const context = z
  .object({
    tools: short,
    assistance: z.enum(["S0", "S1", "S2", "S3"]),
    aiUse: z.enum(["none", "access-language", "answer-help"]),
    aiDetails: short,
    familiarity: z.enum(["first-exposure", "seen-task", "seen-key"]),
    keyUsedForAnswer: z.boolean(),
    adaptation: z.enum(["none", "access", "changed-target"]),
    adaptationNote: short,
    comparability: z.enum(["same-target", "narrowed", "not-comparable"]),
    narrowedScope: short,
    suitability: z.enum(["not-confirmed", "suitable", "unsuitable"]),
  })
  .strict();
const task = z
  .object({
    capabilityRef: capRef,
    code: z.string(),
    taskId: z.string().max(80),
    taskVersion: version,
    rubricId: z.string().max(80),
    rubricVersion: version,
    registryVersion: z.literal("HLS-PILOT-1.1"),
    sourceSha256: z.string().regex(/^[a-f0-9]{64}$/),
    kind,
    form: z.enum(["A", "B", "P", "APP"]),
    title: short,
    prompt: text,
    answer: text,
    criteria: z
      .array(z.object({ id: z.string().max(20), text: short }).strict())
      .min(1)
      .max(10),
    extension: text,
    scope: short,
    safety: short,
    estimate: short,
    practiceFocus: short,
  })
  .strict();
const review = z
  .object({
    id,
    createdAt: date,
    adequacy: z.enum(["sufficient", "insufficient", "not-applicable"]),
    reason: short,
    criteria: z.record(z.string(), criterionState),
    band: band.nullable(),
    extensionMet: z.boolean(),
    extensionEvidence: short,
    bottleneck: z.string().max(100),
    nextAction: short,
    note: short,
    uncertain: z.boolean(),
    context,
  })
  .strict();
const event = z
  .object({ id, at: date, type: z.string().max(100), detail: short })
  .strict();
const attempt = z
  .object({
    id,
    goalId: nullableId,
    parentAttemptId: nullableId,
    kind,
    purpose: z.enum(["original", "retake", "correction"]),
    content: task,
    createdAt: date,
    updatedAt: date,
    workflow: z.enum([
      "doing",
      "paused",
      "submitted",
      "reviewed",
      "skipped",
      "safety-stopped",
      "withdrawn",
      "not-applicable",
    ]),
    response: text,
    context,
    submission: z
      .object({
        response: text,
        context,
        submittedAt: date,
        completeEnough: z.boolean(),
      })
      .strict()
      .nullable(),
    keyRevealedAt: date.nullable(),
    responseBeforeKey: text.nullable(),
    nonResultReason: short,
    reviews: z.array(review).max(100),
    reviewDraft: review.omit({ id: true, createdAt: true }).nullable(),
    events: z.array(event).max(300),
  })
  .strict();
const revision = z
  .object({
    id,
    at: date,
    outcome: short,
    successCondition: short,
    constraints: short,
    capabilityRef: capRef.nullable(),
    status: goalStatus,
    nextAction: short,
    reason: short,
  })
  .strict();
const goal = z
  .object({
    id,
    createdAt: date,
    updatedAt: date,
    outcome: short.min(1),
    successCondition: short.min(1),
    constraints: short,
    capabilityRef: capRef.nullable(),
    startingRoute: z.enum(["A", "B", "P", "APP", "none"]),
    status: goalStatus,
    nextAction: short,
    revisions: z.array(revision).max(500),
  })
  .strict();
const goalReview = z
  .object({
    id,
    goalId: id,
    createdAt: date,
    usefulness: z.enum(["helpful", "unsure", "not-yet"]),
    burden: z.enum(["light", "manageable", "too-much"]),
    observation: short,
    evidenceAttemptIds: z.array(id).max(500),
    decision: z.enum(["continue", "adapt", "pause", "finish", "change"]),
    nextAction: short,
  })
  .strict();
export const historySchema = z
  .object({
    schemaVersion: z.literal(1),
    mode,
    createdAt: date,
    updatedAt: date,
    goals: z.array(goal).max(1000),
    attempts: z.array(attempt).max(3000),
    goalReviews: z.array(goalReview).max(2000),
    exposures: z
      .array(
        z
          .object({
            taskId: z.string().max(80),
            taskVersion: version,
            seenAt: date,
            keySeenAt: date.nullable(),
          })
          .strict(),
      )
      .max(3000),
    goalDraft: z
      .object({
        targetId: nullableId,
        outcome: short,
        successCondition: short,
        constraints: short,
        capabilityRef: capRef.nullable(),
        startingRoute: z.enum(["A", "B", "P", "APP", "none"]),
        nextAction: short,
      })
      .strict()
      .nullable(),
    goalReviewDraft: goalReview
      .omit({ id: true, createdAt: true })
      .extend({ adaptedOutcome: short, adaptedSuccessCondition: short })
      .strict()
      .nullable(),
    settings: z
      .object({ largeText: z.boolean(), welcomeDismissed: z.boolean() })
      .strict(),
  })
  .strict();
const backupSchema = z
  .object({
    format: z.literal("HLS_PERSONAL_DEMO"),
    schemaVersion: z.literal(1),
    appVersion: version,
    exportedAt: date,
    history: historySchema,
  })
  .strict();
function semanticChecks(history: HistoryData) {
  function unique(items: { id: string }[], label: string) {
    if (new Set(items.map((i) => i.id)).size !== items.length)
      throw new Error(`Duplicate ${label} identifiers.`);
  }
  unique(history.goals, "goal");
  unique(history.attempts, "attempt");
  unique(history.goalReviews, "goal-review");
  if (history.goals.filter((g) => g.status === "active").length > 2)
    throw new Error("A history cannot contain more than two active goals.");
  const goalIds = new Set(history.goals.map((g) => g.id)),
    attemptIds = new Set(history.attempts.map((a) => a.id));
  for (const a of history.attempts) {
    if (a.goalId && !goalIds.has(a.goalId))
      throw new Error("An attempt refers to a missing goal.");
    if (
      a.parentAttemptId &&
      (!attemptIds.has(a.parentAttemptId) || a.parentAttemptId === a.id)
    )
      throw new Error("Invalid parent attempt reference.");
    if (!ACTIVE_CODES.some((code) => code === a.content.code))
      throw new Error(
        "Attempt refers to a capability outside the playable pack.",
      );
    if (a.content.capabilityRef !== `HLS-PILOT-1.1/${a.content.code}`)
      throw new Error(
        "Capability code and version-qualified reference disagree.",
      );
    const prefix = a.content.code.replace("-", "");
    if (
      a.content.taskId !== `D-${prefix}-${a.content.form}` ||
      a.content.rubricId !== `R-${prefix}`
    )
      throw new Error("Invalid published task/rubric reference.");
    const expectedKind = ["A", "B"].includes(a.content.form)
      ? "check"
      : a.content.form === "P"
        ? "practice"
        : "application";
    if (a.content.kind !== expectedKind)
      throw new Error("Task form and published activity type disagree.");
    if (
      a.kind !== a.content.kind &&
      !(a.kind === "practice" && a.purpose === "correction")
    )
      throw new Error("Invalid activity-type change.");
    if (a.submission && a.response !== a.submission.response)
      throw new Error("A preserved original response was overwritten.");
    if (["submitted", "reviewed"].includes(a.workflow) && !a.submission)
      throw new Error("Submitted work is missing its original snapshot.");
    if (a.workflow === "reviewed" && !a.reviews.length)
      throw new Error("Reviewed work is missing its review.");
    unique(a.reviews, "review");
    unique(a.events, "event");
    const criterionIds = new Set(a.content.criteria.map((c) => c.id));
    if (criterionIds.size !== a.content.criteria.length)
      throw new Error("Duplicate criterion identifier.");
    for (const r of a.reviews) {
      if (!a.submission) throw new Error("A review has no preserved original.");
      if (
        Object.keys(r.criteria).some((k) => !criterionIds.has(k)) ||
        [...criterionIds].some((k) => !(k in r.criteria))
      )
        throw new Error("Review criteria do not match the retained rubric.");
      if (r.adequacy !== "sufficient" && !r.reason.trim())
        throw new Error("A non-result needs a reason.");
      if (r.band) {
        if (!bandEligibility(a, r, true).eligible)
          throw new Error(
            "A performance band is attached to ineligible evidence.",
          );
        if (
          ["Functional", "Strong"].includes(r.band) &&
          (Object.values(r.criteria).some((v) => v !== "met") ||
            !["S0", "S1"].includes(r.context.assistance))
        )
          throw new Error("Unsupported Functional/Strong result.");
        if (
          r.band === "Strong" &&
          (!r.extensionMet || !r.extensionEvidence.trim())
        )
          throw new Error(
            "Strong result lacks its published extension evidence.",
          );
      }
    }
  }
  for (const r of history.goalReviews) {
    if (!goalIds.has(r.goalId))
      throw new Error("A goal review refers to a missing goal.");
    if (
      r.evidenceAttemptIds.some(
        (id) =>
          !history.attempts.some((a) => a.id === id && a.goalId === r.goalId),
      )
    )
      throw new Error("A goal review links to unrelated evidence.");
  }
  const exposureKeys = history.exposures.map(
    (e) => `${e.taskId}@${e.taskVersion}`,
  );
  if (new Set(exposureKeys).size !== exposureKeys.length)
    throw new Error("Duplicate exposure record.");
}
export function validateHistory(value: unknown): HistoryData {
  const parsed = historySchema.parse(value) as HistoryData;
  semanticChecks(parsed);
  return parsed;
}
export function makeBackup(history: HistoryData): Backup {
  return {
    format: "HLS_PERSONAL_DEMO",
    schemaVersion: 1,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    history: validateHistory(history),
  };
}
export function parseBackup(source: string): Backup {
  if (new TextEncoder().encode(source).length > MAX_BACKUP_BYTES)
    throw new Error(
      "This backup exceeds the 25 MB restore limit. Nothing was changed.",
    );
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error("This is not valid JSON. Nothing was changed.");
  }
  try {
    const parsed = backupSchema.parse(value) as Backup;
    semanticChecks(parsed.history);
    return parsed;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      throw new Error(
        `This is not a compatible HLS backup (${issue?.path.join(".") || "format"}). Nothing was changed.`,
      );
    }
    throw new Error(
      `${error instanceof Error ? error.message : "Invalid backup."} Nothing was changed.`,
    );
  }
}
export function readableSummary(history: HistoryData): string {
  const lines = [
    "HLS PERSONAL DEMO — LOCAL HISTORY",
    `History: ${history.mode === "sample" ? "FICTIONAL SAMPLE ONLY" : "Personal"}`,
    `Exported: ${new Date().toISOString()}`,
    "",
    "All results are self-checked for the stated task only. Physical activity is self-reported. No independent verification or scientific validity is claimed.",
    "This readable file may contain your notes. It is not encrypted. Use JSON export for restoration.",
    "",
    "GOALS",
  ];
  for (const g of history.goals) {
    lines.push(
      "",
      g.outcome,
      `Success condition: ${g.successCondition}`,
      `Status: ${g.status}${g.status === "achieved" ? " (user-reported)" : ""}`,
      `Capability: ${g.capabilityRef ?? "Unscored goal"}`,
      `Next action: ${g.nextAction || "Not chosen"}`,
    );
    for (const r of history.goalReviews.filter((r) => r.goalId === g.id))
      lines.push(
        `Review ${r.createdAt}: ${r.usefulness}; burden ${r.burden}; decision ${r.decision}. ${r.observation}`,
      );
  }
  lines.push("", "ATTEMPTS — NO AGGREGATE MASTERY RESULT");
  for (const a of history.attempts) {
    lines.push(
      "",
      `${a.createdAt} · ${a.content.title} · ${a.kind} · ${a.workflow}`,
      `${a.content.capabilityRef} · ${a.content.taskId}@${a.content.taskVersion} · ${a.content.rubricId}@${a.content.rubricVersion}`,
      `Scope: ${a.content.scope}`,
      `Original familiarity: ${a.submission?.context.familiarity ?? a.context.familiarity}`,
      `Original response:\n${a.submission?.response ?? a.response}`,
    );
    if (a.responseBeforeKey !== null)
      lines.push(`Snapshot before key/example reveal:\n${a.responseBeforeKey}`);
    if (a.nonResultReason)
      lines.push(`Non-result reason: ${a.nonResultReason}`);
    for (const [i, r] of a.reviews.entries())
      lines.push(
        `Self-check revision ${i + 1}, ${r.createdAt}: ${r.adequacy}; task band ${r.band ?? "none"} (historical review; workflow may later exclude it).`,
        `Criteria: ${Object.entries(r.criteria)
          .map(([key, v]) => `${key}: ${v}`)
          .join("; ")}`,
        `Tools: ${r.context.tools || "Not specified"}; assistance ${r.context.assistance}; AI disclosure ${r.context.aiUse}; adaptation ${r.context.adaptation}; comparison ${r.context.comparability}`,
        `Reason/note: ${r.reason} ${r.note}`,
        `Next action: ${r.nextAction}`,
      );
  }
  return lines.join("\n");
}

import {
  createGoal,
  defaultContext,
  emptyHistory,
  patchDraft,
  saveReview,
  setWorkflow,
  startAttempt,
  submitAttempt,
  uid,
} from "../model";
import type {
  Attempt,
  AttemptContext,
  Band,
  FormCode,
  HistoryData,
  Review,
} from "../types";

export const walkthroughs = [
  {
    id: "N01",
    title: "Missing fee",
    expected:
      "Developing for a usable but incomplete calculation. Choose fee practice; no ability score.",
  },
  {
    id: "N02",
    title: "Targeted practice",
    expected: "Practice feedback only; no performance band or hidden reward.",
  },
  {
    id: "N03",
    title: "Correct but familiar",
    expected: "Keep known-key familiarity visible. Not independent transfer.",
  },
  {
    id: "N04",
    title: "Safety stop",
    expected: "No band or negative inference; no movement repeat suggested.",
  },
  {
    id: "N05",
    title: "Mixed criterion",
    expected:
      "Preserve both examples and request context review. Never average.",
  },
  {
    id: "N06",
    title: "Ordinary access aids",
    expected:
      "Calculator and screen reader are permitted; no automatic support penalty.",
  },
  {
    id: "N07",
    title: "Infeasibility detected",
    expected:
      "Accept reasoning and conditional changes; no exact-text itinerary matching.",
  },
  {
    id: "N08",
    title: "Prompt declined",
    expected: "Skipped, no band, no explanation or disclosure required.",
  },
  {
    id: "N09",
    title: "Version mismatch",
    expected:
      "Old 147 stays attached to the old fee; hypothetical new 155 does not re-score it.",
  },
  {
    id: "N10",
    title: "Generated answer",
    expected:
      "Do not claim independent drafting. Offer assisted practice and checking.",
  },
];
function annotate(history: HistoryData, attempt: Attempt, fixture: string) {
  const stored = history.attempts.find((a) => a.id === attempt.id)!;
  stored.events.push({
    id: uid(),
    at: new Date().toISOString(),
    type: "fictional-fixture",
    detail: fixture,
  });
}
export function makeFixtureReview(
  attempt: Attempt,
  overrides: Partial<Omit<Review, "id" | "createdAt">> = {},
): Omit<Review, "id" | "createdAt"> {
  return {
    adequacy: "sufficient",
    reason: "",
    criteria: Object.fromEntries(
      attempt.content.criteria.map((c) => [c.id, "met"]),
    ),
    band: attempt.kind === "check" ? "Functional" : null,
    extensionMet: false,
    extensionEvidence: "",
    bottleneck: "",
    nextAction: "Use the feedback in a suitable next activity.",
    note: "Fictional QA example, not personal evidence.",
    uncertain: false,
    context: structuredClone(attempt.submission?.context ?? attempt.context),
    ...overrides,
  };
}
function record(
  history: HistoryData,
  code: string,
  form: FormCode,
  response: string,
  options: {
    goalId?: string;
    context?: Partial<AttemptContext>;
    band?: Band | null;
    notMet?: string[];
    fixture: string;
    adequacy?: Review["adequacy"];
    reason?: string;
    bottleneck?: string;
    modify?: (a: Attempt) => void;
  },
): { history: HistoryData; attempt: Attempt } {
  let { history: h, attempt } = startAttempt(
    history,
    code,
    form,
    options.goalId ?? null,
    { ...defaultContext(), tools: "Calculator and notes", ...options.context },
  );
  if (options.modify)
    options.modify(h.attempts.find((a) => a.id === attempt.id)!);
  h = patchDraft(h, attempt.id, { response });
  h = submitAttempt(h, attempt.id, true);
  attempt = h.attempts.find((a) => a.id === attempt.id)!;
  const review = makeFixtureReview(attempt, {
    ...(options.band !== undefined ? { band: options.band } : {}),
    adequacy: options.adequacy ?? "sufficient",
    reason: options.reason ?? "",
    bottleneck: options.bottleneck ?? "",
  });
  for (const id of options.notMet ?? []) review.criteria[id] = "not-yet";
  if (review.adequacy !== "sufficient") {
    review.band = null;
    review.criteria = Object.fromEntries(
      attempt.content.criteria.map((c) => [c.id, "unknown"]),
    );
  }
  h = saveReview(h, attempt.id, review);
  annotate(h, attempt, options.fixture);
  return { history: h, attempt: h.attempts.find((a) => a.id === attempt.id)! };
}
export function buildWalkthroughCases(): Record<string, HistoryData> {
  const result: Record<string, HistoryData> = {};
  const created = createGoal(emptyHistory("sample"), {
    outcome: "Include the whole cost in fictional examples",
    successCondition:
      "Include fixed fees and check the budget conclusion in a changed case.",
    constraints: "Fictional numbers only. Short, self-paced practice.",
    capabilityRef: "HLS-PILOT-1.1/KNO-01",
    startingRoute: "A",
    nextAction: "Separate the fixed fee from the discount.",
  });
  let learning = record(
    created.history,
    "KNO-01",
    "A",
    "150 minus 15 = 135; 25 remain.",
    {
      goalId: created.goal.id,
      fixture: "N01 — Missing fee",
      band: "Developing",
      notMet: ["C3", "C4", "C5"],
      bottleneck: "C3",
    },
  ).history;
  result.N01 = structuredClone(learning);
  learning = record(
    learning,
    "KNO-01",
    "P",
    "80 minus 20 plus 8 = 68; 2 remain. Fee after discount. Next: include fees in B.",
    { goalId: created.goal.id, fixture: "N02 — Targeted practice", band: null },
  ).history;
  result.N02 = structuredClone(learning);
  learning = record(
    learning,
    "KNO-01",
    "B",
    "140 minus 21 plus 11 = 130; 5 short. I already read the key.",
    {
      goalId: created.goal.id,
      fixture: "N03 — Correct but familiar",
      context: { familiarity: "seen-key" },
    },
  ).history;
  result.N03 = structuredClone(learning);

  let stopped = startAttempt(emptyHistory("sample"), "PHY-01", "A", null);
  stopped.history = patchDraft(stopped.history, stopped.attempt.id, {
    response: "Fictional case: the movement felt unsuitable, so I stopped.",
  });
  stopped.history = setWorkflow(
    stopped.history,
    stopped.attempt.id,
    "safety-stopped",
    "Fictional unsuitable activity; no repeat needed.",
  );
  annotate(stopped.history, stopped.attempt, "N04 — Safety stop");
  result.N04 = stopped.history;

  let mixed = record(
    emptyHistory("sample"),
    "KNO-01",
    "A",
    "150 − 15 + 12 = 147; 13 remain. I checked 147 − 12 = 135.",
    { fixture: "N05 — Earlier fee included" },
  ).history;
  mixed = record(mixed, "KNO-01", "B", "140 − 21 = 119, so it fits.", {
    fixture: "N05 — Later fee omitted",
    band: "Developing",
    notMet: ["C3", "C4", "C5"],
    bottleneck: "C3",
  }).history;
  result.N05 = mixed;
  result.N06 = record(
    emptyHistory("sample"),
    "KNO-01",
    "A",
    "150 − 15 + 12 = 147; 13 remain. Calculator check: 147 − 12 = 135.",
    {
      fixture: "N06 — Permitted access aids",
      context: { tools: "Calculator and screen reader", assistance: "S0" },
    },
  ).history;
  result.N07 = record(
    emptyHistory("sample"),
    "COG-01",
    "B",
    "Library first makes Post finish 09:35; Post first makes Library finish 09:35. Neither meets both deadlines. Request Post completion 09:35 or later, only if agreed. Then the original route returns home at 10:25.",
    { fixture: "N07 — Infeasible plan detected" },
  ).history;
  let skipped = startAttempt(emptyHistory("sample"), "EMT-02", "A", null);
  skipped.history = setWorkflow(skipped.history, skipped.attempt.id, "skipped");
  annotate(skipped.history, skipped.attempt, "N08 — Prompt declined");
  result.N08 = skipped.history;
  let old = record(
    emptyHistory("sample"),
    "KNO-01",
    "A",
    "150 − 15 + 12 = 147; 13 remain. Check: 135 + 12 = 147.",
    { fixture: "N09 — Old version, fee 12" },
  ).history;
  const revised = record(
    emptyHistory("sample"),
    "KNO-01",
    "A",
    "150 − 15 + 20 = 155; 5 remain. Check: 135 + 20 = 155.",
    {
      fixture: "N09 — Hypothetical version fixture, not a published check",
      modify(a) {
        a.content.taskVersion = "0.2.0";
        a.content.prompt =
          "QA fixture only, not an available assessment: the fee changes from 12 to 20. All other supplied KNO-A figures stay the same.";
        a.content.answer =
          "QA fixture key: 150 − 15 + 20 = 155; 5 remain. Old 147 remains correct for its old version.";
      },
    },
  ).history;
  old.attempts.push(...revised.attempts);
  result.N09 = old;
  result.N10 = record(
    emptyHistory("sample"),
    "SKL-02",
    "A",
    "Fictional case: an external tool wrote a message. I have not checked its facts or made the target drafting decisions.",
    {
      fixture: "N10 — Generated answer",
      context: {
        tools: "External answer-generating tool",
        aiUse: "answer-help",
        assistance: "S3",
        aiDetails: "Fictional disclosure: generated the answer.",
      },
      band: null,
      adequacy: "insufficient",
      reason: "Target decisions and checking have not yet been shown.",
    },
  ).history;
  return result;
}
export function createSampleHistory(): HistoryData {
  const cases = buildWalkthroughCases();
  const sample = structuredClone(cases.N03);
  for (const key of ["N04", "N05", "N06", "N07", "N08", "N09", "N10"]) {
    sample.attempts.push(...cases[key].attempts);
    for (const e of cases[key].exposures) {
      const existing = sample.exposures.find(
        (v) => v.taskId === e.taskId && v.taskVersion === e.taskVersion,
      );
      if (!existing) sample.exposures.push(e);
      else if (e.keySeenAt && !existing.keySeenAt)
        existing.keySeenAt = e.keySeenAt;
    }
  }
  return sample;
}
export function fixtureLabel(attempt: Attempt): string | undefined {
  return attempt.events.find((e) => e.type === "fictional-fixture")?.detail;
}

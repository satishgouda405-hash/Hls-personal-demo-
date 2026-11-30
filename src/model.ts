import { capabilityByRef, getTask, REGISTRY } from "./data/catalogue";
import type {
  Attempt,
  AttemptContext,
  Band,
  FormCode,
  Goal,
  GoalReview,
  GoalStatus,
  HistoryData,
  HistoryMode,
  Review,
  TaskSnapshot,
  Workflow,
} from "./types";

export const now = () => new Date().toISOString();
export const uid = () => crypto.randomUUID();
export const bands: Band[] = [
  "Not Yet Shown",
  "Developing",
  "Functional",
  "Strong",
];
export const workflowLabels: Record<Workflow, string> = {
  doing: "In progress",
  paused: "Paused",
  submitted: "Ready to self-check",
  reviewed: "Self-check recorded",
  skipped: "Skipped",
  "safety-stopped": "Stopped for safety",
  withdrawn: "Withdrawn",
  "not-applicable": "Not Applicable",
};
export function emptyHistory(mode: HistoryMode): HistoryData {
  const date = now();
  return {
    schemaVersion: 1,
    mode,
    createdAt: date,
    updatedAt: date,
    goals: [],
    attempts: [],
    goalReviews: [],
    exposures: [],
    goalDraft: null,
    goalReviewDraft: null,
    settings: { largeText: false, welcomeDismissed: false },
  };
}
export function defaultContext(): AttemptContext {
  return {
    tools: "",
    assistance: "S0",
    aiUse: "none",
    aiDetails: "",
    familiarity: "first-exposure",
    keyUsedForAnswer: false,
    adaptation: "none",
    adaptationNote: "",
    comparability: "same-target",
    narrowedScope: "",
    suitability: "not-confirmed",
  };
}
function edited(history: HistoryData): HistoryData {
  const next = structuredClone(history);
  next.updatedAt = now();
  return next;
}
function goalRevision(g: Goal, reason: string) {
  return {
    id: uid(),
    at: now(),
    outcome: g.outcome,
    successCondition: g.successCondition,
    constraints: g.constraints,
    capabilityRef: g.capabilityRef,
    status: g.status,
    nextAction: g.nextAction,
    reason,
  };
}
export function createGoal(
  history: HistoryData,
  input: Pick<
    Goal,
    | "outcome"
    | "successCondition"
    | "constraints"
    | "capabilityRef"
    | "startingRoute"
    | "nextAction"
  >,
): { history: HistoryData; goal: Goal } {
  if (history.goals.filter((g) => g.status === "active").length >= 2)
    throw new Error(
      "There is room for two active goals. Pause or close one before adding another.",
    );
  if (!input.outcome.trim() || !input.successCondition.trim())
    throw new Error("Add an outcome and a useful success condition.");
  if (input.capabilityRef && !capabilityByRef(input.capabilityRef))
    throw new Error("Unknown capability reference.");
  const next = edited(history),
    date = now();
  const goal: Goal = {
    ...input,
    outcome: input.outcome.trim(),
    successCondition: input.successCondition.trim(),
    id: uid(),
    createdAt: date,
    updatedAt: date,
    status: "active",
    revisions: [],
  };
  goal.revisions.push(
    goalRevision(
      goal,
      "Goal created; starting point unknown until suitable evidence exists.",
    ),
  );
  next.goals.push(goal);
  return { history: next, goal };
}
export function updateGoal(
  history: HistoryData,
  id: string,
  patch: Partial<
    Pick<
      Goal,
      | "outcome"
      | "successCondition"
      | "constraints"
      | "capabilityRef"
      | "startingRoute"
      | "status"
      | "nextAction"
    >
  >,
  reason = "Goal updated",
): HistoryData {
  const next = edited(history),
    goal = next.goals.find((g) => g.id === id);
  if (!goal) throw new Error("Goal not found.");
  if (
    patch.status === "active" &&
    goal.status !== "active" &&
    next.goals.filter((g) => g.status === "active").length >= 2
  )
    throw new Error("Pause another active goal before resuming this one.");
  Object.assign(goal, patch, { updatedAt: now() });
  if (!goal.outcome.trim() || !goal.successCondition.trim())
    throw new Error("Keep an outcome and success condition.");
  goal.revisions.push(goalRevision(goal, reason));
  return next;
}
export function saveGoalReview(
  history: HistoryData,
  goalId: string,
  input: Omit<GoalReview, "id" | "createdAt" | "goalId">,
  adapted?: { outcome: string; successCondition: string },
): HistoryData {
  const status: GoalStatus =
    input.decision === "pause"
      ? "paused"
      : input.decision === "finish"
        ? "achieved"
        : input.decision === "change"
          ? "changed"
          : "active";
  if (
    ["continue", "adapt"].includes(input.decision) &&
    !input.nextAction.trim()
  )
    throw new Error("Choose one useful next action, or pause the goal.");
  const next = updateGoal(
    history,
    goalId,
    {
      status,
      nextAction: input.nextAction,
      ...(input.decision === "adapt" && adapted ? adapted : {}),
    },
    `Goal review: ${input.decision}. Any achievement is user-reported, not a mastery claim.`,
  );
  next.goalReviews.push({ ...input, id: uid(), goalId, createdAt: now() });
  next.goalReviewDraft = null;
  return next;
}
export function movementChecksPaused(history: HistoryData): boolean {
  return history.attempts.some(
    (a) =>
      a.content.code === "PHY-01" &&
      (["safety-stopped", "not-applicable"].includes(a.workflow) ||
        a.events.some((e) =>
          ["safety-stopped", "not-applicable"].includes(e.type),
        )),
  );
}
export function familiarityFor(
  history: HistoryData,
  task: TaskSnapshot,
): AttemptContext["familiarity"] {
  const sameVersion = history.exposures.find(
    (e) => e.taskId === task.taskId && e.taskVersion === task.taskVersion,
  );
  if (sameVersion?.keySeenAt) return "seen-key";
  if (history.exposures.some((e) => e.taskId === task.taskId))
    return "seen-task";
  return "first-exposure";
}
function expose(history: HistoryData, task: TaskSnapshot, key = false) {
  let exposure = history.exposures.find(
    (e) => e.taskId === task.taskId && e.taskVersion === task.taskVersion,
  );
  if (!exposure) {
    exposure = {
      taskId: task.taskId,
      taskVersion: task.taskVersion,
      seenAt: now(),
      keySeenAt: null,
    };
    history.exposures.push(exposure);
  }
  if (key && !exposure.keySeenAt) exposure.keySeenAt = now();
}
export function startAttempt(
  history: HistoryData,
  code: string,
  form: FormCode,
  goalId: string | null,
  context?: Partial<AttemptContext>,
  parentAttemptId: string | null = null,
): { history: HistoryData; attempt: Attempt } {
  const content = getTask(code, form);
  if (goalId && !history.goals.some((g) => g.id === goalId))
    throw new Error("Goal not found.");
  if (code === "PHY-01" && form !== "P" && movementChecksPaused(history))
    throw new Error(
      "Movement checks remain paused after an unsuitable activity or safety stop. No repeat is needed. Other tracks or planning-only practice remain available.",
    );
  const next = edited(history),
    date = now();
  const prior = familiarityFor(history, content);
  const ctx = { ...defaultContext(), familiarity: prior, ...context };
  if (prior === "seen-key") ctx.familiarity = "seen-key";
  else if (prior === "seen-task" && ctx.familiarity === "first-exposure")
    ctx.familiarity = "seen-task";
  const attempt: Attempt = {
    id: uid(),
    goalId,
    parentAttemptId,
    kind: content.kind,
    purpose: parentAttemptId ? "retake" : "original",
    content,
    createdAt: date,
    updatedAt: date,
    workflow: "doing",
    response: "",
    context: ctx,
    submission: null,
    keyRevealedAt: null,
    responseBeforeKey: null,
    nonResultReason: "",
    reviews: [],
    reviewDraft: null,
    events: [
      {
        id: uid(),
        at: date,
        type: "started",
        detail: `${content.taskId}@${content.taskVersion}; starting point not inferred.`,
      },
    ],
  };
  expose(next, content);
  next.attempts.push(attempt);
  return { history: next, attempt };
}
export function startCorrection(
  history: HistoryData,
  parentId: string,
): { history: HistoryData; attempt: Attempt } {
  const parent = history.attempts.find((a) => a.id === parentId);
  if (!parent?.submission)
    throw new Error("There is no submitted response to correct.");
  if (parent.content.code === "PHY-01" && movementChecksPaused(history))
    throw new Error(
      "No movement repeat is suggested after a safety stop. Leave this task or choose planning-only practice.",
    );
  const next = edited(history),
    date = now();
  const context: AttemptContext = {
    ...parent.submission.context,
    familiarity: "seen-key",
    assistance: "S2",
    keyUsedForAnswer: true,
  };
  const attempt: Attempt = {
    ...structuredClone(parent),
    id: uid(),
    parentAttemptId: parent.id,
    kind: "practice",
    purpose: "correction",
    createdAt: date,
    updatedAt: date,
    workflow: "doing",
    response: parent.submission.response,
    context,
    submission: null,
    keyRevealedAt: date,
    responseBeforeKey: parent.submission.response,
    nonResultReason: "",
    reviews: [],
    reviewDraft: null,
    events: [
      {
        id: uid(),
        at: date,
        type: "correction-started",
        detail:
          "Feedback-assisted practice. Original response retained on the parent attempt. No performance band.",
      },
    ],
  };
  next.attempts.push(attempt);
  expose(next, attempt.content, true);
  return { history: next, attempt };
}
export function patchDraft(
  history: HistoryData,
  id: string,
  patch: { response?: string; context?: AttemptContext },
): HistoryData {
  const next = edited(history),
    attempt = next.attempts.find((a) => a.id === id);
  if (
    !attempt ||
    attempt.submission ||
    !["doing", "paused"].includes(attempt.workflow)
  )
    throw new Error(
      "Submitted responses cannot be overwritten. Start a correction instead.",
    );
  if (patch.response !== undefined) attempt.response = patch.response;
  if (patch.context) {
    const ranks = { "first-exposure": 0, "seen-task": 1, "seen-key": 2 };
    const previousFamiliarity = attempt.context.familiarity;
    attempt.context = structuredClone(patch.context);
    if (ranks[attempt.context.familiarity] < ranks[previousFamiliarity])
      attempt.context.familiarity = previousFamiliarity;
  }
  attempt.updatedAt = now();
  return next;
}
export function setWorkflow(
  history: HistoryData,
  id: string,
  workflow: Workflow,
  reason = "",
): HistoryData {
  const next = edited(history),
    attempt = next.attempts.find((a) => a.id === id);
  if (!attempt) throw new Error("Attempt not found.");
  if (
    !["doing", "paused", "submitted"].includes(attempt.workflow) &&
    workflow !== "withdrawn"
  )
    throw new Error("This attempt has ended. Its history stays intact.");
  if (
    ![
      "doing",
      "paused",
      "skipped",
      "safety-stopped",
      "withdrawn",
      "not-applicable",
    ].includes(workflow)
  )
    throw new Error("Use submission or review to change this state.");
  if (["doing", "paused"].includes(workflow) && attempt.submission)
    throw new Error("A submitted response cannot return to an editable draft.");
  if (workflow === "not-applicable" && !reason.trim())
    throw new Error("Choose a non-sensitive reason for Not Applicable.");
  attempt.workflow = workflow;
  attempt.updatedAt = now();
  attempt.nonResultReason = reason;
  attempt.events.push({
    id: uid(),
    at: now(),
    type: workflow,
    detail: reason || workflowLabels[workflow],
  });
  return next;
}
export function revealPracticeExample(
  history: HistoryData,
  id: string,
): HistoryData {
  const next = edited(history),
    attempt = next.attempts.find((a) => a.id === id);
  if (!attempt || attempt.kind === "check")
    throw new Error("Preserve a check response before revealing its key.");
  if (!attempt.keyRevealedAt) {
    attempt.keyRevealedAt = now();
    attempt.responseBeforeKey = attempt.response;
    attempt.context.familiarity = "seen-key";
    attempt.events.push({
      id: uid(),
      at: now(),
      type: "example-revealed",
      detail: "Draft snapshot retained before teaching example was shown.",
    });
    expose(next, attempt.content, true);
  }
  return next;
}
export function submitAttempt(
  history: HistoryData,
  id: string,
  completeEnough: boolean,
): HistoryData {
  const next = edited(history),
    attempt = next.attempts.find((a) => a.id === id);
  if (
    !attempt ||
    attempt.submission ||
    !["doing", "paused"].includes(attempt.workflow)
  )
    throw new Error(
      "This response is already preserved or the attempt has ended.",
    );
  if (
    attempt.content.code === "PHY-01" &&
    attempt.content.form !== "P" &&
    attempt.context.suitability !== "suitable"
  )
    throw new Error(
      "Leave an unsuitable movement unassessed. No repeat is needed.",
    );
  const date = now();
  attempt.submission = {
    response: attempt.response,
    context: structuredClone(attempt.context),
    submittedAt: date,
    completeEnough: completeEnough && !!attempt.response.trim(),
  };
  attempt.workflow = "submitted";
  attempt.updatedAt = date;
  if (!attempt.keyRevealedAt) {
    attempt.keyRevealedAt = date;
    attempt.responseBeforeKey = attempt.response;
  }
  expose(next, attempt.content, true);
  attempt.events.push({
    id: uid(),
    at: date,
    type: "submitted",
    detail:
      "Original response and context preserved before key/example reveal.",
  });
  return next;
}
export function reviewForAttempt(attempt: Attempt): Review | null {
  return attempt.reviews.at(-1) ?? null;
}
export function effectiveContext(
  attempt: Attempt,
  review = reviewForAttempt(attempt),
): AttemptContext {
  return review?.context ?? attempt.submission?.context ?? attempt.context;
}
export function bandEligibility(
  attempt: Attempt,
  review: Pick<Review, "adequacy" | "context" | "criteria">,
  historical = false,
): { eligible: boolean; reason: string } {
  const no = (reason: string) => ({ eligible: false, reason });
  if (
    attempt.kind !== "check" ||
    attempt.content.kind !== "check" ||
    !["A", "B"].includes(attempt.content.form)
  )
    return no(
      "Practice and application receive feedback, not performance bands.",
    );
  if (!historical && !["submitted", "reviewed"].includes(attempt.workflow))
    return no(
      "This workflow state is a non-result, not a performance judgment.",
    );
  if (
    !attempt.submission?.response.trim() ||
    !attempt.submission.completeEnough
  )
    return no("Blank or incomplete evidence has no performance band.");
  if (!attempt.keyRevealedAt)
    return no("Preserve the response and view the key/criteria first.");
  if (review.adequacy !== "sufficient")
    return no("Insufficient Evidence and Not Applicable are non-results.");
  if (
    attempt.content.criteria.some(
      (c) => !review.criteria[c.id] || review.criteria[c.id] === "unknown",
    )
  )
    return no(
      "Some essential criteria are unknown. Record uncertainty without a band.",
    );
  const ctx = review.context;
  if (
    ctx.aiUse === "answer-help" ||
    ctx.keyUsedForAnswer ||
    ctx.assistance === "S3"
  )
    return no(
      "Target answers were supplied. Keep this as assisted practice, not independent target performance.",
    );
  if (ctx.adaptation === "changed-target")
    return no(
      "The assessment target changed. Keep a narrowed activity record without the original check’s band.",
    );
  if (attempt.content.code === "PHY-01" && ctx.suitability !== "suitable")
    return no("An unsuitable or uncertain movement is left unassessed.");
  return {
    eligible: true,
    reason: "Eligible for an optional self-checked task result only.",
  };
}
export function validateReview(
  attempt: Attempt,
  review: Review,
): string | null {
  if (!attempt.submission) return "Preserve the original response first.";
  if (!["submitted", "reviewed"].includes(attempt.workflow))
    return "This ended attempt cannot receive a new performance review.";
  if (review.adequacy !== "sufficient" && !review.reason.trim())
    return "Choose a reason for the non-result; private details are not needed.";
  if (review.band) {
    const eligibility = bandEligibility(attempt, review);
    if (!eligibility.eligible) return eligibility.reason;
    if (["Functional", "Strong"].includes(review.band)) {
      if (attempt.content.criteria.some((c) => review.criteria[c.id] !== "met"))
        return "Functional and Strong require all essential criteria to be met. No average is calculated.";
      if (!["S0", "S1"].includes(review.context.assistance))
        return "Important target guidance remains disclosed. Do not claim reasonably independent Functional/Strong performance.";
    }
    if (
      review.band === "Strong" &&
      (!review.extensionMet || !review.extensionEvidence.trim())
    )
      return "Strong also needs the published extension and a short supporting observation.";
  }
  if (
    review.adequacy === "sufficient" &&
    (!attempt.submission.response.trim() || !attempt.submission.completeEnough)
  )
    return "An incomplete activity can be recorded as Insufficient Evidence, not completed work.";
  return null;
}
export function saveReview(
  history: HistoryData,
  id: string,
  input: Omit<Review, "id" | "createdAt">,
): HistoryData {
  const next = edited(history),
    attempt = next.attempts.find((a) => a.id === id);
  if (!attempt) throw new Error("Attempt not found.");
  const review: Review = {
    ...structuredClone(input),
    id: uid(),
    createdAt: now(),
  };
  const error = validateReview(attempt, review);
  if (error) throw new Error(error);
  attempt.reviews.push(review);
  attempt.reviewDraft = null;
  attempt.workflow = "reviewed";
  attempt.updatedAt = now();
  attempt.events.push({
    id: uid(),
    at: now(),
    type: "self-check-recorded",
    detail:
      attempt.reviews.length > 1
        ? "A new self-check/correction was appended. Earlier reviews were not overwritten."
        : "Self-check recorded for this task only; no independent review.",
  });
  if (attempt.goalId) {
    const goal = next.goals.find((g) => g.id === attempt.goalId);
    if (goal && review.nextAction.trim()) {
      goal.nextAction = review.nextAction;
      goal.updatedAt = now();
      goal.revisions.push(
        goalRevision(goal, "Next action chosen after task feedback."),
      );
    }
  }
  return next;
}
export function currentTaskBand(attempt: Attempt): Band | null {
  const review = reviewForAttempt(attempt);
  if (!review?.band || !bandEligibility(attempt, review).eligible) return null;
  return review.band;
}
export function capabilityEvidence(
  history: HistoryData,
  capabilityRef: string,
): {
  label: string;
  examples: Attempt[];
  mixed: boolean;
  versionNotes: boolean;
} {
  const attempts = history.attempts.filter(
    (a) => a.content.capabilityRef === capabilityRef,
  );
  const examples = attempts.filter(
    (a) =>
      a.kind === "check" &&
      a.workflow === "reviewed" &&
      reviewForAttempt(a)?.adequacy === "sufficient" &&
      a.submission?.response.trim(),
  );
  let mixed = false,
    versionNotes = false;
  for (let i = 0; i < examples.length; i++)
    for (let j = i + 1; j < examples.length; j++) {
      const a = examples[i],
        b = examples[j],
        ar = reviewForAttempt(a)!,
        br = reviewForAttempt(b)!;
      if (
        a.content.rubricVersion !== b.content.rubricVersion ||
        a.content.taskVersion !== b.content.taskVersion ||
        a.content.sourceSha256 !== b.content.sourceSha256
      ) {
        versionNotes = true;
        continue;
      }
      const ac = effectiveContext(a),
        bc = effectiveContext(b);
      if (
        [ac, bc].some(
          (c) =>
            c.comparability !== "same-target" ||
            c.adaptation === "changed-target" ||
            c.familiarity !== "first-exposure" ||
            c.aiUse === "answer-help" ||
            c.keyUsedForAnswer ||
            !["S0", "S1"].includes(c.assistance),
        )
      )
        continue;
      if (
        ac.assistance !== bc.assistance ||
        ac.tools.trim().toLowerCase() !== bc.tools.trim().toLowerCase()
      )
        continue;
      if (
        a.content.criteria.some(
          (c) =>
            (ar.criteria[c.id] === "met" && br.criteria[c.id] === "not-yet") ||
            (ar.criteria[c.id] === "not-yet" && br.criteria[c.id] === "met"),
        )
      )
        mixed = true;
    }
  return {
    label: mixed
      ? "Mixed evidence—context review needed"
      : examples.length
        ? "Self-checked examples available"
        : "No check yet",
    examples,
    mixed,
    versionNotes,
  };
}
export function suggestedNext(
  history: HistoryData,
  goal: Goal,
): { label: string; description: string; route: string } {
  const goalRoute = `/goals/${goal.id}`;
  const attempts = history.attempts.filter(
    (a) =>
      a.goalId === goal.id &&
      (!goal.capabilityRef || a.content.capabilityRef === goal.capabilityRef),
  );
  const open = attempts.find((a) =>
    ["doing", "paused", "submitted"].includes(a.workflow),
  );
  if (open)
    return {
      label:
        open.workflow === "submitted"
          ? "Review your attempt"
          : "Return to your activity",
      description: "Your saved work is here. No need to start again.",
      route: `/attempts/${open.id}`,
    };
  const cap = capabilityByRef(goal.capabilityRef);
  if (!cap?.playable)
    return {
      label: "Reflect on your goal",
      description: "This goal can stay unscored. Choose a useful next action.",
      route: `${goalRoute}/review`,
    };
  const query = `?goal=${encodeURIComponent(goal.id)}`;
  if (cap.code === "PHY-01" && movementChecksPaused(history))
    return {
      label: "Review or adapt your goal",
      description:
        "Movement checks remain paused. No repeat or new movement is suggested.",
      route: `${goalRoute}/review`,
    };
  if (!attempts.length) {
    const form = goal.startingRoute === "none" ? "P" : goal.startingRoute;
    return {
      label: form === "P" ? "Begin with practice" : `Try check ${form}`,
      description:
        "One relevant starting point. The other attributes can remain unassessed.",
      route: `/tasks/${cap.code}/${form}${query}`,
    };
  }
  const last = [...attempts].reverse().find((a) => a.workflow === "reviewed");
  if (!last)
    return {
      label: "Choose a useful next action",
      description:
        "A skipped or stopped task is not a failure. Adapt, practise, or pause.",
      route: goalRoute,
    };
  const r = reviewForAttempt(last);
  if (r?.bottleneck === "access" || r?.bottleneck === "scope")
    return {
      label: "Adapt the route before more practice",
      description:
        "Respect access and manageable scope. Published task criteria stay unchanged; a changed target is not directly comparable.",
      route: `${goalRoute}/edit`,
    };
  if (r?.bottleneck === "clarification")
    return {
      label: "Revisit the task boundaries",
      description:
        "Read the published instructions and permitted tools before choosing another attempt.",
      route: `/capabilities/${cap.code}`,
    };
  if (
    last.kind === "check" &&
    (r?.bottleneck || r?.band === "Developing" || r?.adequacy !== "sufficient")
  )
    return {
      label: "Practise the chosen bottleneck",
      description: getTask(cap.code, "P").practiceFocus,
      route: `/tasks/${cap.code}/P${query}`,
    };
  if (last.kind === "practice")
    return {
      label: "Apply again in a changed case",
      description:
        "Form B is available, not required. Familiarity and support stay visible.",
      route: `/tasks/${cap.code}/B${query}`,
    };
  if (last.kind === "application")
    return {
      label: "Review what helped",
      description:
        "Consider usefulness and burden, then choose what comes next.",
      route: `${goalRoute}/review`,
    };
  return {
    label: "Apply to something useful",
    description:
      "Use the published application route. No performance band is attached.",
    route: `/tasks/${cap.code}/APP${query}`,
  };
}
export function fullReference(attempt: Attempt): string {
  return `${attempt.content.capabilityRef} · ${attempt.content.taskId}@${attempt.content.taskVersion} · ${attempt.content.rubricId}@${attempt.content.rubricVersion}`;
}
export function isCurrentRegistry(ref: string) {
  return ref.startsWith(`${REGISTRY}/`) && !!capabilityByRef(ref);
}

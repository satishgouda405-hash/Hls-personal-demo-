import { describe, expect, it } from "vitest";
import { getTask } from "../src/data/catalogue";
import { buildWalkthroughCases, makeFixtureReview } from "../src/data/fixtures";
import {
  bandEligibility,
  capabilityEvidence,
  createGoal,
  currentTaskBand,
  defaultContext,
  emptyHistory,
  patchDraft,
  revealPracticeExample,
  reviewForAttempt,
  saveGoalReview,
  saveReview,
  setWorkflow,
  startAttempt,
  startCorrection,
  submitAttempt,
  suggestedNext,
  updateGoal,
} from "../src/model";
import {
  makeBackup,
  parseBackup,
  readableSummary,
  validateHistory,
} from "../src/validation";
import type { AttemptContext, Band, FormCode, HistoryData } from "../src/types";

function submitted(
  code = "KNO-01",
  form: FormCode = "A",
  text = "150 − 15 + 12 = 147; 13 remain. Check: 135 + 12 = 147.",
  ctx: Partial<AttemptContext> = {},
) {
  const created = startAttempt(emptyHistory("personal"), code, form, null, ctx);
  let h = patchDraft(created.history, created.attempt.id, { response: text });
  h = submitAttempt(h, created.attempt.id, true);
  return { h, a: h.attempts[0] };
}
const goalInput = {
  outcome: "Fictional QA goal",
  successCondition: "Apply one useful check.",
  constraints: "",
  capabilityRef: "HLS-PILOT-1.1/KNO-01",
  startingRoute: "P" as const,
  nextAction: "",
};

describe("one-person development model", () => {
  it("starts empty without invented personal evidence or reward state", () => {
    const h = emptyHistory("personal");
    expect(h.goals).toHaveLength(0);
    expect(h.attempts).toHaveLength(0);
    expect(h.goalDraft).toBeNull();
    expect(h.goalReviewDraft).toBeNull();
    expect(JSON.stringify(h)).not.toMatch(/"(?:xp|score|level|streak|rank)"/i);
    expect(validateHistory(h)).toEqual(h);
  });
  it("supports practice-first without baseline evidence", () => {
    const g = createGoal(emptyHistory("personal"), goalInput);
    expect(g.history.attempts).toHaveLength(0);
    expect(suggestedNext(g.history, g.goal).route).toContain("/P?goal=");
    expect(suggestedNext(g.history, g.goal).label).toBe("Begin with practice");
  });
  it("supports experienced B starts, two active goals, and an honest pause", () => {
    const one = createGoal(emptyHistory("personal"), {
      ...goalInput,
      startingRoute: "B",
    });
    expect(suggestedNext(one.history, one.goal).route).toContain("/B?goal=");
    const two = createGoal(one.history, goalInput);
    expect(() => createGoal(two.history, goalInput)).toThrow(/two active/);
    const paused = updateGoal(two.history, one.goal.id, { status: "paused" });
    const three = createGoal(paused, goalInput);
    expect(() =>
      updateGoal(three.history, one.goal.id, { status: "active" }),
    ).toThrow();
    expect(three.history.goals[0].status).toBe("paused");
  });
  it("records usefulness/burden and changes the goal without changing task criteria", () => {
    const g = createGoal(emptyHistory("personal"), goalInput);
    const reviewed = saveGoalReview(
      g.history,
      g.goal.id,
      {
        usefulness: "unsure",
        burden: "too-much",
        observation: "Fictional QA: shorten the next record.",
        evidenceAttemptIds: [],
        decision: "adapt",
        nextAction: "Use a smaller output.",
      },
      {
        outcome: "Smaller fictional goal",
        successCondition: "One small useful output.",
      },
    );
    expect(reviewed.goalReviews[0].burden).toBe("too-much");
    expect(reviewed.goals[0].outcome).toBe("Smaller fictional goal");
    expect(reviewed.goals[0].revisions[0].outcome).toBe(goalInput.outcome);
    expect(getTask("KNO-01", "A").criteria).toHaveLength(5);
  });
});

describe("responses, evidence, and task-only bands", () => {
  it("preserves the original before revealing a key and prevents overwrite", () => {
    const { h, a } = submitted();
    expect(a.submission?.response).toContain("147");
    expect(a.keyRevealedAt).not.toBeNull();
    expect(a.responseBeforeKey).toBe(a.submission?.response);
    expect(() => patchDraft(h, a.id, { response: "replacement" })).toThrow(
      /cannot be overwritten/,
    );
    const correction = startCorrection(h, a.id);
    expect(correction.attempt.kind).toBe("practice");
    expect(correction.attempt.purpose).toBe("correction");
    expect(correction.attempt.parentAttemptId).toBe(a.id);
    expect(correction.history.attempts[0].submission).toEqual(a.submission);
    expect(correction.attempt.context.familiarity).toBe("seen-key");
  });
  it("does not automatically grade any free-text response or require an exact COG itinerary", () => {
    const { a } = submitted(
      "COG-01",
      "A",
      "A different valid itinerary can wait at Home after returning at 10:25 and still finish at 10:30.",
    );
    expect(a.reviews).toHaveLength(0);
    expect(currentTaskBand(a)).toBeNull();
    expect(a.submission?.response).toContain("different valid");
  });
  it.each(["Not Yet Shown", "Developing", "Functional", "Strong"] as Band[])(
    "never gives %s to blank/incomplete evidence",
    (band) => {
      const { h: blank, a } = submitted("KNO-01", "A", "");
      const r = makeFixtureReview(a, {
        band,
        extensionMet: true,
        extensionEvidence: "Fixture",
      });
      expect(() => saveReview(blank, a.id, r)).toThrow(/Blank or incomplete/);
      const saved = saveReview(blank, a.id, {
        ...r,
        band: null,
        adequacy: "insufficient",
        reason: "Blank original.",
      });
      expect(currentTaskBand(saved.attempts[0])).toBeNull();
    },
  );
  it("leaves unknown criteria without a band", () => {
    const { h, a } = submitted();
    const r = makeFixtureReview(a);
    r.criteria.C3 = "unknown";
    expect(() => saveReview(h, a.id, r)).toThrow(/unknown/);
  });
  it("requires essentials and explicit extension for Functional/Strong", () => {
    const { h, a } = submitted();
    const r = makeFixtureReview(a);
    r.criteria.C3 = "not-yet";
    expect(() => saveReview(h, a.id, r)).toThrow(/all essential/);
    expect(() =>
      saveReview(h, a.id, makeFixtureReview(a, { band: "Strong" })),
    ).toThrow(/extension/);
    const saved = saveReview(h, a.id, makeFixtureReview(a));
    expect(currentTaskBand(saved.attempts[0])).toBe("Functional");
  });
  it.each(["P", "APP"] as FormCode[])(
    "never gives a performance band to %s",
    (form) => {
      const { h, a } = submitted(
        "KNO-01",
        form,
        "Fictional useful practice and a relevant check.",
      );
      expect(() =>
        saveReview(h, a.id, makeFixtureReview(a, { band: "Functional" })),
      ).toThrow(/feedback/);
      const feedback = saveReview(
        h,
        a.id,
        makeFixtureReview(a, { band: null }),
      );
      expect(currentTaskBand(feedback.attempts[0])).toBeNull();
    },
  );
  it("preserves the draft before showing a practice example", () => {
    let p = startAttempt(emptyHistory("personal"), "KNO-01", "P", null);
    p.history = patchDraft(p.history, p.attempt.id, {
      response: "My initial practice draft.",
    });
    const revealed = revealPracticeExample(p.history, p.attempt.id);
    const revised = patchDraft(revealed, p.attempt.id, {
      response: "A feedback-assisted correction.",
    });
    expect(revised.attempts[0].responseBeforeKey).toBe(
      "My initial practice draft.",
    );
    expect(revised.attempts[0].context.familiarity).toBe("seen-key");
  });
  it("does not penalise ordinary access tools or language support", () => {
    const { h, a } = submitted("KNO-01", "A", undefined, {
      tools: "Calculator and screen reader",
      assistance: "S0",
      aiUse: "access-language",
      adaptation: "access",
    });
    const saved = saveReview(h, a.id, makeFixtureReview(a));
    expect(currentTaskBand(saved.attempts[0])).toBe("Functional");
    expect(saved.attempts[0].submission?.context.tools).toContain(
      "screen reader",
    );
  });
  it.each([
    { assistance: "S3" },
    { aiUse: "answer-help" },
    { keyUsedForAnswer: true },
    { adaptation: "changed-target", comparability: "not-comparable" },
  ] as Partial<AttemptContext>[])(
    "does not claim target performance after substitution/changed target %j",
    (context) => {
      const { h, a } = submitted("KNO-01", "A", undefined, context);
      expect(bandEligibility(a, makeFixtureReview(a)).eligible).toBe(false);
      expect(() => saveReview(h, a.id, makeFixtureReview(a))).toThrow();
    },
  );
  it("retains known keys and does not let a later draft erase familiarity", () => {
    const { h, a } = submitted();
    const retake = startAttempt(
      h,
      "KNO-01",
      "A",
      null,
      { familiarity: "first-exposure" },
      a.id,
    );
    expect(retake.attempt.context.familiarity).toBe("seen-key");
    const changed = patchDraft(retake.history, retake.attempt.id, {
      context: defaultContext(),
    });
    expect(changed.attempts.at(-1)?.context.familiarity).toBe("seen-key");
  });
  it("appends revised self-checks without replacing earlier reviews or originals", () => {
    const { h, a } = submitted();
    let saved = saveReview(h, a.id, makeFixtureReview(a));
    saved = saveReview(
      saved,
      a.id,
      makeFixtureReview(saved.attempts[0], {
        note: "Factual review correction.",
        band: null,
        uncertain: true,
      }),
    );
    expect(saved.attempts[0].reviews).toHaveLength(2);
    expect(saved.attempts[0].reviews[0].band).toBe("Functional");
    expect(saved.attempts[0].submission).toEqual(a.submission);
  });
});

describe("non-results and physical safety", () => {
  it.each([
    "skipped",
    "safety-stopped",
    "not-applicable",
    "withdrawn",
  ] as const)("%s is never a current performance result", (status) => {
    const { h, a } = submitted();
    const saved = saveReview(h, a.id, makeFixtureReview(a));
    const ended = setWorkflow(
      saved,
      a.id,
      status === "withdrawn" ? status : "withdrawn",
      "Non-sensitive reason.",
    );
    expect(currentTaskBand(ended.attempts[0])).toBeNull();
    expect(ended.attempts[0].submission?.response).toBe(a.submission?.response);
    const draft = startAttempt(emptyHistory("personal"), "KNO-01", "A", null);
    const nonResult = setWorkflow(
      draft.history,
      draft.attempt.id,
      status,
      "Non-sensitive reason.",
    );
    expect(currentTaskBand(nonResult.attempts[0])).toBeNull();
  });
  it("pauses and resumes without losing draft text", () => {
    const p = startAttempt(emptyHistory("personal"), "COG-01", "A", null);
    let h = patchDraft(p.history, p.attempt.id, {
      response: "Partial timeline.",
    });
    h = setWorkflow(h, p.attempt.id, "paused");
    h = setWorkflow(h, p.attempt.id, "doing");
    expect(h.attempts[0].response).toBe("Partial timeline.");
    expect(h.attempts[0].submission).toBeNull();
  });
  it("does not accept an unconfirmed physical procedure", () => {
    const p = startAttempt(emptyHistory("personal"), "PHY-01", "A", null);
    expect(() => submitAttempt(p.history, p.attempt.id, true)).toThrow(
      /unsuitable/,
    );
  });
  it.each(["safety-stopped", "not-applicable"] as const)(
    "after PHY %s, blocks movement repeats and applications but not planning-only practice",
    (status) => {
      const p = startAttempt(emptyHistory("personal"), "PHY-01", "A", null);
      const stopped = setWorkflow(
        p.history,
        p.attempt.id,
        status,
        "Method unsuitable; no private detail.",
      );
      for (const form of ["A", "B", "APP"] as FormCode[])
        expect(() => startAttempt(stopped, "PHY-01", form, null)).toThrow(
          /paused/,
        );
      const planning = startAttempt(stopped, "PHY-01", "P", null);
      expect(planning.attempt.content.scope).toContain("Non-exertional");
      expect(capabilityEvidence(stopped, "HLS-PILOT-1.1/PHY-01").label).toBe(
        "No check yet",
      );
    },
  );
});

describe("prepared N01–N10 records, backup validation, and no mastery roll-up", () => {
  const cases = buildWalkthroughCases();
  it.each(Object.keys(cases))(
    "%s is a valid versioned fixture that round-trips",
    (key) => {
      expect(validateHistory(cases[key])).toEqual(cases[key]);
      expect(
        parseBackup(JSON.stringify(makeBackup(cases[key]))).history,
      ).toEqual(cases[key]);
    },
  );
  it("N01/N02/N03 retain the different meanings of task, practice and familiarity", () => {
    expect(currentTaskBand(cases.N01.attempts[0])).toBe("Developing");
    expect(currentTaskBand(cases.N02.attempts[1])).toBeNull();
    expect(cases.N03.attempts[2].submission?.context.familiarity).toBe(
      "seen-key",
    );
  });
  it("N04/N08/N10 have no task band", () => {
    for (const key of ["N04", "N08", "N10"])
      expect(currentTaskBand(cases[key].attempts[0])).toBeNull();
  });
  it("N05 marks mixed criterion evidence without any aggregate result", () => {
    const evidence = capabilityEvidence(cases.N05, "HLS-PILOT-1.1/KNO-01");
    expect(evidence.mixed).toBe(true);
    expect(evidence.label).toContain("Mixed evidence");
    expect(evidence).not.toHaveProperty("band");
    expect(evidence).not.toHaveProperty("score");
    expect(cases.N05.attempts).toHaveLength(2);
  });
  it("N06 permits ordinary accessibility aids and N07 accepts reasoning", () => {
    expect(currentTaskBand(cases.N06.attempts[0])).toBe("Functional");
    expect(currentTaskBand(cases.N07.attempts[0])).toBe("Functional");
  });
  it("N09 never reinterprets old results with new numbers", () => {
    const [old, revised] = cases.N09.attempts;
    expect(old.submission?.response).toContain("147");
    expect(old.content.taskVersion).toBe("0.1.0");
    expect(revised.submission?.response).toContain("155");
    expect(revised.content.taskVersion).toBe("0.2.0");
    const evidence = capabilityEvidence(cases.N09, old.content.capabilityRef);
    expect(evidence.versionNotes).toBe(true);
    expect(evidence.mixed).toBe(false);
  });
  it("rejects malformed, unsupported, duplicate, inconsistent, and extra-field restores", () => {
    expect(() => parseBackup("not json")).toThrow(/not valid JSON/);
    expect(() => parseBackup('{"schemaVersion":999}')).toThrow(/compatible/);
    const backup = makeBackup(cases.N01);
    expect(() => parseBackup(JSON.stringify({ ...backup, xp: 10 }))).toThrow(
      /compatible/,
    );
    const duplicates = structuredClone(backup);
    duplicates.history.attempts.push(
      structuredClone(duplicates.history.attempts[0]),
    );
    expect(() => parseBackup(JSON.stringify(duplicates))).toThrow(/Duplicate/);
    const overwritten = structuredClone(backup);
    overwritten.history.attempts[0].response = "Changed original";
    expect(() => parseBackup(JSON.stringify(overwritten))).toThrow(
      /overwritten/,
    );
    const invalidBand = makeBackup(cases.N02);
    invalidBand.history.attempts[1].reviews[0].band = "Functional";
    expect(() => parseBackup(JSON.stringify(invalidBand))).toThrow(
      /ineligible/,
    );
    const inactive = structuredClone(backup);
    inactive.history.attempts[0].content.code = "SKL-01";
    expect(() => parseBackup(JSON.stringify(inactive))).toThrow(/playable/);
  });
  it("exports readable originals and versions, without claiming a restorable summary", () => {
    const summary = readableSummary(cases.N03);
    expect(summary).toContain("FICTIONAL SAMPLE ONLY");
    expect(summary).toContain("HLS-PILOT-1.1/KNO-01");
    expect(summary).toContain("D-KNO01-A@0.1.0");
    expect(summary).toContain("135; 25 remain");
    expect(summary).toContain("JSON export for restoration");
  });
});

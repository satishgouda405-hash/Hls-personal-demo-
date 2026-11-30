import { describe, expect, it } from "vitest";
import {
  createGoal,
  emptyHistory,
  patchDraft,
  saveReview,
  setWorkflow,
  startAttempt,
  submitAttempt,
  suggestedNext,
  updateGoal,
} from "../src/model";
import { makeFixtureReview } from "../src/data/fixtures";
import { makeBackup, parseBackup } from "../src/validation";

const input = {
  outcome: "Fictional QA focus",
  successCondition: "Try one useful approach.",
  constraints: "",
  capabilityRef: "HLS-PILOT-1.1/KNO-01",
  startingRoute: "A" as const,
  nextAction: "",
};
describe("goal adaptation and contextual safety regressions", () => {
  it("keeps old work but recommends the new chosen capability and route after adaptation", () => {
    const g = createGoal(emptyHistory("personal"), input);
    const p = startAttempt(g.history, "KNO-01", "A", g.goal.id);
    const next = updateGoal(p.history, g.goal.id, {
      capabilityRef: "HLS-PILOT-1.1/EMT-02",
      startingRoute: "P",
    });
    const suggestion = suggestedNext(next, next.goals[0]);
    expect(suggestion.route).toContain("/tasks/EMT-02/P");
    expect(next.attempts[0].content.capabilityRef).toBe("HLS-PILOT-1.1/KNO-01");
    expect(parseBackup(JSON.stringify(makeBackup(next))).history).toEqual(next);
  });
  it("addresses an access/scope bottleneck before suggesting more task performance", () => {
    const g = createGoal(emptyHistory("personal"), input);
    const p = startAttempt(g.history, "KNO-01", "A", g.goal.id);
    let h = patchDraft(p.history, p.attempt.id, {
      response: "Fictional QA: 147; checked.",
    });
    h = submitAttempt(h, p.attempt.id, true);
    h = saveReview(
      h,
      p.attempt.id,
      makeFixtureReview(h.attempts[0], { band: null, bottleneck: "access" }),
    );
    expect(suggestedNext(h, h.goals[0]).route).toBe(`/goals/${g.goal.id}/edit`);
  });
  it("does not erase a physical safety-stop boundary by withdrawing the record", () => {
    const p = startAttempt(emptyHistory("personal"), "PHY-01", "A", null);
    let h = setWorkflow(
      p.history,
      p.attempt.id,
      "safety-stopped",
      "Fictional safety boundary.",
    );
    h = setWorkflow(
      h,
      p.attempt.id,
      "withdrawn",
      "Record withdrawn; original safety event retained.",
    );
    expect(() => startAttempt(h, "PHY-01", "B", null)).toThrow(/paused/);
  });
  it("does not turn an incomplete response into sufficient evidence just by omitting a band", () => {
    const p = startAttempt(emptyHistory("personal"), "KNO-01", "A", null);
    const h = submitAttempt(p.history, p.attempt.id, false);
    expect(() =>
      saveReview(
        h,
        p.attempt.id,
        makeFixtureReview(h.attempts[0], { band: null }),
      ),
    ).toThrow(/incomplete/);
  });
});

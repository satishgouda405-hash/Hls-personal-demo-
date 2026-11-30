import { useEffect, useState } from "react";
import {
  ACTIVE_CODES,
  capabilities,
  capabilityByCode,
  capabilityByRef,
} from "./data/catalogue";
import {
  createGoal,
  movementChecksPaused,
  now,
  reviewForAttempt,
  saveGoalReview,
  suggestedNext,
  updateGoal,
} from "./model";
import { useStore } from "./store";
import type { Attempt, FormCode, GoalDraft, GoalReviewDraft } from "./types";
import { AttemptRow } from "./pages";
import {
  Button,
  CheckField,
  ChoiceGroup,
  dateText,
  Empty,
  Icon,
  Link,
  navigate,
  Notice,
  PageHeading,
  SelectField,
  Tag,
  TextField,
} from "./components/ui";

const message = (e: unknown) =>
  e instanceof Error ? e.message : "That change could not be saved.";
export function GoalEditor({
  id,
  initialCode,
}: {
  id?: string;
  initialCode?: string;
}) {
  const store = useStore(),
    data = store.data!,
    existing = data.goals.find((g) => g.id === id),
    [error, setError] = useState("");
  const targetId = id ?? null;
  const initial = capabilityByCode(initialCode ?? "");
  const fallback: GoalDraft = existing
    ? {
        targetId: existing.id,
        outcome: existing.outcome,
        successCondition: existing.successCondition,
        constraints: existing.constraints,
        capabilityRef: existing.capabilityRef,
        startingRoute: existing.startingRoute,
        nextAction: existing.nextAction,
      }
    : {
        targetId: null,
        outcome: "",
        successCondition: "",
        constraints: "",
        capabilityRef: initial?.ref ?? null,
        startingRoute: initial?.playable ? "A" : "none",
        nextAction: "",
      };
  useEffect(() => {
    if (
      !store.readOnly &&
      (!store.data?.goalDraft || store.data.goalDraft.targetId !== targetId)
    )
      store.apply((h) => ({ ...h, updatedAt: now(), goalDraft: fallback }));
  }, [id, store.mode, store.readOnly]);
  const draft =
    data.goalDraft?.targetId === targetId ? data.goalDraft : fallback;
  const set = (patch: Partial<GoalDraft>) => {
    try {
      store.apply((h) => ({
        ...h,
        updatedAt: now(),
        goalDraft: {
          ...(h.goalDraft?.targetId === targetId ? h.goalDraft : fallback),
          ...patch,
        },
      }));
    } catch (e) {
      setError(message(e));
    }
  };
  const cap = capabilityByRef(draft.capabilityRef);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      let goalId = id ?? "";
      store.apply((h) => {
        let result;
        if (existing)
          result = updateGoal(
            h,
            existing.id,
            {
              outcome: draft.outcome.trim(),
              successCondition: draft.successCondition.trim(),
              constraints: draft.constraints,
              capabilityRef: draft.capabilityRef,
              startingRoute: cap?.playable ? draft.startingRoute : "none",
              nextAction: draft.nextAction,
            },
            "Goal wording or focus adapted. Task criteria and old evidence are unchanged.",
          );
        else {
          const created = createGoal(h, {
            outcome: draft.outcome,
            successCondition: draft.successCondition,
            constraints: draft.constraints,
            capabilityRef: draft.capabilityRef,
            startingRoute: cap?.playable ? draft.startingRoute : "none",
            nextAction: draft.nextAction,
          });
          result = created.history;
          goalId = created.goal.id;
        }
        result.goalDraft = null;
        return result;
      });
      navigate(`/goals/${goalId}`);
    } catch (e) {
      setError(message(e));
    }
  };
  if (id && !existing)
    return (
      <Empty title="That goal is not in this history.">
        Sample and personal records are separate.{" "}
        <Link to="/goals">Go to your goals.</Link>
      </Empty>
    );
  return (
    <>
      <Link to={existing ? `/goals/${id}` : "/goals"} className="back-link">
        <Icon name="ArrowRight" size={16} />
        Back to goals
      </Link>
      <PageHeading
        eyebrow="START WITH YOUR LIFE, NOT A TEST"
        title={
          existing
            ? "Make the goal fit you."
            : "What would you like to make easier?"
        }
      >
        One meaningful outcome. A small enough step. You can change your mind
        later.
      </PageHeading>
      <div className="editor-layout">
        <form className="panel goal-form" onSubmit={submit}>
          <fieldset disabled={store.readOnly} className="plain-fieldset">
            <span className="section-number">THE OUTCOME</span>
            <TextField
              label="What would you like to work toward?"
              required
              value={draft.outcome}
              onChange={(v) => set({ outcome: v })}
              placeholder="For example: make a useful restart card for a small project"
              hint="Keep it specific, low-risk, and free of identifying or sensitive details."
            />
            <TextField
              label="What would make this useful to you?"
              required
              multiline
              rows={3}
              value={draft.successCondition}
              onChange={(v) => set({ successCondition: v })}
              placeholder="I can use the card to resume the project and finish one bounded note."
              hint="An observable success condition, not a level or comparison with someone else."
            />
            <div className="form-divider" />
            <span className="section-number">A RELEVANT PERSPECTIVE</span>
            <SelectField
              label="Which capability would help?"
              value={draft.capabilityRef ?? ""}
              onChange={(ref) => {
                const c = capabilityByRef(ref);
                set({
                  capabilityRef: ref || null,
                  startingRoute: c?.playable
                    ? draft.startingRoute === "none"
                      ? "A"
                      : draft.startingRoute
                    : "none",
                });
              }}
              hint="Choose one, not all 24. You can also keep this goal unscored."
            >
              <option value="">Not sure / unscored goal</option>
              <optgroup label="Eight playable demo tracks">
                {capabilities
                  .filter((c) => c.playable)
                  .map((c) => (
                    <option key={c.ref} value={c.ref}>
                      {c.code} — {c.name}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Definitions only — unscored goal tracking">
                {capabilities
                  .filter((c) => !c.playable)
                  .map((c) => (
                    <option key={c.ref} value={c.ref}>
                      {c.code} — {c.name}
                    </option>
                  ))}
              </optgroup>
            </SelectField>
            {cap?.playable ? (
              <ChoiceGroup
                legend="Where would you like to begin?"
                value={draft.startingRoute}
                onChange={(v) => set({ startingRoute: v as FormCode })}
                hint="No route establishes ability in advance. Existing experience counts."
                options={[
                  {
                    value: "A",
                    label: "Try check A",
                    description: "One bounded starting example, at your pace.",
                  },
                  {
                    value: "B",
                    label: "Try changed case B",
                    description:
                      "For an experienced start. No beginner requirement.",
                  },
                  {
                    value: "P",
                    label: "Practise first",
                    description:
                      "Use guidance. Leave the starting point unknown.",
                  },
                ]}
              />
            ) : (
              <Notice>
                This goal can stay unscored. No baseline or assessment evidence
                will be invented.
              </Notice>
            )}
            <div className="form-divider" />
            <span className="section-number">MAKE ROOM FOR REAL LIFE</span>
            <TextField
              label="Resources or constraints to respect"
              multiline
              rows={2}
              value={draft.constraints}
              onChange={(v) => set({ constraints: v })}
              hint="For example: ordinary tools, flexible opportunities, or a smaller scope. No medical or personal history."
            />
            <TextField
              label="A useful next action"
              value={draft.nextAction}
              onChange={(v) => set({ nextAction: v })}
              placeholder="Choose a manageable first action, or decide after trying a task."
            />
            {error && (
              <Notice tone="amber" alert>
                {error}
              </Notice>
            )}
            <div className="form-actions">
              <Button type="submit">
                {existing ? "Save this adaptation" : "Create my goal"}
                <Icon name="ArrowRight" size={17} />
              </Button>
              <span className="small muted">
                Draft saved locally as you type.
              </span>
            </div>
          </fieldset>
        </form>
        <aside className="editor-aside">
          <div className="panel warm-panel">
            <Icon name="Sprout" size={30} />
            <h2>A goal, not a promise to be perfect.</h2>
            <ul className="gentle-list">
              <li>One goal is enough to begin.</li>
              <li>No schedule or weekly activity is required.</li>
              <li>Practice-first leaves the baseline unknown.</li>
              <li>Pausing or changing direction is allowed.</li>
            </ul>
          </div>
          <div className="aside-note">
            <Icon name="Shield" size={18} />
            <p>
              Keep private financial, health, relationship, and identifying
              details out. Browser storage is not a secure vault.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

export function Comparison({ attempts }: { attempts: Attempt[] }) {
  const [leftId, setLeftId] = useState(""),
    [rightId, setRightId] = useState("");
  const candidates = attempts.filter(
    (a) => a.kind === "check" && a.workflow === "reviewed" && a.reviews.length,
  );
  if (candidates.length < 2) return null;
  const left = candidates.find((a) => a.id === leftId),
    right = candidates.find((a) => a.id === rightId);
  const sameVersion =
    left &&
    right &&
    left.content.capabilityRef === right.content.capabilityRef &&
    left.content.rubricVersion === right.content.rubricVersion &&
    left.content.taskVersion === right.content.taskVersion &&
    left.content.sourceSha256 === right.content.sourceSha256;
  const lr = left && reviewForAttempt(left),
    rr = right && reviewForAttempt(right);
  return (
    <section className="panel section">
      <h2>Compare the context, not a score.</h2>
      <p className="muted">
        Choose two examples yourself. A/B cases are not validated equivalents; a
        correction or familiar key is not independent transfer.
      </p>
      <div className="two-fields">
        <SelectField label="First example" value={leftId} onChange={setLeftId}>
          <option value="">Choose an example</option>
          {candidates.map((a) => (
            <option key={a.id} value={a.id}>
              {a.content.code} {a.content.form} · {dateText(a.createdAt, true)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Second example"
          value={rightId}
          onChange={setRightId}
        >
          <option value="">Choose an example</option>
          {candidates
            .filter((a) => a.id !== leftId)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.content.code} {a.content.form} ·{" "}
                {dateText(a.createdAt, true)}
              </option>
            ))}
        </SelectField>
      </div>
      {left &&
        right &&
        (sameVersion ? (
          <>
            <Notice>
              These are historical criterion notes, not a calculated improvement
              or capability result. Check familiarity, assistance, task demands,
              and adaptations.
            </Notice>
            <div className="table-scroll">
              <table>
                <caption>
                  Shared criterion notes for the selected examples
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Criterion</th>
                    <th scope="col">First example</th>
                    <th scope="col">Second example</th>
                  </tr>
                </thead>
                <tbody>
                  {left.content.criteria
                    .filter((c) =>
                      right.content.criteria.some((x) => x.id === c.id),
                    )
                    .map((c) => (
                      <tr key={c.id}>
                        <th scope="row">{c.text}</th>
                        <td>{lr?.criteria[c.id] ?? "unknown"}</td>
                        <td>{rr?.criteria[c.id] ?? "unknown"}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p className="small muted">
              First: {lr?.context.familiarity}, {lr?.context.assistance},{" "}
              {lr?.context.comparability}. Second: {rr?.context.familiarity},{" "}
              {rr?.context.assistance}, {rr?.context.comparability}.
            </p>
          </>
        ) : (
          <Notice tone="amber">
            Comparison not established: the capability, content, task version,
            or rubric version differs. Both original examples remain intact.
          </Notice>
        ))}
    </section>
  );
}

export function GoalDetail({ id }: { id: string }) {
  const store = useStore(),
    data = store.data!,
    goal = data.goals.find((g) => g.id === id),
    [error, setError] = useState("");
  if (!goal)
    return (
      <Empty title="That goal is not in this history.">
        Sample and personal work stay separate.{" "}
        <Link to="/goals">Go to your goals.</Link>
      </Empty>
    );
  const cap = capabilityByRef(goal.capabilityRef),
    suggestion = suggestedNext(data, goal);
  const physicalPaused = cap?.code === "PHY-01" && movementChecksPaused(data);
  const attempts = data.attempts.filter((a) => a.goalId === id),
    reviews = data.goalReviews.filter((r) => r.goalId === id);
  const status = (value: "active" | "paused") => {
    try {
      store.apply((h) =>
        updateGoal(
          h,
          id,
          { status: value },
          value === "paused"
            ? "Paused by choice; no penalty."
            : "Resumed by choice.",
        ),
      );
    } catch (e) {
      setError(message(e));
    }
  };
  return (
    <>
      <Link to="/goals" className="back-link">
        <Icon name="ArrowRight" size={16} />
        My goals
      </Link>
      <PageHeading
        eyebrow="AN OUTCOME THAT MATTERS TO YOU"
        title={goal.outcome}
        action={
          <Link to={`/goals/${id}/edit`} className="button button-secondary">
            Adapt goal
            <Icon name="Settings2" size={16} />
          </Link>
        }
      >
        <Tag tone={goal.status === "active" ? "sage" : "neutral"}>
          {goal.status === "achieved"
            ? "Achieved · user-reported"
            : goal.status === "changed"
              ? "Priorities changed"
              : goal.status}
        </Tag>
        {cap && (
          <span className="inline-cap">
            {cap.code} · {cap.name}
          </span>
        )}
      </PageHeading>
      {error && (
        <Notice tone="amber" alert>
          {error}
        </Notice>
      )}
      <div className="goal-detail-grid">
        <section className="panel">
          <p className="eyebrow">WHAT WOULD MAKE THIS USEFUL</p>
          <h2 className="goal-success">{goal.successCondition}</h2>
          {goal.constraints && (
            <p className="muted">Respecting: {goal.constraints}</p>
          )}
          <p className="small muted">
            Created {dateText(goal.createdAt)}. Starting evidence is never
            assumed; practice-first can leave it unknown.
          </p>
          <div className="button-row">
            <Link
              to={`/goals/${id}/review`}
              className="button button-secondary"
            >
              <Icon name="NotebookPen" size={17} />
              Review usefulness & burden
            </Link>
            {goal.status === "active" ? (
              <Button
                variant="ghost"
                disabled={store.readOnly}
                onClick={() => status("paused")}
              >
                <Icon name="Pause" size={16} />
                Pause goal
              </Button>
            ) : (
              <Button
                variant="ghost"
                disabled={store.readOnly}
                onClick={() => status("active")}
              >
                Resume goal
              </Button>
            )}
          </div>
        </section>
        <section className="next-step-card">
          <span className="eyebrow">A USEFUL NEXT ACTION</span>
          <h2>
            {physicalPaused
              ? "Movement checks remain paused."
              : goal.nextAction || suggestion.label}
          </h2>
          <p>{suggestion.description}</p>
          {goal.status === "active" ? (
            <Link className="button button-primary" to={suggestion.route}>
              {suggestion.label}
              <Icon name="ArrowRight" size={17} />
            </Link>
          ) : (
            <p className="small">
              This goal is not active. Its history is still here.
            </p>
          )}
        </section>
      </div>
      <section className="section">
        <div className="section-heading">
          <h2>Your development loop</h2>
          <span className="small muted">A guide, not a completion quota</span>
        </div>
        <ol className="loop-list">
          {[
            ["Target", "Choose", "A meaningful outcome"],
            ["Compass", "Try", "A suitable starting point"],
            ["Wrench", "Practise", "One specific bottleneck"],
            ["Route", "Apply", "Something useful"],
            ["NotebookPen", "Reflect", "What helped, and at what cost?"],
          ].map(([icon, title, desc]) => (
            <li key={title}>
              <span>
                <Icon name={icon} size={19} />
              </span>
              <strong>{title}</strong>
              <small>{desc}</small>
            </li>
          ))}
        </ol>
      </section>
      {cap?.playable ? (
        <section className="section">
          <div className="section-heading">
            <h2>Choose what helps next</h2>
            <Link to={`/capabilities/${cap.code}`} className="text-link">
              Read the scope
              <Icon name="ArrowUpRight" size={15} />
            </Link>
          </div>
          <div className="activity-options">
            {[
              ["A", "Check A", "A bounded starting example."],
              [
                "B",
                "Changed case B",
                "Available without a beginner requirement.",
              ],
              [
                "P",
                "Targeted practice",
                "Guidance and corrections are welcome.",
              ],
              [
                "APP",
                "Apply to your goal",
                "Useful application, no performance band.",
              ],
            ]
              .filter(
                ([form]) =>
                  !(cap.code === "PHY-01" && movementChecksPaused(data)) ||
                  form === "P",
              )
              .map(([form, title, desc]) => (
                <Link
                  key={form}
                  className="activity-option"
                  to={`/tasks/${cap.code}/${form}?goal=${id}`}
                >
                  <Tag
                    tone={form === "P" || form === "APP" ? "sage" : "neutral"}
                  >
                    {form === "APP" ? "Apply" : form}
                  </Tag>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                  <Icon name="ArrowRight" size={17} />
                </Link>
              ))}
          </div>
        </section>
      ) : (
        <Notice>
          {cap ? "Not included in this demo’s assessment pack. " : ""}Keep this
          as unscored goal tracking. You can record a next action and reflect
          without inventing assessment evidence.
        </Notice>
      )}
      <section className="section">
        <div className="section-heading">
          <h2>Work and feedback</h2>
          <span className="small muted">Dated examples, not mastery</span>
        </div>
        {attempts.length ? (
          <div className="panel rows-panel">
            {[...attempts].reverse().map((a) => (
              <AttemptRow key={a.id} attempt={a} />
            ))}
          </div>
        ) : (
          <div className="panel muted">
            No activity recorded yet. That says nothing about your existing
            ability.
          </div>
        )}
      </section>
      <Comparison attempts={attempts} />
      {reviews.length > 0 && (
        <section className="section">
          <h2>What you noticed</h2>
          <div className="review-notes">
            {[...reviews].reverse().map((r) => (
              <article className="panel" key={r.id}>
                <div className="card-eyebrow">
                  <Tag>{r.decision}</Tag>
                  <span className="small muted">
                    {dateText(r.createdAt, true)}
                  </span>
                </div>
                <h3>
                  {r.usefulness === "helpful"
                    ? "Helpful"
                    : r.usefulness === "unsure"
                      ? "Still exploring"
                      : "Not helpful yet"}{" "}
                  · burden {r.burden}
                </h3>
                <p className="preserve-text">
                  {r.observation || "No additional note."}
                </p>
                {r.nextAction && (
                  <p>
                    <strong>Next:</strong> {r.nextAction}
                  </p>
                )}
                <small className="muted">
                  User-reported usefulness, not a verified outcome.
                </small>
              </article>
            ))}
          </div>
        </section>
      )}
      <details className="panel history-details">
        <summary>Goal wording and decision history</summary>
        {goal.revisions.map((r) => (
          <div className="revision" key={r.id}>
            <strong>
              {dateText(r.at, true)} · {r.reason}
            </strong>
            <p>{r.outcome}</p>
            <p className="small muted">
              Success: {r.successCondition} · Status: {r.status}
            </p>
          </div>
        ))}
      </details>
    </>
  );
}

export function GoalReviewPage({ id }: { id: string }) {
  const store = useStore(),
    data = store.data!,
    goal = data.goals.find((g) => g.id === id),
    [error, setError] = useState("");
  const fallback: GoalReviewDraft = {
    goalId: id,
    usefulness: "unsure",
    burden: "manageable",
    observation: "",
    evidenceAttemptIds: [],
    decision: "continue",
    nextAction: goal?.nextAction ?? "",
    adaptedOutcome: goal?.outcome ?? "",
    adaptedSuccessCondition: goal?.successCondition ?? "",
  };
  useEffect(() => {
    if (goal && !store.readOnly && store.data?.goalReviewDraft?.goalId !== id)
      store.apply((h) => ({
        ...h,
        updatedAt: now(),
        goalReviewDraft: fallback,
      }));
  }, [id, store.mode, store.readOnly]);
  if (!goal)
    return (
      <Empty title="That goal is not available here.">
        <Link to="/goals">Go to your goals.</Link>
      </Empty>
    );
  const draft =
    data.goalReviewDraft?.goalId === id ? data.goalReviewDraft : fallback;
  const set = (patch: Partial<GoalReviewDraft>) => {
    try {
      store.apply((h) => ({
        ...h,
        updatedAt: now(),
        goalReviewDraft: {
          ...(h.goalReviewDraft?.goalId === id ? h.goalReviewDraft : fallback),
          ...patch,
        },
      }));
    } catch (e) {
      setError(message(e));
    }
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      const {
        goalId: _,
        adaptedOutcome,
        adaptedSuccessCondition,
        ...input
      } = draft;
      store.apply((h) =>
        saveGoalReview(h, id, input, {
          outcome: adaptedOutcome.trim(),
          successCondition: adaptedSuccessCondition.trim(),
        }),
      );
      navigate(`/goals/${id}`);
    } catch (e) {
      setError(message(e));
    }
  };
  const attempts = data.attempts.filter((a) => a.goalId === id);
  return (
    <>
      <Link className="back-link" to={`/goals/${id}`}>
        <Icon name="ArrowRight" size={16} />
        Back to goal
      </Link>
      <PageHeading eyebrow="A MOMENT TO NOTICE" title="Was it useful?">
        No weekly requirement. Reflect when it helps, then choose what fits
        next.
      </PageHeading>
      <div className="editor-layout">
        <form className="panel" onSubmit={submit}>
          <fieldset className="plain-fieldset" disabled={store.readOnly}>
            <div className="review-goal-reference">
              <span className="tiny-label">YOUR OUTCOME</span>
              <strong>{goal.outcome}</strong>
              <p>{goal.successCondition}</p>
            </div>
            <ChoiceGroup
              legend="How useful has this been?"
              value={draft.usefulness}
              onChange={(v) =>
                set({ usefulness: v as GoalReviewDraft["usefulness"] })
              }
              options={[
                {
                  value: "helpful",
                  label: "Helpful",
                  description: "Something became easier or more useful.",
                },
                {
                  value: "unsure",
                  label: "Unsure",
                  description: "I need another approach or more time.",
                },
                {
                  value: "not-yet",
                  label: "Not helpful yet",
                  description: "That is useful feedback about the system too.",
                },
              ]}
            />
            <SelectField
              label="How did the documentation burden feel?"
              value={draft.burden}
              onChange={(v) => set({ burden: v as GoalReviewDraft["burden"] })}
            >
              <option value="light">Light</option>
              <option value="manageable">Manageable</option>
              <option value="too-much">Too much</option>
            </SelectField>
            <TextField
              label="What helped, changed, or did not help?"
              multiline
              value={draft.observation}
              onChange={(v) => set({ observation: v })}
              hint="A short, non-sensitive observation is enough. No proof of feelings or private circumstances is needed."
            />
            {attempts.length > 0 && (
              <fieldset className="evidence-picker">
                <legend>Relevant activity, if useful</legend>
                {attempts.map((a) => (
                  <CheckField
                    key={a.id}
                    checked={draft.evidenceAttemptIds.includes(a.id)}
                    onChange={(checked) =>
                      set({
                        evidenceAttemptIds: checked
                          ? [...draft.evidenceAttemptIds, a.id]
                          : draft.evidenceAttemptIds.filter((v) => v !== a.id),
                      })
                    }
                  >
                    {a.content.title} · {a.kind} · {dateText(a.createdAt)}
                  </CheckField>
                ))}
              </fieldset>
            )}
            <SelectField
              label="What would you like to do next?"
              value={draft.decision}
              onChange={(v) =>
                set({ decision: v as GoalReviewDraft["decision"] })
              }
            >
              <option value="continue">Continue</option>
              <option value="adapt">Adapt the goal or approach</option>
              <option value="pause">Pause</option>
              <option value="finish">
                Finish — chosen outcome achieved by my report
              </option>
              <option value="change">Close — priorities changed</option>
            </SelectField>
            {draft.decision === "adapt" && (
              <>
                <TextField
                  label="Adapted outcome"
                  required
                  value={draft.adaptedOutcome}
                  onChange={(v) => set({ adaptedOutcome: v })}
                />
                <TextField
                  label="Adapted success condition"
                  required
                  multiline
                  rows={3}
                  value={draft.adaptedSuccessCondition}
                  onChange={(v) => set({ adaptedSuccessCondition: v })}
                />
                <Notice>
                  The previous wording remains in history. This does not change
                  a published task’s passing criteria.
                </Notice>
              </>
            )}
            <TextField
              label="One useful next action"
              required={["continue", "adapt"].includes(draft.decision)}
              value={draft.nextAction}
              onChange={(v) => set({ nextAction: v })}
              placeholder="Keep the useful part, reduce the burden, or choose another approach."
            />
            {error && (
              <Notice tone="amber" alert>
                {error}
              </Notice>
            )}
            <div className="form-actions">
              <Button type="submit">
                Save my review
                <Icon name="Check" size={17} />
              </Button>
              <span className="small muted">
                Draft autosaves in this browser.
              </span>
            </div>
          </fieldset>
        </form>
        <aside className="editor-aside">
          <div className="panel warm-panel">
            <Icon name="Flower2" size={32} />
            <h2>Progress can change shape.</h2>
            <p>
              Rest, rescoping, asking for help, and letting go can all be
              sensible decisions.
            </p>
            <p>
              A useful outcome matters more than more records. If documentation
              feels heavy, make the next entry smaller.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

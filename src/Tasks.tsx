import { useEffect, useState } from "react";
import {
  attributes,
  capabilityByCode,
  capabilityByRef,
  CONTENT_VERSION,
  familyByCode,
  getTask,
} from "./data/catalogue";
import { fixtureLabel } from "./data/fixtures";
import {
  bandEligibility,
  bands,
  capabilityEvidence,
  currentTaskBand,
  defaultContext,
  familiarityFor,
  fullReference,
  movementChecksPaused,
  now,
  patchDraft,
  revealPracticeExample,
  reviewForAttempt,
  saveReview,
  setWorkflow,
  startAttempt,
  startCorrection,
  submitAttempt,
  workflowLabels,
} from "./model";
import { useStore } from "./store";
import type {
  Attempt,
  AttemptContext,
  Band,
  CriterionState,
  FormCode,
  Review,
} from "./types";
import { AttemptRow } from "./pages";
import { Comparison } from "./Goals";
import {
  Button,
  CheckField,
  ChoiceGroup,
  dateText,
  Dialog,
  Empty,
  Icon,
  Link,
  Markdown,
  navigate,
  Notice,
  PageHeading,
  SelectField,
  Tag,
  TextField,
} from "./components/ui";

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "That action could not be saved.";
const formLabels: Record<FormCode, string> = {
  A: "Check A",
  B: "Changed case B",
  P: "Targeted practice",
  APP: "Application",
};
function kindLabel(a: Attempt) {
  return a.purpose === "correction"
    ? "Correction · practice only"
    : a.kind === "check"
      ? formLabels[a.content.form]
      : a.kind === "practice"
        ? "Practice · no performance band"
        : "Application · no performance band";
}

export function CapabilityPage({ code }: { code: string }) {
  const { data } = useStore();
  const cap = capabilityByCode(code);
  if (!cap)
    return (
      <Empty title="That capability is not in this catalogue.">
        <Link to="/explore">Explore the definitions.</Link>
      </Empty>
    );
  const attr = attributes.find((a) => a.code === cap.attribute)!,
    family = familyByCode(code);
  const evidence = capabilityEvidence(data!, cap.ref),
    paused = code === "PHY-01" && movementChecksPaused(data!);
  const examples = data!.attempts.filter(
    (a) => a.content.capabilityRef === cap.ref,
  );
  return (
    <>
      <Link to={`/explore?attribute=${cap.attribute}`} className="back-link">
        <Icon name="ArrowRight" size={16} />
        {attr.name}
      </Link>
      <PageHeading
        eyebrow={`${cap.code} · ${attr.name.toUpperCase()}`}
        title={cap.name}
      >
        {cap.definition}
      </PageHeading>
      {!cap.playable ? (
        <section className="panel">
          <Tag>Definition only</Tag>
          <h2>Not included in this demo’s assessment pack</h2>
          <p>
            This is not failed, required, or locked. Its definition stays
            visible; no assessment or baseline evidence will be invented.
          </p>
          <Link
            to={`/goals/new?cap=${code}`}
            className="button button-secondary"
          >
            Track an unscored goal
            <Icon name="ArrowRight" size={16} />
          </Link>
        </section>
      ) : (
        <>
          <Notice title="A narrow, honest claim">{family!.scope}</Notice>
          <div className="section-heading section">
            <h2>Choose one useful activity</h2>
            <span className="small muted">
              Practice-first and experienced starts are welcome.
            </span>
          </div>
          {paused && (
            <Notice tone="amber" title="Movement checks are paused">
              An unsuitable activity or safety stop is recorded in this history.
              No repeat or new movement is suggested. Leave this track or use
              planning-only practice if useful.
            </Notice>
          )}
          <div className="activity-options">
            {(["A", "B", "P", "APP"] as FormCode[])
              .filter((form) => !paused || form === "P")
              .map((form) => (
                <Link
                  key={form}
                  to={`/tasks/${code}/${form}`}
                  className="activity-option"
                >
                  <Tag
                    tone={form === "P" || form === "APP" ? "sage" : "neutral"}
                  >
                    {form === "APP" ? "Apply" : form}
                  </Tag>
                  <h3>{formLabels[form]}</h3>
                  <p>{getTask(code, form).title}</p>
                  <Icon name="ArrowRight" size={17} />
                </Link>
              ))}
          </div>
          <section className="section panel">
            <p className="eyebrow">EVIDENCE, NOT AN ATTRIBUTE SCORE</p>
            <h2>{evidence.label}</h2>
            <p>
              No best, latest, or averaged attempt is turned into a capability
              result. All examples stay scoped and dated.
            </p>
            {evidence.mixed && (
              <Notice tone="amber">
                Shared criterion notes vary across potentially comparable
                examples. Review task demands, conditions, and support. This is
                not an automatic claim of regression.
              </Notice>
            )}
            {evidence.versionNotes && (
              <Notice>
                Some task/content versions differ. Cross-version comparability
                is not established.
              </Notice>
            )}
            <p className="small muted">
              {cap.ref} · Definition v1.1 · Demo pack {CONTENT_VERSION}
            </p>
          </section>
          {examples.length > 0 && (
            <section className="section">
              <h2>Dated examples and activity</h2>
              <div className="panel rows-panel">
                {[...examples].reverse().map((a) => (
                  <AttemptRow key={a.id} attempt={a} />
                ))}
              </div>
            </section>
          )}
          <Comparison attempts={examples} />
          <div className="section">
            <Link
              to={`/goals/new?cap=${code}`}
              className="button button-secondary"
            >
              Connect this to a goal
              <Icon name="Target" size={17} />
            </Link>
          </div>
        </>
      )}
    </>
  );
}

export function TaskPage({
  code,
  form,
  initialGoal,
}: {
  code: string;
  form: string;
  initialGoal?: string;
}) {
  const store = useStore(),
    data = store.data!,
    cap = capabilityByCode(code),
    [goalId, setGoalId] = useState(initialGoal ?? ""),
    [suitability, setSuitability] = useState("not-confirmed"),
    [error, setError] = useState("");
  if (!cap?.playable || !["A", "B", "P", "APP"].includes(form))
    return (
      <Empty title="That activity is not in the published demo pack.">
        <Link to="/explore">Return to the catalogue.</Link>
      </Empty>
    );
  const task = getTask(code, form as FormCode),
    movement = code === "PHY-01" && form !== "P",
    paused = movement && movementChecksPaused(data);
  const begin = (unsuitable = false) => {
    setError("");
    try {
      let id = "";
      store.apply((h) => {
        const created = startAttempt(
          h,
          code,
          form as FormCode,
          goalId || null,
          {
            suitability: movement
              ? unsuitable
                ? "unsuitable"
                : "suitable"
              : "not-confirmed",
          },
        );
        id = created.attempt.id;
        return unsuitable
          ? setWorkflow(
              created.history,
              id,
              "not-applicable",
              "The familiar-movement method is unsuitable or uncertain in this context. No private explanation is needed; no repeat is suggested.",
            )
          : created.history;
      });
      navigate(`/attempts/${id}`);
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <>
      <Link className="back-link" to={`/capabilities/${code}`}>
        <Icon name="ArrowRight" size={16} />
        {cap.name}
      </Link>
      <PageHeading
        eyebrow={`${code} · ${formLabels[form as FormCode]}`}
        title={task.title}
      >
        {task.scope}
      </PageHeading>
      <div className="task-layout">
        <section className="panel task-instructions">
          <div className="card-eyebrow">
            <Tag tone={task.kind === "check" ? "neutral" : "sage"}>
              {task.kind === "check" ? "A/B Check" : `${task.kind} · no band`}
            </Tag>
            <span className="small muted">Self-paced</span>
          </div>
          <Notice
            tone={
              ["PHY", "EMT", "SOC", "FIN"].includes(code.slice(0, 3))
                ? "amber"
                : "sage"
            }
            title="Boundaries and choice"
          >
            {task.safety}
          </Notice>
          <div className="task-prompt">
            <Markdown text={task.prompt} />
          </div>
          <h2>
            {task.kind === "check"
              ? "Published essential criteria"
              : "Reflection prompts, not a formal assessment"}
          </h2>
          <ul className="criteria-preview">
            {task.criteria.map((c) => (
              <li key={c.id}>
                <span>{c.id}</span>
                {c.text}
              </li>
            ))}
          </ul>
          {task.kind === "check" && task.extension && (
            <details className="extension-details">
              <summary>Optional Strong extension—not required</summary>
              <Markdown text={task.extension} />
              <p className="small muted">
                This remains a task result only. No extra reward or
                general-ability claim.
              </p>
            </details>
          )}
        </section>
        <aside className="task-start-card panel">
          <p className="eyebrow">MAKE IT RELEVANT</p>
          <h2>
            {task.kind === "check"
              ? "One example. No verdict on you."
              : "Practise with room to learn."}
          </h2>
          <p className="muted">
            {task.kind === "check"
              ? "Your original response will be preserved before the key or example is shown. Different valid responses are welcome."
              : "Hints and corrections belong here. You will get criterion feedback, not a performance band."}
          </p>
          <p className="small muted">{task.estimate}</p>
          <SelectField
            label="Connect to a goal"
            value={goalId}
            onChange={setGoalId}
          >
            <option value="">Standalone exploration</option>
            {data.goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.outcome}
                {g.status !== "active" ? ` (${g.status})` : ""}
              </option>
            ))}
          </SelectField>
          {movement && !paused && (
            <ChoiceGroup
              legend="Is this existing ordinary action suitable?"
              value={suitability}
              onChange={setSuitability}
              hint="This is not medical clearance. Do not attempt a new movement to satisfy HLS."
              options={[
                {
                  value: "suitable",
                  label: "Already familiar and comfortable",
                  description:
                    "I use my normal stable setup and usual support.",
                },
                {
                  value: "unsuitable",
                  label: "Unsuitable, uncomfortable, or unsure",
                  description:
                    "Leave movement unassessed. No repeat or explanation is needed.",
                },
              ]}
            />
          )}
          {paused ? (
            <Notice tone="amber">
              Movement checks remain paused after a safety stop or unsuitable
              method. No repeat or new movement is suggested. You can leave this
              track.
            </Notice>
          ) : movement && suitability === "unsuitable" ? (
            <Button
              variant="secondary"
              disabled={store.readOnly}
              onClick={() => begin(true)}
            >
              Leave movement unassessed
            </Button>
          ) : (
            <Button
              disabled={
                store.readOnly || (movement && suitability !== "suitable")
              }
              onClick={() => begin()}
            >
              {task.kind === "check"
                ? "Begin this check"
                : task.kind === "practice"
                  ? "Begin practice"
                  : "Begin application"}
              <Icon name="ArrowRight" size={17} />
            </Button>
          )}
          {error && (
            <Notice tone="amber" alert>
              {error}
            </Notice>
          )}
          <p className="small muted">
            No baseline is assumed. Ordinary access tools and extra time are
            welcome. You can pause, skip, or stop.
          </p>
          <details className="version-details">
            <summary>Content reference</summary>
            <p>
              {task.capabilityRef}
              <br />
              {task.taskId}@{task.taskVersion}
              <br />
              {task.rubricId}@{task.rubricVersion}
            </p>
          </details>
        </aside>
      </div>
    </>
  );
}

export function ContextFields({
  value,
  onChange,
  minimumFamiliarity = "first-exposure",
  physical = false,
  showFamiliarity = true,
}: {
  value: AttemptContext;
  onChange: (c: AttemptContext) => void;
  minimumFamiliarity?: AttemptContext["familiarity"];
  physical?: boolean;
  showFamiliarity?: boolean;
}) {
  const change = (patch: Partial<AttemptContext>) =>
    onChange({ ...value, ...patch });
  const ranks = { "first-exposure": 0, "seen-task": 1, "seen-key": 2 };
  return (
    <div className="context-fields">
      {showFamiliarity && (
        <SelectField
          label="Familiarity before this attempt"
          value={value.familiarity}
          onChange={(v) =>
            change({ familiarity: v as AttemptContext["familiarity"] })
          }
          hint="Already read this pack or key? Mark that honestly. Familiar practice is still useful."
        >
          <option
            value="first-exposure"
            disabled={ranks[minimumFamiliarity] > 0}
          >
            First exposure
          </option>
          <option value="seen-task" disabled={ranks[minimumFamiliarity] > 1}>
            Task already seen
          </option>
          <option value="seen-key">Key/example already seen</option>
        </SelectField>
      )}
      <TextField
        label="Tools or ordinary access aids used"
        value={value.tools}
        onChange={(v) => change({ tools: v })}
        hint="Notes, a permitted calculator, screen reader, dictation, or usual supports are not automatic penalties."
      />
      <SelectField
        label="Target assistance"
        value={value.assistance}
        onChange={(v) =>
          change({ assistance: v as AttemptContext["assistance"] })
        }
      >
        <option value="S0">
          S0 — target steps performed with permitted tools/access
        </option>
        <option value="S1">S1 — wording/interface clarification only</option>
        <option value="S2">S2 — important method prompts or examples</option>
        <option value="S3">
          S3 — important target decisions/output supplied
        </option>
      </SelectField>
      <SelectField
        label="Outside AI use, if any"
        value={value.aiUse}
        onChange={(v) => change({ aiUse: v as AttemptContext["aiUse"] })}
      >
        <option value="none">None disclosed</option>
        <option value="access-language">
          Language/access help, not target answers
        </option>
        <option value="answer-help">Supplied target answers or drafting</option>
      </SelectField>
      {value.aiUse !== "none" && (
        <TextField
          label="Brief contribution note"
          value={value.aiDetails}
          onChange={(v) => change({ aiDetails: v })}
          hint="What it helped with—not a private prompt or conversation. The app itself calls no AI service."
        />
      )}
      <CheckField
        checked={value.keyUsedForAnswer}
        onChange={(v) => change({ keyUsedForAnswer: v })}
      >
        The key/example supplied target steps for this response. Keep it as
        assisted practice.
      </CheckField>
      <SelectField
        label="Adaptation"
        value={value.adaptation}
        onChange={(v) =>
          change({
            adaptation: v as AttemptContext["adaptation"],
            ...(v === "changed-target"
              ? { comparability: "not-comparable" as const }
              : {}),
          })
        }
      >
        <option value="none">No adaptation noted</option>
        <option value="access">Removed an irrelevant access barrier</option>
        <option value="changed-target">Changed what the task assesses</option>
      </SelectField>
      {value.adaptation !== "none" && (
        <TextField
          label="Adaptation note"
          value={value.adaptationNote}
          onChange={(v) => change({ adaptationNote: v })}
          hint="Describe the task change, not a diagnosis or private reason."
        />
      )}
      <SelectField
        label="Comparison context"
        value={value.comparability}
        onChange={(v) =>
          change({ comparability: v as AttemptContext["comparability"] })
        }
      >
        <option value="same-target">
          Same target criteria; context still needs review
        </option>
        <option value="narrowed">
          Narrower description, limited comparison
        </option>
        <option value="not-comparable">
          Not comparable to the original claim
        </option>
      </SelectField>
      {(value.comparability !== "same-target" ||
        value.adaptation === "changed-target") && (
        <TextField
          label="Narrowed description or comparison limit"
          value={value.narrowedScope}
          onChange={(v) => change({ narrowedScope: v })}
          hint="An adapted route is not automatically a scientifically equivalent test."
        />
      )}
      {physical && (
        <Notice>
          Usual supports are allowed. Actual movement stays self-reported for
          this particular task. If unsuitable or uncomfortable, stop and leave
          it unassessed.
        </Notice>
      )}
    </div>
  );
}

function NonResultControls({
  attempt,
  onError,
}: {
  attempt: Attempt;
  onError: (error: string) => void;
}) {
  const store = useStore(),
    [dialog, setDialog] = useState<"not-applicable" | "withdrawn" | null>(null),
    [reason, setReason] = useState("Not relevant to this goal or context");
  const change = (
    workflow: "skipped" | "safety-stopped" | "not-applicable" | "withdrawn",
    note = "",
  ) => {
    try {
      store.apply((h) => setWorkflow(h, attempt.id, workflow, note));
      setDialog(null);
    } catch (e) {
      onError(errorText(e));
    }
  };
  const working = ["doing", "paused", "submitted"].includes(attempt.workflow);
  return (
    <>
      <div className="non-result-controls">
        {working && (
          <>
            <Button
              variant="ghost"
              disabled={store.readOnly}
              onClick={() => change("skipped")}
            >
              Skip this task
            </Button>
            <Button
              variant="ghost"
              disabled={store.readOnly}
              onClick={() => setDialog("not-applicable")}
            >
              Not Applicable
            </Button>
            <Button
              variant="caution"
              disabled={store.readOnly}
              onClick={() =>
                change(
                  "safety-stopped",
                  "Stopped for safety or discomfort. No private reason was requested; no performance band.",
                )
              }
            >
              <Icon name="Pause" size={16} />
              Stop for safety
            </Button>
          </>
        )}
        {!["withdrawn", "safety-stopped", "skipped", "not-applicable"].includes(
          attempt.workflow,
        ) && (
          <Button
            variant="ghost"
            disabled={store.readOnly}
            onClick={() => setDialog("withdrawn")}
          >
            Withdraw from current evidence
          </Button>
        )}
      </div>
      {dialog && (
        <Dialog
          title={
            dialog === "not-applicable"
              ? "Leave this task unassessed"
              : "Withdraw this activity?"
          }
          onClose={() => setDialog(null)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setDialog(null)}>
                Keep as is
              </Button>
              <Button
                variant="caution"
                disabled={store.readOnly}
                onClick={() =>
                  change(
                    dialog,
                    dialog === "not-applicable"
                      ? reason
                      : "Withdrawn by choice; historical original/reviews retained, not current evidence.",
                  )
                }
              >
                {dialog === "not-applicable"
                  ? "Record Not Applicable"
                  : "Confirm withdrawal"}
              </Button>
            </>
          }
        >
          <p>
            {dialog === "not-applicable"
              ? "This is a non-result, not a lack of ability. A non-sensitive reason is enough."
              : "It will not support current evidence. The original text and any historical reviews remain traceable. This does not erase text; Your data has confirmed erase controls."}
          </p>
          {dialog === "not-applicable" && (
            <SelectField
              label="Reason without private details"
              value={reason}
              onChange={setReason}
            >
              <option>Not relevant to this goal or context</option>
              <option>Method or prompt is unsuitable</option>
              <option>No suitable access route available</option>
              <option>Prefer not to share further context</option>
            </SelectField>
          )}
        </Dialog>
      )}
    </>
  );
}

export function AttemptPage({
  id,
  editReview = false,
}: {
  id: string;
  editReview?: boolean;
}) {
  const store = useStore(),
    attempt = store.data!.attempts.find((a) => a.id === id);
  if (!attempt)
    return (
      <Empty title="That activity is not in this history.">
        Personal and fictional sample records stay separate.{" "}
        <Link to="/history">Open your journey.</Link>
      </Empty>
    );
  if (["doing", "paused"].includes(attempt.workflow))
    return <DraftWorkspace key={id} attempt={attempt} />;
  if (
    attempt.workflow === "submitted" ||
    (attempt.workflow === "reviewed" && editReview)
  )
    return <SelfCheckWorkspace key={`${id}-review`} attempt={attempt} />;
  return <AttemptDetail key={`${id}-detail`} attempt={attempt} />;
}
function DraftWorkspace({ attempt }: { attempt: Attempt }) {
  const store = useStore(),
    [error, setError] = useState(""),
    [incompleteDialog, setIncompleteDialog] = useState(false);
  const patch = (value: { response?: string; context?: AttemptContext }) => {
    try {
      store.apply((h) => patchDraft(h, attempt.id, value));
    } catch (e) {
      setError(errorText(e));
    }
  };
  const submit = (complete: boolean) => {
    setError("");
    try {
      store.apply((h) => submitAttempt(h, attempt.id, complete));
      setIncompleteDialog(false);
    } catch (e) {
      setError(errorText(e));
    }
  };
  const paused = attempt.workflow === "paused";
  const pause = () => {
    try {
      store.apply((h) =>
        setWorkflow(h, attempt.id, paused ? "doing" : "paused"),
      );
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <>
      <Link
        className="back-link"
        to={
          attempt.goalId
            ? `/goals/${attempt.goalId}`
            : `/capabilities/${attempt.content.code}`
        }
      >
        <Icon name="ArrowRight" size={16} />
        {attempt.goalId ? "Back to goal" : "Back to capability"}
      </Link>
      <PageHeading
        eyebrow={`${attempt.content.code} · ${kindLabel(attempt)}`}
        title={attempt.content.title}
        action={
          <Button variant="secondary" disabled={store.readOnly} onClick={pause}>
            <Icon name={paused ? "ArrowRight" : "Pause"} size={16} />
            {paused ? "Resume saved work" : "Pause"}
          </Button>
        }
      >
        No timer. Your draft saves in this browser; check the save status before
        closing.
      </PageHeading>
      {paused && (
        <Notice title="Paused, without penalty">
          Your draft stays here. Resume when useful, skip, or leave the task
          unassessed.
        </Notice>
      )}
      {error && (
        <Notice tone="amber" alert>
          {error}
        </Notice>
      )}
      <div className="workspace-grid">
        <section className="panel task-instructions">
          <Tag>{kindLabel(attempt)}</Tag>
          <Notice tone={attempt.content.code === "PHY-01" ? "amber" : "sage"}>
            {attempt.content.safety}
          </Notice>
          <Markdown text={attempt.content.prompt} />
          <details className="criteria-details">
            <summary>What this task asks for</summary>
            <ul>
              {attempt.content.criteria.map((c) => (
                <li key={c.id}>{c.text}</li>
              ))}
            </ul>
            {attempt.kind === "check" && (
              <Markdown text={attempt.content.extension} />
            )}
          </details>
        </section>
        <section className="panel response-panel">
          <fieldset
            className="plain-fieldset"
            disabled={store.readOnly || paused}
          >
            <h2>
              {attempt.kind === "check"
                ? "Your original response"
                : "Your attempt or useful output"}
            </h2>
            <p className="muted small">
              Keep it task-relevant. Do not include identifying, health,
              financial, relationship, or third-party private details.
            </p>
            <SelectField
              label="Familiarity before this attempt"
              value={attempt.context.familiarity}
              onChange={(v) =>
                patch({
                  context: {
                    ...attempt.context,
                    familiarity: v as AttemptContext["familiarity"],
                  },
                })
              }
              hint="Already read the task or its key in the supplied pack? Mark it here. Familiar practice is still useful."
            >
              <option
                value="first-exposure"
                disabled={attempt.context.familiarity !== "first-exposure"}
              >
                First exposure
              </option>
              <option
                value="seen-task"
                disabled={attempt.context.familiarity === "seen-key"}
              >
                Task already seen
              </option>
              <option value="seen-key">Key/example already seen</option>
            </SelectField>
            <TextField
              label="Response or output"
              multiline
              rows={12}
              value={attempt.response}
              onChange={(response) => patch({ response })}
              maxLength={20000}
              placeholder="Work through the supplied task here, in your own usable format."
            />
            <details className="context-details">
              <summary>Tools, familiarity, help, and adaptations</summary>
              <ContextFields
                value={attempt.context}
                onChange={(context) => patch({ context })}
                minimumFamiliarity={attempt.context.familiarity}
                physical={attempt.content.code === "PHY-01"}
                showFamiliarity={false}
              />
            </details>
            {attempt.kind !== "check" && attempt.content.answer && (
              <div className="practice-example">
                {attempt.keyRevealedAt ? (
                  <>
                    <Tag tone="sage">
                      Teaching example · familiarity recorded
                    </Tag>
                    <Markdown text={attempt.content.answer} />
                  </>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      try {
                        store.apply((h) =>
                          revealPracticeExample(h, attempt.id),
                        );
                      } catch (e) {
                        setError(errorText(e));
                      }
                    }}
                  >
                    Save this draft & show teaching example
                    <Icon name="BookOpen" size={16} />
                  </Button>
                )}
              </div>
            )}
            <div className="form-actions">
              <Button
                onClick={() => submit(true)}
                disabled={!attempt.response.trim()}
              >
                {attempt.kind === "check"
                  ? "Preserve response & open self-check"
                  : "Preserve work & reflect"}
                <Icon name="ArrowRight" size={17} />
              </Button>
              <Button variant="ghost" onClick={() => setIncompleteDialog(true)}>
                Record incomplete / insufficient evidence
              </Button>
            </div>
            <p className="small muted">
              A check response becomes read-only before its key/example appears.
              A correction creates a new linked record.
            </p>
          </fieldset>
        </section>
      </div>
      <NonResultControls attempt={attempt} onError={setError} />
      {incompleteDialog && (
        <Dialog
          title="Keep this as incomplete evidence?"
          onClose={() => setIncompleteDialog(false)}
          actions={
            <>
              <Button
                variant="secondary"
                onClick={() => setIncompleteDialog(false)}
              >
                Keep working
              </Button>
              <Button onClick={() => submit(false)}>
                Preserve as incomplete
              </Button>
            </>
          }
        >
          <p>
            A blank or incomplete response is not Not Yet Shown. It receives no
            performance band. You can still view the reference and choose
            practice later.
          </p>
        </Dialog>
      )}
    </>
  );
}

function initialReview(attempt: Attempt): Omit<Review, "id" | "createdAt"> {
  const previous = reviewForAttempt(attempt);
  if (previous) {
    const { id: _, createdAt: __, ...rest } = structuredClone(previous);
    return rest;
  }
  const complete =
    !!attempt.submission?.completeEnough &&
    !!attempt.submission.response.trim();
  return {
    adequacy: complete ? "sufficient" : "insufficient",
    reason: complete ? "" : "The response was blank or explicitly incomplete.",
    criteria: Object.fromEntries(
      attempt.content.criteria.map((c) => [c.id, "unknown"]),
    ),
    band: null,
    extensionMet: false,
    extensionEvidence: "",
    bottleneck: "",
    nextAction: "",
    note: "",
    uncertain: false,
    context: structuredClone(attempt.submission?.context ?? attempt.context),
  };
}
function SelfCheckWorkspace({ attempt }: { attempt: Attempt }) {
  const store = useStore(),
    [error, setError] = useState("");
  useEffect(() => {
    if (!store.readOnly && !attempt.reviewDraft)
      store.apply((h) => {
        const next = structuredClone(h);
        next.updatedAt = now();
        next.attempts.find((a) => a.id === attempt.id)!.reviewDraft =
          initialReview(attempt);
        return next;
      });
  }, [attempt.id, store.readOnly]);
  const draft = attempt.reviewDraft ?? initialReview(attempt);
  const set = (patch: Partial<Omit<Review, "id" | "createdAt">>) => {
    try {
      store.apply((h) => {
        const next = structuredClone(h);
        next.updatedAt = now();
        const a = next.attempts.find((a) => a.id === attempt.id)!;
        a.reviewDraft = { ...(a.reviewDraft ?? initialReview(a)), ...patch };
        return next;
      });
    } catch (e) {
      setError(errorText(e));
    }
  };
  const eligible = bandEligibility(attempt, draft);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      store.apply((h) => saveReview(h, attempt.id, draft));
      navigate(`/attempts/${attempt.id}`);
    } catch (e) {
      setError(errorText(e));
    }
  };
  const incomplete =
    !attempt.submission?.completeEnough || !attempt.submission.response.trim();
  return (
    <>
      <PageHeading
        eyebrow={`${attempt.content.code} · YOUR OWN REVIEW, FOR THIS TASK ONLY`}
        title={
          attempt.kind === "check"
            ? "Notice what the attempt shows."
            : "What did this practice help with?"
        }
      >
        Compare with the published criteria. Nothing here automatically grades
        your writing or reasoning.
      </PageHeading>
      <Notice
        title={
          attempt.content.code === "PHY-01"
            ? "Self-reported movement, not observed performance"
            : "Self-checked, not independently reviewed"
        }
      >
        {attempt.content.scope} Familiar or coached work is not independent
        transfer.
      </Notice>
      <div className="self-check-grid section">
        <section className="panel">
          <p className="eyebrow">
            ORIGINAL · PRESERVED {dateText(attempt.submission!.submittedAt)}
          </p>
          <h2>Your response</h2>
          <pre className="original-response">
            {attempt.submission!.response || "(Blank / incomplete response)"}
          </pre>
          <p className="small muted">
            This original is read-only. Later corrections and reviews do not
            overwrite it.
          </p>
          <details className="version-details">
            <summary>Original context and content reference</summary>
            <p>{fullReference(attempt)}</p>
            <p>
              Familiarity: {attempt.submission!.context.familiarity} ·
              Assistance: {attempt.submission!.context.assistance}
              <br />
              Tools: {attempt.submission!.context.tools || "Not specified"}
              <br />
              AI disclosure: {attempt.submission!.context.aiUse}
            </p>
          </details>
        </section>
        <section className="panel reference-panel">
          <p className="eyebrow">PUBLISHED REFERENCE</p>
          <h2>
            {attempt.kind === "check" ? "Key or example" : "Teaching reference"}
          </h2>
          {attempt.content.answer ? (
            <Markdown text={attempt.content.answer} />
          ) : (
            <>
              <Markdown text={attempt.content.prompt} />
              <p className="muted">
                There is no single answer key for personal application.
              </p>
            </>
          )}
          <Notice>
            Examples are not required wording. A different valid COG itinerary
            or open response is acceptable if it satisfies the stated criteria.
            Answer matches do not prove authorship or general ability.
          </Notice>
        </section>
      </div>
      <form className="panel review-form section" onSubmit={submit}>
        <fieldset className="plain-fieldset" disabled={store.readOnly}>
          <div className="section-heading">
            <div>
              <p className="eyebrow">A LITTLE HONEST FEEDBACK</p>
              <h2>
                {attempt.kind === "check"
                  ? "Self-check this attempt"
                  : "Reflect without a performance band"}
              </h2>
            </div>
            <Tag tone="sage">Draft autosaves locally</Tag>
          </div>
          <SelectField
            label="Evidence adequacy"
            value={draft.adequacy}
            onChange={(v) =>
              set({
                adequacy: v as Review["adequacy"],
                band: null,
                reason: v === "sufficient" ? "" : draft.reason,
              })
            }
          >
            <option value="sufficient" disabled={incomplete}>
              Sufficient to review this task
            </option>
            <option value="insufficient">Insufficient Evidence</option>
            <option value="not-applicable">Not Applicable</option>
          </SelectField>
          {draft.adequacy !== "sufficient" && (
            <SelectField
              label="Non-result reason"
              value={draft.reason}
              onChange={(v) => set({ reason: v })}
            >
              <option value="">Choose a non-sensitive reason</option>
              {[
                "The response was blank or explicitly incomplete.",
                "The method or prompt was unsuitable.",
                "The action was not observable in this solo task.",
                "There is not enough evidence for the stated criteria.",
                "This does not apply to the chosen goal/context.",
                "Prefer not to share further context.",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </SelectField>
          )}
          {incomplete && (
            <Notice tone="amber">
              This original was recorded as incomplete. No performance band is
              available. A new suitable attempt can preserve additional work
              without rewriting this one.
            </Notice>
          )}
          <fieldset className="criterion-review">
            <legend>
              {attempt.kind === "check"
                ? "Essential criterion notes"
                : "Practice / application feedback"}
            </legend>
            <p className="small muted">
              Unknown is a valid answer. These notes are not averaged into a
              score.
            </p>
            {attempt.content.criteria.map((c) => (
              <fieldset className="criterion-row" key={c.id}>
                <legend>
                  <span>{c.id}</span>
                  {c.text}
                </legend>
                <div className="criterion-choices">
                  {[
                    ["met", "Met"],
                    ["not-yet", "Not yet met"],
                    ["unknown", "Unknown"],
                  ].map(([v, label]) => (
                    <label
                      key={v}
                      className={draft.criteria[c.id] === v ? "selected" : ""}
                    >
                      <input
                        type="radio"
                        name={`${attempt.id}-${c.id}`}
                        value={v}
                        checked={draft.criteria[c.id] === v}
                        onChange={() =>
                          set({
                            criteria: {
                              ...draft.criteria,
                              [c.id]: v as CriterionState,
                            },
                            band: null,
                          })
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </fieldset>
          <details className="context-details">
            <summary>
              Review or correct the context without changing the original
            </summary>
            <p className="small muted">
              This context is retained with this self-check revision. The
              original submission remains unchanged.
            </p>
            <ContextFields
              value={draft.context}
              onChange={(context) => set({ context, band: null })}
              minimumFamiliarity={attempt.submission!.context.familiarity}
              physical={attempt.content.code === "PHY-01"}
            />
          </details>
          {attempt.kind === "check" ? (
            <section className="band-section">
              <h3>Optional task-result band</h3>
              {!eligible.eligible && <Notice>{eligible.reason}</Notice>}
              <SelectField
                label="Self-chosen result for this task only"
                value={draft.band ?? ""}
                onChange={(v) => set({ band: v ? (v as Band) : null })}
                hint="No default band is assigned. Not Yet Shown is for a suitable, adequate attempt—not missing evidence."
              >
                <option value="">Leave without a performance band</option>
                {bands.map((b) => (
                  <option
                    key={b}
                    disabled={
                      !eligible.eligible ||
                      (["Functional", "Strong"].includes(b) &&
                        (attempt.content.criteria.some(
                          (c) => draft.criteria[c.id] !== "met",
                        ) ||
                          !["S0", "S1"].includes(draft.context.assistance)))
                    }
                  >
                    {b}
                  </option>
                ))}
              </SelectField>
              <details className="band-guide">
                <summary>What these task bands mean</summary>
                <ul>
                  <li>
                    Not Yet Shown: adequate suitable attempt, but meaningful
                    target performance not shown.
                  </li>
                  <li>
                    Developing: some parts shown; an essential requirement or
                    support need remains.
                  </li>
                  <li>
                    Functional: all essentials met with reasonable independence
                    under the stated tools/conditions.
                  </li>
                  <li>
                    Strong: Functional plus the published extension. Not a
                    whole-capability judgment.
                  </li>
                </ul>
              </details>
              {draft.band === "Strong" && (
                <>
                  <div className="extension-details">
                    <Markdown text={attempt.content.extension} />
                  </div>
                  <CheckField
                    checked={draft.extensionMet}
                    onChange={(v) => set({ extensionMet: v })}
                  >
                    The named extension was actually demonstrated.
                  </CheckField>
                  <TextField
                    label="Extension evidence"
                    value={draft.extensionEvidence}
                    onChange={(v) => set({ extensionEvidence: v })}
                    hint="A short task-relevant observation, not a broad claim or copied example."
                  />
                </>
              )}
            </section>
          ) : (
            <Notice>
              Practice and application receive feedback/status only. No
              performance band or capability claim will be created.
            </Notice>
          )}
          <div className="form-divider" />
          <h3>One bottleneck. One next step.</h3>
          <SelectField
            label="What would be useful to practise?"
            value={draft.bottleneck}
            onChange={(v) => set({ bottleneck: v })}
          >
            <option value="">No bottleneck chosen</option>
            {attempt.content.criteria.map((c) => (
              <option value={c.id} key={c.id}>
                {c.id} — {c.text}
              </option>
            ))}
            <option value="access">Task format or access</option>
            <option value="scope">A smaller scope</option>
            <option value="clarification">Clearer instructions</option>
          </SelectField>
          <div className="practice-focus">
            <Icon name="Wrench" size={20} />
            <div>
              <strong>Published practice focus</strong>
              <p>{attempt.content.practiceFocus}</p>
              <span className="small muted">
                This is a suggested route, not an automatic diagnosis of your
                response.
              </span>
            </div>
          </div>
          <TextField
            label="My next useful action"
            value={draft.nextAction}
            onChange={(v) => set({ nextAction: v })}
            placeholder="For example: try the targeted practice, apply again, adapt, or pause."
          />
          <CheckField
            checked={draft.uncertain}
            onChange={(v) => set({ uncertain: v })}
          >
            Flag this self-check as uncertain. No independent appeal reviewer is
            available in this demo.
          </CheckField>
          <TextField
            label="Short self-check note"
            multiline
            rows={3}
            value={draft.note}
            onChange={(v) => set({ note: v })}
            hint="Private details are not needed. Earlier self-check revisions will remain visible."
          />
          {error && (
            <Notice tone="amber" alert>
              {error}
            </Notice>
          )}
          <div className="form-actions">
            <Button type="submit">
              {attempt.reviews.length
                ? "Append revised self-check"
                : "Save my self-check"}
              <Icon name="Check" size={17} />
            </Button>
            <span className="small muted">
              For this task only—not independently reviewed, observed, or
              verified.
            </span>
          </div>
        </fieldset>
      </form>
      <NonResultControls attempt={attempt} onError={setError} />
    </>
  );
}

function AttemptDetail({ attempt }: { attempt: Attempt }) {
  const store = useStore(),
    [error, setError] = useState("");
  const review = reviewForAttempt(attempt),
    band = currentTaskBand(attempt),
    fixture = fixtureLabel(attempt);
  const nonResult = [
    "safety-stopped",
    "skipped",
    "withdrawn",
    "not-applicable",
  ].includes(attempt.workflow);
  const physicalPaused =
    attempt.content.code === "PHY-01" && movementChecksPaused(store.data!);
  const correction = () => {
    try {
      let id = "";
      store.apply((h) => {
        const created = startCorrection(h, attempt.id);
        id = created.attempt.id;
        return created.history;
      });
      navigate(`/attempts/${id}`);
    } catch (e) {
      setError(errorText(e));
    }
  };
  const outcomeLabel = nonResult
    ? workflowLabels[attempt.workflow]
    : review?.adequacy === "insufficient"
      ? "Insufficient Evidence"
      : review?.adequacy === "not-applicable"
        ? "Not Applicable"
        : (band ??
          (attempt.kind === "check"
            ? "Self-check recorded · no band"
            : "Feedback recorded · no band"));
  return (
    <>
      <Link
        to={attempt.goalId ? `/goals/${attempt.goalId}` : "/history"}
        className="back-link"
      >
        <Icon name="ArrowRight" size={16} />
        {attempt.goalId ? "Back to goal" : "My journey"}
      </Link>
      <PageHeading
        eyebrow={`${attempt.content.code} · DATED, SCOPED EXAMPLE`}
        title={attempt.content.title}
      >
        <Tag
          tone={band === "Functional" || band === "Strong" ? "sage" : "neutral"}
        >
          {outcomeLabel}
        </Tag>
        <span className="inline-cap">
          {dateText(attempt.createdAt, true)} · {kindLabel(attempt)}
        </span>
      </PageHeading>
      {fixture && (
        <Notice title="Fictional walkthrough only">
          {fixture}. This is a prepared sample record, not personal work or an
          independently verified result.
        </Notice>
      )}
      <Notice
        title={
          attempt.content.code === "PHY-01"
            ? "Self-reported for this physical task only"
            : "Self-checked for this task only"
        }
      >
        {attempt.content.scope} No independent review, observation, or
        verification occurred.
      </Notice>
      {nonResult && (
        <div className="section panel">
          <h2>No negative ability inference.</h2>
          <p>
            {attempt.nonResultReason ||
              "No explanation is required. This activity is not a performance verdict."}
          </p>
          {physicalPaused ? (
            <p>
              Movement checks remain paused. No repeat or new movement is
              suggested. You may leave this track.
            </p>
          ) : (
            <p>
              Your unrelated work and history remain intact. A new activity is
              optional, not required.
            </p>
          )}
        </div>
      )}
      {error && (
        <Notice tone="amber" alert>
          {error}
        </Notice>
      )}
      {review && !nonResult && (
        <section className="section panel">
          <div className="section-heading">
            <h2>What you recorded</h2>
            <Link to={`/attempts/${attempt.id}/review`} className="text-link">
              Revise self-check
              <Icon name="NotebookPen" size={16} />
            </Link>
          </div>
          <div className="metadata-grid">
            <div>
              <span>Evidence adequacy</span>
              <strong>
                {review.adequacy === "sufficient"
                  ? "Sufficient for this task"
                  : review.adequacy === "insufficient"
                    ? "Insufficient Evidence"
                    : "Not Applicable"}
              </strong>
            </div>
            <div>
              <span>Familiarity</span>
              <strong>{review.context.familiarity}</strong>
            </div>
            <div>
              <span>Target assistance</span>
              <strong>{review.context.assistance}</strong>
            </div>
            <div>
              <span>Comparison</span>
              <strong>{review.context.comparability}</strong>
            </div>
          </div>
          {(review.context.familiarity !== "first-exposure" ||
            review.context.assistance === "S2" ||
            review.context.assistance === "S3" ||
            review.context.aiUse === "answer-help" ||
            review.context.keyUsedForAnswer) && (
            <Notice>
              This is familiar, coached, or tool-assisted work. Do not interpret
              it as independent transfer.
            </Notice>
          )}
          {review.reason && <p>{review.reason}</p>}
          {review.note && <p className="preserve-text">{review.note}</p>}
          {review.uncertain && (
            <Notice tone="amber">
              You flagged uncertainty. It stays visible; no independent appeal
              resolution is claimed.
            </Notice>
          )}
          <ul className="criterion-summary">
            {attempt.content.criteria.map((c) => (
              <li key={c.id}>
                <Tag>
                  {review.criteria[c.id] === "met"
                    ? "Met"
                    : review.criteria[c.id] === "not-yet"
                      ? "Not yet met"
                      : "Unknown"}
                </Tag>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
          {review.nextAction && (
            <div className="chosen-next">
              <span className="tiny-label">YOUR CHOSEN NEXT ACTION</span>
              <p>{review.nextAction}</p>
            </div>
          )}
          <div className="button-row">
            {!physicalPaused && (
              <>
                <Link
                  to={`/tasks/${attempt.content.code}/P${attempt.goalId ? `?goal=${attempt.goalId}` : ""}`}
                  className="button button-primary"
                >
                  Targeted practice
                  <Icon name="Wrench" size={16} />
                </Link>
                {attempt.kind === "practice" ? (
                  <Link
                    className="button button-secondary"
                    to={`/tasks/${attempt.content.code}/B${attempt.goalId ? `?goal=${attempt.goalId}` : ""}`}
                  >
                    Try changed case B<Icon name="ArrowRight" size={16} />
                  </Link>
                ) : (
                  <Link
                    className="button button-secondary"
                    to={`/tasks/${attempt.content.code}/APP${attempt.goalId ? `?goal=${attempt.goalId}` : ""}`}
                  >
                    Use the application route
                    <Icon name="Route" size={16} />
                  </Link>
                )}
              </>
            )}
            {attempt.goalId && (
              <Link
                className="button button-secondary"
                to={`/goals/${attempt.goalId}/review`}
              >
                Review usefulness & burden
              </Link>
            )}
          </div>
        </section>
      )}
      {(attempt.submission || attempt.response) && (
        <section className="section panel">
          <h2>
            {attempt.submission
              ? "Preserved original response"
              : "Preserved draft"}
          </h2>
          <pre className="original-response">
            {attempt.submission?.response ?? attempt.response}
          </pre>
          <p className="small muted">{fullReference(attempt)}</p>
          {attempt.responseBeforeKey !== null &&
            attempt.responseBeforeKey !== attempt.submission?.response && (
              <details>
                <summary>Earlier draft before teaching example reveal</summary>
                <pre className="original-response">
                  {attempt.responseBeforeKey || "(Blank draft)"}
                </pre>
              </details>
            )}
          {attempt.submission && !nonResult && !physicalPaused && (
            <Button
              variant="secondary"
              disabled={store.readOnly}
              onClick={correction}
            >
              Practise a linked correction
              <Icon name="NotebookPen" size={16} />
            </Button>
          )}
        </section>
      )}
      {attempt.keyRevealedAt && (
        <details className="panel section">
          <summary>
            Published prompt and reference used for this attempt
          </summary>
          <Markdown text={attempt.content.prompt} />
          {attempt.content.answer && (
            <>
              <h3>Reference</h3>
              <Markdown text={attempt.content.answer} />
            </>
          )}
        </details>
      )}
      <details className="panel section version-details">
        <summary>Full version, context, and audit history</summary>
        <p>{fullReference(attempt)}</p>
        {attempt.content.taskVersion !== CONTENT_VERSION && (
          <Notice tone="amber">
            Historical or hypothetical version. Comparability with published
            demo forms is not established.
          </Notice>
        )}
        <p>
          Content source SHA-256:{" "}
          <span className="hash-text">{attempt.content.sourceSha256}</span>.
          This identifies content; it does not authenticate a performance.
        </p>
        <h3>Original context</h3>
        <pre className="context-record">
          {JSON.stringify(
            attempt.submission?.context ?? attempt.context,
            null,
            2,
          )}
        </pre>
        {attempt.reviews.map((r, i) => (
          <div className="revision" key={r.id}>
            <h3>
              Self-check revision {i + 1} · {dateText(r.createdAt, true)}
            </h3>
            <p>
              Evidence: {r.adequacy}. Historical task band: {r.band ?? "none"}.{" "}
              {nonResult
                ? "This workflow now excludes it from current evidence."
                : "This is not a capability result."}
            </p>
            <p>
              {r.reason} {r.note}
            </p>
            <p>
              Assistance {r.context.assistance}; familiarity{" "}
              {r.context.familiarity}; comparison {r.context.comparability}.
            </p>
          </div>
        ))}
        {attempt.events.map((e) => (
          <p className="small" key={e.id}>
            <strong>
              {dateText(e.at, true)} · {e.type}
            </strong>
            <br />
            {e.detail}
          </p>
        ))}
      </details>
      {!nonResult && <NonResultControls attempt={attempt} onError={setError} />}
    </>
  );
}

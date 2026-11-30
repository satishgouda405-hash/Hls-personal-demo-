import { useState } from "react";
import {
  attributes,
  capabilities,
  capabilityByCode,
  capabilityByRef,
  familyByCode,
} from "./data/catalogue";
import { fixtureLabel, walkthroughs } from "./data/fixtures";
import {
  capabilityEvidence,
  currentTaskBand,
  movementChecksPaused,
  reviewForAttempt,
  suggestedNext,
  workflowLabels,
} from "./model";
import { useStore } from "./store";
import type { Attempt, Goal } from "./types";
import {
  Button,
  dateText,
  Empty,
  Icon,
  Link,
  Notice,
  PageHeading,
  Tag,
} from "./components/ui";

export function AttributeCard({ code }: { code: string }) {
  const attribute = attributes.find((a) => a.code === code)!;
  return (
    <Link
      to={`/explore?attribute=${code}`}
      className={`attribute-card attr-${code}`}
    >
      <span className="attribute-icon">
        <Icon name={attribute.icon} size={23} />
      </span>
      <div className="attribute-card-top">
        <span className="attribute-code">{code}</span>
        <Icon name="ArrowUpRight" size={17} />
      </div>
      <h3>{attribute.name}</h3>
      <p>{attribute.short}</p>
      <span className="attribute-availability">A focused demo track</span>
    </Link>
  );
}
export function GoalCard({ goal }: { goal: Goal }) {
  const { data } = useStore();
  const cap = capabilityByRef(goal.capabilityRef),
    next = suggestedNext(data!, goal);
  const pausedMovement = cap?.code === "PHY-01" && movementChecksPaused(data!);
  return (
    <article className="goal-card">
      <div className="card-eyebrow">
        <Tag tone={goal.status === "active" ? "sage" : "neutral"}>
          {goal.status === "achieved"
            ? "Achieved · user-reported"
            : goal.status === "changed"
              ? "Priorities changed"
              : goal.status}
        </Tag>
        {cap && (
          <span className={`code-label attr-${cap.attribute}`}>{cap.code}</span>
        )}
      </div>
      <h3>
        <Link to={`/goals/${goal.id}`}>{goal.outcome}</Link>
      </h3>
      <p className="muted">{goal.successCondition}</p>
      <div className="goal-next">
        <Icon name="Footprints" size={18} />
        <span>
          <span className="tiny-label">YOUR NEXT ACTION</span>
          {pausedMovement
            ? next.description
            : goal.nextAction || next.description}
        </span>
      </div>
      <div className="card-bottom">
        <Link to={`/goals/${goal.id}`} className="text-link">
          Open goal <Icon name="ArrowRight" size={16} />
        </Link>
        <span className="small muted">At your pace</span>
      </div>
    </article>
  );
}
export function AttemptRow({ attempt }: { attempt: Attempt }) {
  const band = currentTaskBand(attempt),
    fixture = fixtureLabel(attempt),
    review = reviewForAttempt(attempt);
  const nonResult = [
    "skipped",
    "safety-stopped",
    "withdrawn",
    "not-applicable",
  ].includes(attempt.workflow);
  const resultLabel = nonResult
    ? workflowLabels[attempt.workflow]
    : review?.adequacy === "insufficient"
      ? "Insufficient Evidence"
      : review?.adequacy === "not-applicable"
        ? "Not Applicable"
        : (band ?? workflowLabels[attempt.workflow]);
  return (
    <Link to={`/attempts/${attempt.id}`} className="attempt-row">
      <span className={`mini-icon attr-${attempt.content.code.slice(0, 3)}`}>
        <Icon
          name={
            attributes.find((a) => a.code === attempt.content.code.slice(0, 3))
              ?.icon ?? "BookOpen"
          }
          size={18}
        />
      </span>
      <div className="attempt-row-main">
        <strong>{attempt.content.title}</strong>
        <span>
          {attempt.content.code} ·{" "}
          {attempt.purpose === "correction"
            ? "Correction practice"
            : attempt.kind}{" "}
          · {dateText(attempt.createdAt)}
        </span>
        {fixture && <span className="fixture-label">Fictional: {fixture}</span>}
      </div>
      <div className="attempt-row-status">
        <Tag
          tone={band === "Functional" || band === "Strong" ? "sage" : "neutral"}
        >
          {resultLabel}
        </Tag>
        <span>
          {attempt.workflow === "reviewed"
            ? attempt.content.code === "PHY-01"
              ? "Self-reported task only"
              : "Self-checked task only"
            : "No performance result"}
        </span>
      </div>
      <Icon name="ChevronRight" size={18} />
    </Link>
  );
}
export function TodayPage() {
  const store = useStore(),
    data = store.data!;
  const goals = data.goals.filter((g) => g.status === "active");
  const primary = goals[0],
    suggestion = primary ? suggestedNext(data, primary) : null;
  const pausedMovement =
    primary?.capabilityRef === "HLS-PILOT-1.1/PHY-01" &&
    movementChecksPaused(data);
  const recent = [...data.attempts]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);
  return (
    <>
      <div className="today-intro">
        <div>
          <p className="eyebrow">YOUR OWN PACE. YOUR OWN PATH.</p>
          <h1>
            {primary
              ? "Come back to what matters."
              : "Small steps. Real growth."}
          </h1>
          <p className="muted">
            A little more capable, one useful step at a time.
          </p>
        </div>
        <Link to="/about" className="quiet-link">
          <Icon name="CircleHelp" size={17} /> A different kind of progress
        </Link>
      </div>
      <section
        className={`hero ${primary ? "hero-with-goal" : ""}`}
        aria-label={
          primary ? "Your next useful step" : "Start with what matters"
        }
      >
        <div className="hero-copy">
          <span className="hero-kicker">
            <span />
            {primary
              ? "YOUR NEXT USEFUL STEP"
              : "BEGIN WITH SOMETHING MEANINGFUL"}
          </span>
          <h2>
            {primary ? (
              primary.outcome
            ) : (
              <>
                You don’t need to improve
                <br className="desktop-break" /> everything. Just start
                somewhere.
              </>
            )}
          </h2>
          <p>
            {primary
              ? pausedMovement
                ? suggestion!.description
                : primary.nextAction || suggestion!.description
              : "Choose one outcome that would make life a little easier. Try, practise, and reflect—with no score to chase and no one to catch up to."}
          </p>
          <div className="hero-actions">
            <Link
              className="button button-cream"
              to={suggestion?.route ?? "/goals/new"}
            >
              {suggestion?.label ?? "Choose an outcome"}
              <Icon name="ArrowRight" size={18} />
            </Link>
            {primary ? (
              <Link
                to={`/goals/${primary.id}/review`}
                className="hero-text-link"
              >
                Take a moment to reflect
              </Link>
            ) : (
              <button
                className="hero-text-link"
                onClick={() => void store.switchMode("sample")}
              >
                See a fictional example
              </button>
            )}
          </div>
          <span className="hero-footnote">
            <Icon name="Leaf" size={15} />
            {primary
              ? "A pause or a change of plan is always allowed."
              : "One goal is enough. Everything else can wait."}
          </span>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-spark spark-one">✦</div>
          <div className="art-spark spark-two">✧</div>
          <div className="art-card art-card-back">
            <span className="art-line long" />
            <span className="art-line" />
            <span className="art-line short" />
          </div>
          <div className="art-card art-card-front">
            <span className="art-leaf">
              <Icon name="Sprout" size={34} />
            </span>
            <strong>
              Something
              <br />
              worth working on.
            </strong>
            <div className="art-check">
              <span>
                <Icon name="Check" size={12} />
              </span>{" "}
              Try. Notice. Adjust.
            </div>
          </div>
          <div className="art-small-card">
            <Icon name="Flower2" size={20} />
            <span>Progress can be quiet.</span>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">A LITTLE FOCUS GOES A LONG WAY</p>
            <h2>Your focus</h2>
          </div>
          <Link to="/goals" className="text-link">
            My goals <Icon name="ArrowRight" size={16} />
          </Link>
        </div>
        {goals.length ? (
          <div className="focus-grid">
            {goals.map((g) => (
              <GoalCard key={g.id} goal={g} />
            ))}
            {goals.length < 2 && (
              <div className="gentle-card">
                <span className="mini-decoration">
                  <Icon name="Leaf" size={22} />
                </span>
                <h3>Leave a little room.</h3>
                <p>
                  You can stay with one goal. Add another only if it would
                  genuinely help.
                </p>
                <Link to="/goals/new" className="text-link">
                  Add a second focus <Icon name="Plus" size={16} />
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="first-goal-card">
            <span className="empty-icon">
              <Icon name="Target" size={26} />
            </span>
            <div>
              <h3>What would you like to make easier?</h3>
              <p>
                A small project, a clearer request, a useful everyday decision.
                Start with the outcome, not an assessment.
              </p>
            </div>
            <Link to="/goals/new" className="button button-secondary">
              Create your first goal
              <Icon name="Plus" size={17} />
            </Link>
          </div>
        )}
      </section>
      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DIFFERENT PARTS OF A FULLER LIFE</p>
            <h2>Eight perspectives. No single score.</h2>
          </div>
          <Link to="/explore" className="text-link">
            Explore capabilities <Icon name="ArrowRight" size={16} />
          </Link>
        </div>
        <div className="attributes-grid">
          {attributes.map((a) => (
            <AttributeCard key={a.code} code={a.code} />
          ))}
        </div>
        <p className="section-caption">
          These are practical lenses, not a complete measure of a person. You
          never need to assess them all.
        </p>
      </section>
      {recent.length > 0 ? (
        <section className="section">
          <div className="section-heading">
            <h2>Along the way</h2>
            <Link to="/history" className="text-link">
              Your journey <Icon name="ArrowRight" size={16} />
            </Link>
          </div>
          <div className="panel rows-panel">
            {recent.map((a) => (
              <AttemptRow key={a.id} attempt={a} />
            ))}
          </div>
        </section>
      ) : (
        <section className="principle-strip">
          <div>
            <Icon name="Compass" />
            <strong>Start where you are</strong>
            <p>Prior experience counts. Practice-first is welcome.</p>
          </div>
          <div>
            <Icon name="NotebookPen" />
            <strong>Notice what helps</strong>
            <p>Keep useful feedback, not more paperwork.</p>
          </div>
          <div>
            <Icon name="Shield" />
            <strong>Keep it personal</strong>
            <p>Browser-local history. No account or sharing.</p>
          </div>
        </section>
      )}
      <div className="storage-footnote">
        <Icon name="Info" size={16} />
        <span>
          Browser storage is not encrypted or a secure vault, and may be
          cleared. Keep sensitive details out and make your own exports.{" "}
          <Link to="/data">Understand your local data</Link>
        </span>
      </div>
    </>
  );
}
export function GoalsPage() {
  const { data } = useStore(),
    [filter, setFilter] = useState("active");
  const goals = data!.goals.filter(
    (g) => filter === "all" || g.status === filter,
  );
  const full = data!.goals.filter((g) => g.status === "active").length >= 2;
  return (
    <>
      <PageHeading
        eyebrow="MAKE ROOM FOR WHAT MATTERS"
        title="My goals"
        action={
          !full && (
            <Link to="/goals/new" className="button button-primary">
              <Icon name="Plus" size={18} />
              New goal
            </Link>
          )
        }
      >
        One meaningful outcome is enough. Keep no more than two goals active.
      </PageHeading>
      <div className="tabs" role="group" aria-label="Filter goals">
        {[
          ["active", "Active"],
          ["paused", "Paused"],
          ["achieved", "Achieved"],
          ["all", "All goals"],
        ].map(([v, label]) => (
          <button
            key={v}
            className={filter === v ? "active" : ""}
            aria-pressed={filter === v}
            onClick={() => setFilter(v)}
          >
            {label}
          </button>
        ))}
      </div>
      {full && (
        <Notice>
          Your two active goals have room to breathe. Pause or close one if your
          priorities change.
        </Notice>
      )}
      {goals.length ? (
        <div className="goals-grid section">
          {goals.map((g) => (
            <GoalCard key={g.id} goal={g} />
          ))}
        </div>
      ) : (
        <Empty
          title={
            filter === "active"
              ? "Start with one useful outcome."
              : "Nothing here needs catching up."
          }
          action={
            filter === "active" && !full ? (
              <Link to="/goals/new" className="button button-primary">
                Create a goal
                <Icon name="ArrowRight" size={17} />
              </Link>
            ) : undefined
          }
        >
          Your goals are personal, not a checklist of every attribute.
        </Empty>
      )}
    </>
  );
}
export function ExplorePage({ selected = "" }: { selected?: string }) {
  const { data } = useStore(),
    [search, setSearch] = useState("");
  const caps = capabilities.filter(
    (c) =>
      (!selected || c.attribute === selected) &&
      `${c.code} ${c.name} ${c.definition}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        eyebrow="POSSIBILITIES, NOT REQUIREMENTS"
        title="Explore your capabilities"
      >
        All 24 original pilot definitions. Eight focused tracks are available in
        this demo; none are required.
      </PageHeading>
      <div className="explore-tools">
        <div
          className="tabs wrap-tabs"
          role="group"
          aria-label="Choose attribute"
        >
          <Link to="/explore" className={!selected ? "active" : ""}>
            All perspectives
          </Link>
          {attributes.map((a) => (
            <Link
              key={a.code}
              to={`/explore?attribute=${a.code}`}
              className={selected === a.code ? "active" : ""}
            >
              {a.code}
            </Link>
          ))}
        </div>
        <label className="search-field">
          <Icon name="Search" size={18} />
          <span className="sr-only">Search capabilities</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a capability"
            type="search"
          />
        </label>
      </div>
      <div className="catalogue-grid">
        {caps.map((c) => {
          const a = attributes.find((a) => a.code === c.attribute)!;
          const evidence = capabilityEvidence(data!, c.ref);
          return (
            <article
              key={c.code}
              className={`capability-card attr-${c.attribute}`}
              data-capability={c.code}
            >
              <div className="card-eyebrow">
                <span className="mini-icon">
                  <Icon name={a.icon} />
                </span>
                <span className="attribute-code">{c.code}</span>
                <Tag tone={c.playable ? "sage" : "neutral"}>
                  {c.playable ? "Demo track" : "Definition"}
                </Tag>
              </div>
              <h2>
                <Link to={`/capabilities/${c.code}`}>{c.name}</Link>
              </h2>
              <p>{c.definition}</p>
              {c.playable ? (
                <div className="capability-bottom">
                  <span className="small muted">{evidence.label}</span>
                  <Link className="text-link" to={`/capabilities/${c.code}`}>
                    View activities
                    <Icon name="ArrowRight" size={16} />
                  </Link>
                </div>
              ) : (
                <div className="unavailable-note">
                  Not included in this demo’s assessment pack
                </div>
              )}
            </article>
          );
        })}
      </div>
      {!caps.length && (
        <Empty icon="Search" title="No matching definition">
          Try another word or perspective. Nothing has been marked as a failure.
        </Empty>
      )}
    </>
  );
}
export function HistoryPage() {
  const { data, mode } = useStore(),
    [kind, setKind] = useState("all"),
    [goalId, setGoalId] = useState("all");
  const attempts = [...data!.attempts]
    .filter(
      (a) =>
        (kind === "all" || a.kind === kind) &&
        (goalId === "all" || a.goalId === goalId),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <PageHeading eyebrow="A RECORD, NOT A RANKING" title="My journey">
        Every attempt has its own context. No best, latest, or average attempt
        becomes a capability score.
      </PageHeading>
      <div className="history-filters">
        <div className="tabs" role="group" aria-label="Filter activity type">
          {["all", "check", "practice", "application"].map((v) => (
            <button
              key={v}
              aria-pressed={kind === v}
              className={kind === v ? "active" : ""}
              onClick={() => setKind(v)}
            >
              {v === "all"
                ? "All activity"
                : v === "check"
                  ? "Checks"
                  : v === "practice"
                    ? "Practice"
                    : "Applications"}
            </button>
          ))}
        </div>
        <label className="inline-select">
          Goal{" "}
          <select value={goalId} onChange={(e) => setGoalId(e.target.value)}>
            <option value="all">All goals</option>
            {data!.goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.outcome}
              </option>
            ))}
          </select>
        </label>
      </div>
      {attempts.length ? (
        <div className="panel rows-panel section">
          {attempts.map((a) => (
            <AttemptRow key={a.id} attempt={a} />
          ))}
        </div>
      ) : (
        <Empty
          icon="NotebookPen"
          title="Your story starts with a useful step."
          action={
            <Link className="button button-primary" to="/goals">
              Go to your goals
              <Icon name="ArrowRight" size={16} />
            </Link>
          }
        >
          An empty history means no evidence has been recorded—not no ability.
        </Empty>
      )}
      {mode === "sample" && (
        <section className="section">
          <h2>Prepared walkthroughs</h2>
          <p className="muted">
            N01–N10 are fictional QA cases from the supplied content pack. They
            are not one person’s achievements or completed software tests.
          </p>
          <div className="fixture-grid">
            {walkthroughs.map((f) => (
              <article className="panel compact-panel" key={f.id}>
                <Tag>{f.id}</Tag>
                <h3>{f.title}</h3>
                <p className="small muted">{f.expected}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
export function AboutPage() {
  return (
    <>
      <PageHeading
        eyebrow="THE IDEA BEHIND THIS SPACE"
        title="Practice for life, not for a score."
      >
        HLS is an experimental one-person personal-development demo, based on
        DCP 0.1 and the supplied Runnable Content Pack 0.1.0.
      </PageHeading>
      <div className="about-grid">
        <section className="panel">
          <Icon name="Sprout" size={30} />
          <h2>A useful loop</h2>
          <ol className="reading-list">
            <li>Choose an outcome and success condition.</li>
            <li>Try one relevant check, or begin with practice.</li>
            <li>Notice a specific bottleneck and practise.</li>
            <li>Apply again and review usefulness and burden.</li>
            <li>Continue, adapt, pause, finish, or change your goal.</li>
          </ol>
        </section>
        <section className="panel">
          <Icon name="Shield" size={30} />
          <h2>Honest limits</h2>
          <p>
            Results are self-checked for the stated task only. Physical
            performance is self-reported. Nothing is independently reviewed,
            observed, or verified.
          </p>
          <p>
            These original HLS exercises are not scientifically validated tests,
            diagnosis, professional qualifications, or judgments of
            intelligence, worth, or potential.
          </p>
          <p>
            Reading an answer key makes the case familiar. Correcting an answer
            with help is useful practice, not independent transfer.
          </p>
        </section>
        <section className="panel">
          <h2>Your pace is valid</h2>
          <p>
            No schedule, assessment, weekly activity, or full-profile completion
            is required. A pause, skipped prompt, or change of priorities does
            not erase history.
          </p>
          <p>
            Only the supplied forms are used. There is no automatic AI grading
            or generated assessment content.
          </p>
        </section>
        <section className="panel">
          <h2>What is actually local?</h2>
          <p>
            Entered content is stored in this browser’s IndexedDB. The
            application has no submission endpoint or runtime external service.
            A static server only delivers the built application files.
          </p>
          <p>
            Browser storage is not encrypted or a secure vault. Another user of
            the same device/profile may access it, and clearing browser data may
            erase it. There is no cloud backup or guaranteed recovery.
          </p>
          <Link to="/data" className="text-link">
            Export and understand your data
            <Icon name="ArrowRight" size={16} />
          </Link>
        </section>
      </div>
    </>
  );
}

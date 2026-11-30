import { Component, useEffect, useRef, type ReactNode } from "react";
import { StoreProvider, useStore } from "./store";
import { useRoute } from "./router";
import { Shell } from "./components/Shell";
import {
  AboutPage,
  ExplorePage,
  GoalsPage,
  HistoryPage,
  TodayPage,
} from "./pages";
import { GoalDetail, GoalEditor, GoalReviewPage } from "./Goals";
import { AttemptPage, CapabilityPage, TaskPage } from "./Tasks";
import { DataPage } from "./DataPage";
import { Empty, Icon, Link } from "./components/ui";
class AppBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <main className="fatal-page">
          <h1>This view could not be opened.</h1>
          <p>
            This app has no submission endpoint. Saved records may still be in
            this browser; this message is not a recovery or privacy guarantee.
          </p>
          <button onClick={() => window.location.reload()}>
            Reload this page
          </button>
          <button
            onClick={() => {
              window.location.hash = "/data";
              window.location.reload();
            }}
          >
            Open local data controls
          </button>
        </main>
      );
    return this.props.children;
  }
}
function Routes() {
  const { pathname, params } = useRoute(),
    store = useStore();
  const viewedAttempt = pathname.startsWith("/attempts/")
    ? store.data?.attempts.find((a) => a.id === pathname.split("/")[2])
    : null;
  const attemptStage = viewedAttempt
    ? `${viewedAttempt.workflow}:${viewedAttempt.reviews.length}`
    : "";
  const previousView = useRef<string | null>(null);
  useEffect(() => {
    if (store.loading) return;
    const view = `${pathname}:${store.mode}:${attemptStage}`;
    if (previousView.current === null) {
      previousView.current = view;
      return;
    }
    if (previousView.current === view) return;
    previousView.current = view;
    requestAnimationFrame(() => {
      document.getElementById("main-content")?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "auto" });
    });
  }, [pathname, store.mode, store.loading, attemptStage]);
  if (store.loading || !store.data)
    return (
      <div className="loading-screen" role="status">
        <span className="loading-mark">
          <Icon name="Sprout" size={35} />
        </span>
        <h1>Opening your personal space.</h1>
        <p>Reading this browser’s local history. No sign-in needed.</p>
      </div>
    );
  const parts = pathname.split("/").filter(Boolean);
  let page: ReactNode;
  if (!parts.length) page = <TodayPage />;
  else if (parts[0] === "goals" && parts.length === 1) page = <GoalsPage />;
  else if (parts[0] === "goals" && parts[1] === "new")
    page = (
      <GoalEditor
        key={`new-${params.get("cap")}`}
        initialCode={params.get("cap") ?? undefined}
      />
    );
  else if (parts[0] === "goals" && parts[2] === "edit")
    page = <GoalEditor key={parts[1]} id={parts[1]} />;
  else if (parts[0] === "goals" && parts[2] === "review")
    page = <GoalReviewPage key={parts[1]} id={parts[1]} />;
  else if (parts[0] === "goals" && parts[1])
    page = <GoalDetail key={parts[1]} id={parts[1]} />;
  else if (parts[0] === "explore")
    page = (
      <ExplorePage
        key={params.get("attribute") ?? "all"}
        selected={params.get("attribute") ?? ""}
      />
    );
  else if (parts[0] === "capabilities" && parts[1])
    page = <CapabilityPage key={parts[1]} code={parts[1]} />;
  else if (parts[0] === "tasks" && parts[1] && parts[2])
    page = (
      <TaskPage
        key={`${parts[1]}-${parts[2]}-${params.get("goal")}`}
        code={parts[1]}
        form={parts[2]}
        initialGoal={params.get("goal") ?? undefined}
      />
    );
  else if (parts[0] === "attempts" && parts[1])
    page = (
      <AttemptPage
        key={`${parts[1]}-${parts[2] ?? ""}`}
        id={parts[1]}
        editReview={parts[2] === "review"}
      />
    );
  else if (parts[0] === "history") page = <HistoryPage />;
  else if (parts[0] === "data") page = <DataPage />;
  else if (parts[0] === "about") page = <AboutPage />;
  else
    page = (
      <Empty title="Let’s return to your space.">
        That view is not available. <Link to="/">Go to Today.</Link>
      </Empty>
    );
  return (
    <Shell pathname={pathname}>
      <div key={store.mode}>{page}</div>
    </Shell>
  );
}
export default function App() {
  return (
    <AppBoundary>
      <StoreProvider>
        <Routes />
      </StoreProvider>
    </AppBoundary>
  );
}

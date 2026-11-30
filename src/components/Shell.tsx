import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "../store";
import { Button, Icon, Link, Notice, Tag } from "./ui";
const navigation = [
  { to: "/", label: "Today", icon: "House" },
  { to: "/goals", label: "My goals", icon: "Target" },
  { to: "/explore", label: "Explore", icon: "Compass" },
  { to: "/history", label: "My journey", icon: "NotebookPen" },
  { to: "/data", label: "Your data", icon: "Shield" },
];
export function Shell({
  pathname,
  children,
}: {
  pathname: string;
  children: ReactNode;
}) {
  const store = useStore(),
    [menu, setMenu] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    setMenu(false);
  }, [pathname]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const selected = (to: string) =>
    to === "/" ? pathname === "/" : pathname.startsWith(to);
  const switchMode = async () => {
    try {
      setError("");
      await store.switchMode(store.mode === "personal" ? "sample" : "personal");
      setMenu(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not switch safely.");
    }
  };
  const saveLabel =
    store.saveState === "saved"
      ? "Saved in this browser"
      : store.saveState === "saving"
        ? "Saving locally…"
        : store.saveState === "error"
          ? "Not saved — see notice"
          : store.readOnly
            ? "Read-only tab"
            : "Opening local history…";
  return (
    <div
      className={`app-shell ${store.data?.settings.largeText ? "large-text" : ""}`}
    >
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Skip to main content
      </a>
      <aside
        className={`sidebar ${menu ? "is-open" : ""}`}
        aria-label="Main navigation"
      >
        <Link to="/" className="brand">
          <span className="brand-symbol">
            <span />
            <span />
            <span />
          </span>
          <span>
            HLS<span className="brand-subtitle">HUMAN LEVELING SYSTEM</span>
          </span>
        </Link>
        <div className="space-label">
          <span className="space-dot" /> A personal space
        </div>
        <nav>
          {navigation.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className={`nav-link ${selected(n.to) ? "active" : ""}`}
              aria-current={selected(n.to) ? "page" : undefined}
            >
              <Icon name={n.icon} />
              <span onClick={() => setMenu(false)}>{n.label}</span>
              {selected(n.to) && <span className="nav-marker" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-note">
          <Icon name="Sprout" size={26} />
          <p>
            Growth is personal.
            <br />
            There’s no one to catch up to.
          </p>
          <Link to="/about" className="text-link">
            How this works <Icon name="ArrowUpRight" size={15} />
          </Link>
        </div>
        <div className="sidebar-footer">
          <span className="local-dot" /> Browser-local · One person
        </div>
      </aside>
      {menu && (
        <button
          className="menu-scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <div className="app-body">
        <header className="topbar">
          <div className="topbar-start">
            <Button
              variant="ghost"
              className="mobile-menu"
              aria-label="Toggle navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Icon name={menu ? "X" : "Menu"} />
            </Button>
            <span className="topbar-breadcrumb">
              Your space <Icon name="ChevronRight" size={14} />
              <strong>
                {navigation.find((n) => selected(n.to))?.label ??
                  "A useful next step"}
              </strong>
            </span>
          </div>
          <div className="topbar-end">
            <span
              className={`save-status ${store.saveState}`}
              role="status"
              aria-live="polite"
            >
              <span />
              {saveLabel}
            </span>
            <Button
              variant="secondary"
              className="sample-switch"
              onClick={switchMode}
            >
              {store.mode === "sample"
                ? "Back to my space"
                : "Explore a sample"}
              <Icon name="ArrowUpRight" size={15} />
            </Button>
          </div>
        </header>
        {store.mode === "sample" && (
          <div className="sample-banner">
            <Icon name="BookOpen" size={18} />
            <span>
              <strong>Fictional sample history.</strong> These walkthroughs are
              not your personal work. The histories stay separate.
            </span>
            <Tag tone="amber">Sample</Tag>
          </div>
        )}
        {(store.saveError || error) && (
          <div className="global-notice">
            <Notice tone="amber" title="Your work may not be saved" alert>
              {error || store.saveError}{" "}
              <Link to="/data">Open data controls</Link>
            </Notice>
          </div>
        )}
        {store.readOnly && !store.loading && (
          <div className="global-notice">
            <Notice tone="amber" title="Another HLS tab is editing">
              This tab is read-only to avoid overwriting local work. Use the
              other tab, or close it and reload here. You can still browse and
              export.
            </Notice>
          </div>
        )}
        {!store.lockSupported && (
          <div className="global-notice">
            <Notice>
              Tab coordination is unavailable in this browser. Use only one HLS
              tab to avoid overwriting work.
            </Notice>
          </div>
        )}
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        <footer className="page-footer">
          <span>
            <Icon name="Leaf" size={15} /> Personal development, not personal
            comparison.
          </span>
          <Link to="/about">Experimental demo · Read the limits</Link>
        </footer>
      </div>
    </div>
  );
}

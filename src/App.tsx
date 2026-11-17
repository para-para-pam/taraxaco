import { useEffect, useRef, useState } from "react";
import { HeartIcon, MailIcon, MoonIcon, SunIcon } from "lucide-react";
import { cn } from "cn";
import { LogoMark } from "@/components/logo-mark";
import { Button } from "@/components/ui/button";
import { EditorPane } from "@/features/editor/editor-pane";
import { PreviewPane } from "@/features/preview/preview-pane";
import { applyTheme, resolveTheme, setTheme, type Theme } from "@/lib/theme";

type WorkspacePane = "editor" | "preview";

const WIDE_LAYOUT_QUERY = "(min-width: 64rem)";
const SWIPE_DISTANCE = 48;
const PANE_TABS = [
  { pane: "editor", label: "Markdown", controls: "editor-pane" },
  { pane: "preview", label: "Document", controls: "preview-pane" },
] as const satisfies readonly {
  pane: WorkspacePane;
  label: string;
  controls: string;
}[];

function GitHubMarkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="size-4 sm:size-3.5"
    >
      <path d="M12 2C6.477 2 2 6.586 2 12.253c0 4.537 2.865 8.383 6.839 9.746.5.094.683-.222.683-.492 0-.242-.009-.883-.014-1.733-2.782.62-3.369-1.376-3.369-1.376-.454-1.183-1.11-1.498-1.11-1.498-.908-.638.069-.625.069-.625 1.003.072 1.531 1.057 1.531 1.057.892 1.569 2.341 1.116 2.91.853.091-.664.35-1.116.636-1.372-2.22-.259-4.555-1.141-4.555-5.077 0-1.122.39-2.04 1.029-2.759-.103-.26-.446-1.302.098-2.714 0 0 .84-.276 2.75 1.054A9.3 9.3 0 0 1 12 6.912a9.3 9.3 0 0 1 2.504.346c1.909-1.33 2.747-1.054 2.747-1.054.546 1.412.203 2.454.1 2.714.64.719 1.028 1.637 1.028 2.759 0 3.947-2.338 4.815-4.566 5.069.359.317.679.943.679 1.901 0 1.372-.012 2.478-.012 2.815 0 .273.18.592.688.491C19.138 20.633 22 16.788 22 12.253 22 6.586 17.523 2 12 2Z" />
    </svg>
  );
}

const headerLinkClassName =
  "text-muted-foreground hover:text-foreground inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-8 sm:px-2";

export default function App() {
  const [theme, setThemeState] = useState<Theme>(() => resolveTheme());
  const [pane, setPane] = useState<WorkspacePane>("editor");
  const [isWide, setIsWide] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia(WIDE_LAYOUT_QUERY).matches
      : false,
  );
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const tabRefs = useRef<
    Partial<Record<WorkspacePane, HTMLButtonElement | null>>
  >({});
  const contactEmail = import.meta.env.VITE_CONTACT_EMAIL ?? "";
  const githubUrl =
    import.meta.env.VITE_GITHUB_URL ??
    "https://github.com/para-para-pam/taraxaco";

  useEffect(() => {
    const media = window.matchMedia(WIDE_LAYOUT_QUERY);
    const update = () => setIsWide(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  function handleThemeToggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setThemeState(next);
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    if (isWide) {
      return;
    }
    const touch = event.changedTouches[0];
    if (!touch) {
      return;
    }
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || isWide) {
      return;
    }
    const touch = event.changedTouches[0];
    if (!touch) {
      return;
    }
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (
      Math.abs(deltaX) < SWIPE_DISTANCE ||
      Math.abs(deltaX) <= Math.abs(deltaY)
    ) {
      return;
    }
    setPane(deltaX < 0 ? "preview" : "editor");
  }

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const current = PANE_TABS.findIndex((tab) => tab.pane === pane);
    let nextIndex = current;
    if (event.key === "ArrowRight") {
      nextIndex = (current + 1) % PANE_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (current - 1 + PANE_TABS.length) % PANE_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = PANE_TABS.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const next = PANE_TABS[nextIndex];
    if (!next) {
      return;
    }
    setPane(next.pane);
    tabRefs.current[next.pane]?.focus();
  }

  const year = new Date().getFullYear();
  const editorHidden = !isWide && pane !== "editor";
  const previewHidden = !isWide && pane !== "preview";

  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <div className="bg-background sticky top-0 z-20 shrink-0 lg:static">
        <header className="border-border h-header flex shrink-0 flex-nowrap items-center justify-between gap-2 border-b px-3 sm:px-4">
          <a
            href="/"
            aria-label="Taraxaco Markdown to PDF converter"
            title="Taraxaco Markdown to PDF converter"
            className="focus-visible:ring-ring/50 inline-flex h-11 shrink-0 items-center rounded-lg outline-none focus-visible:ring-3"
          >
            <LogoMark className="size-8.5 sm:size-9" />
          </a>
          <div className="flex shrink-0 flex-nowrap items-center gap-0.5 sm:gap-2">
            <a
              href={contactEmail ? `mailto:${contactEmail}` : "mailto:"}
              className={headerLinkClassName}
            >
              <MailIcon aria-hidden="true" className="size-4 sm:size-3.5" />
              <span className="max-sm:sr-only">Contact</span>
            </a>
            <a
              href={githubUrl}
              target="_blank"
              rel="noreferrer"
              className={headerLinkClassName}
            >
              <GitHubMarkIcon />
              <span className="max-sm:sr-only">GitHub</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleThemeToggle}
              aria-label={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
            >
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </Button>
          </div>
        </header>

        <div className="flex shrink-0 px-4 pb-2 lg:hidden">
          <div
            className="flex flex-1"
            role="tablist"
            aria-label="Choose a pane"
            onKeyDown={handleTabKeyDown}
          >
            {PANE_TABS.map((tab) => {
              const selected = pane === tab.pane;
              return (
                <button
                  key={tab.pane}
                  ref={(node) => {
                    tabRefs.current[tab.pane] = node;
                  }}
                  id={`${tab.pane}-tab`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={tab.controls}
                  tabIndex={selected ? 0 : -1}
                  className={cn(
                    "focus-visible:ring-ring/50 inline-flex min-h-11 flex-1 items-center justify-center rounded-lg text-sm outline-none focus-visible:ring-3",
                    selected
                      ? "text-foreground font-medium"
                      : "text-muted-foreground",
                  )}
                  onClick={() => setPane(tab.pane)}
                >
                  <span className="relative">
                    {tab.label}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-x-0 -bottom-1.5 h-0.5 rounded-full",
                        selected ? "bg-primary" : "bg-transparent",
                      )}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <main className="flex flex-col lg:min-h-0 lg:flex-1">
        <div
          className="overflow-x-clip lg:min-h-0 lg:flex-1 lg:overflow-hidden"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className={cn(
              "flex w-[200%] motion-safe:transition-transform motion-safe:duration-200 lg:grid lg:h-full lg:w-full lg:translate-x-0 lg:grid-cols-2",
              pane === "preview" ? "max-lg:-translate-x-1/2" : "translate-x-0",
            )}
          >
            <EditorPane inert={editorHidden} />
            <PreviewPane inert={previewHidden} />
          </div>
        </div>
      </main>

      <footer className="border-border flex shrink-0 flex-col gap-3 border-t px-4 py-3 lg:flex-row lg:items-center lg:gap-x-4 lg:py-2">
        <p className="text-muted-foreground text-xs leading-5 lg:shrink-0 lg:pr-6 lg:text-[0.8rem] lg:leading-none">
          © {year} Para Para Pam
        </p>
        <p className="text-muted-foreground text-xs leading-5 lg:min-w-0 lg:flex-1 lg:text-[0.8rem] lg:leading-none">
          Your files stay on this computer. Nothing is sent to a server.
        </p>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full lg:w-auto"
        >
          <HeartIcon data-icon="inline-start" />
          Donate
        </Button>
      </footer>
    </div>
  );
}

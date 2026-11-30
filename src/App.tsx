import { BitcoinSupport } from "@/features/support/bitcoin-support";
import { appConfig } from "@/config/app-config";
import { useEffect, useRef, useState } from "react";
import { MailIcon, MoonIcon, SunIcon } from "lucide-react";
import { TaraxacoLogo } from "@/components/taraxaco-logo";
import { AppVersion } from "@/components/app-version";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  hydrateDocumentStore,
  useDocumentPersistenceError,
  useDocumentStore,
} from "@/lib/document-store";
import { MobileDocumentMenu } from "@/features/editor/mobile-document-menu";
import { EditorPane } from "@/features/editor/editor-pane";
import { PreviewPane } from "@/features/preview/preview-pane";
import {
  DesktopSettingsPanel,
  type DesktopSettingsSection,
} from "@/features/preview/desktop-settings-panel";
import { createMediaQueryHook } from "@/hooks/create-media-query-hook";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useHorizontalSwipe } from "@/lib/use-horizontal-swipe";
import { GitHubMarkIcon } from "@/components/icons/GitHubMarkIcon";
import { WorkspacePanes, type WorkspacePane } from "@/features/workspace/workspace-panes";

const useWideLayout = createMediaQueryHook(appConfig.workspace.desktopMediaQuery);
const PANE_TABS = [
  { pane: "editor", label: "Markdown", controls: "editor-pane" },
  { pane: "preview", label: "Document", controls: "preview-pane" },
] as const satisfies readonly {
  pane: WorkspacePane;
  label: string;
  controls: string;
}[];

const headerLinkClassName =
  "text-muted-foreground hover:text-foreground inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-8 sm:px-2";

export default function App() {
  useEffect(() => {
    void hydrateDocumentStore();
  }, []);
  const isWide = useWideLayout();
  const persistenceError = useDocumentPersistenceError();
  const [mobileActionsContainer, setMobileActionsContainer] = useState<HTMLDivElement | null>(null);

  const [pane, setPane] = useState<WorkspacePane>("editor");
  const { settingsPanel, toggleSettings } = useDesktopSettings(isWide);
  const swipeHandlers = useHorizontalSwipe({
    enabled: !isWide,
    ignoreSelector: '[role="dialog"], [role="menu"]',
    onSwipe: (direction) => setPane(direction === "left" ? "preview" : "editor"),
  });

  const editorHidden = !isWide && pane !== "editor";
  const previewHidden = !isWide && pane !== "preview";

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <AppHeader isWide={isWide} onDocumentOpened={() => setPane("editor")} />

      <main className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-hidden" {...swipeHandlers}>
          <WorkspacePanes
            isWide={isWide}
            activePane={pane}
            editor={<EditorPane inert={editorHidden} />}
            preview={
              <PreviewPane
                inert={previewHidden}
                mobileActionsContainer={!isWide ? mobileActionsContainer : null}
                onSettingsToggle={toggleSettings}
                settingsPanel={settingsPanel}
              />
            }
          />
        </div>
      </main>

      {persistenceError ? (
        <p
          role="alert"
          className="border-t border-destructive/30 bg-destructive/5 px-4 py-2 text-sm text-destructive"
        >
          {persistenceError}
        </p>
      ) : null}

      {!isWide && (
        <MobileWorkspaceBar
          pane={pane}
          setPane={setPane}
          setMobileActionsContainer={setMobileActionsContainer}
        />
      )}

      <footer className="hidden shrink-0 flex-col gap-3 border-t border-border px-4 py-3 lg:flex lg:flex-row lg:items-center lg:gap-x-4 lg:py-2">
        <p className="text-xs leading-5 text-muted-foreground lg:shrink-0 lg:pr-6 lg:text-[0.8rem] lg:leading-none">
          © {appConfig.runtime.currentYear} {appConfig.app.copyrightOwner}{" "}
          <span aria-hidden="true">·</span> <AppVersion />
        </p>
        <p className="text-xs leading-5 text-muted-foreground lg:min-w-0 lg:flex-1 lg:text-[0.8rem] lg:leading-none">
          Your data stays on this computer. Nothing is sent to a server.
        </p>
        <BitcoinSupport />
      </footer>
    </div>
  );
}

function AppHeader({
  isWide,
  onDocumentOpened,
}: {
  isWide: boolean;
  onDocumentOpened: () => void;
}) {
  const fileName = useDocumentStore((state) => state.fileName);
  const hasDocument = useDocumentStore((state) => state.hasDocument);
  const [theme, setAppTheme] = useAppTheme();
  return (
    <div className="shrink-0 bg-background">
      <header className="relative flex h-12 shrink-0 flex-nowrap items-center justify-between gap-2 border-b border-border px-3 sm:px-4 lg:h-header">
        <a
          href="/"
          aria-label="Taraxaco Markdown to PDF converter"
          title="Taraxaco Markdown to PDF converter"
          className="inline-flex h-11 shrink-0 items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <TaraxacoLogo />
        </a>
        {!isWide && (
          <>
            <span
              className="min-w-0 flex-1 truncate text-right text-xs text-muted-foreground"
              title={fileName ?? undefined}
            >
              {hasDocument ? (fileName ?? "Untitled") : ""}
            </span>
            <MobileDocumentMenu onDocumentOpened={onDocumentOpened} />
          </>
        )}
        <div className="hidden shrink-0 flex-nowrap items-center gap-0.5 sm:gap-2 lg:flex">
          <a href={`mailto:${appConfig.env.contactEmail}`} className={headerLinkClassName}>
            <MailIcon aria-hidden="true" className="size-4 sm:size-3.5" />
            <span className="max-sm:sr-only">Contact</span>
          </a>
          <a
            href={appConfig.env.githubUrl}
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
            onClick={() => setAppTheme()}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          >
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          </Button>
        </div>
      </header>
    </div>
  );
}

function MobileWorkspaceBar({
  pane,
  setPane,
  setMobileActionsContainer,
}: {
  pane: WorkspacePane;
  setPane: (pane: WorkspacePane) => void;
  setMobileActionsContainer: (element: HTMLDivElement | null) => void;
}) {
  return (
    <div
      className="mobile-workspace-bar shrink-0 border-t border-border bg-background px-2 lg:hidden"
      aria-label="Workspace controls"
    >
      <div className="flex h-14 items-center gap-2">
        <Tabs
          value={pane}
          onValueChange={(value) => {
            if (value === "editor" || value === "preview") {
              setPane(value);
            }
          }}
          className="min-w-0 flex-1"
        >
          <TabsList
            variant="line"
            activateOnFocus
            aria-label="Choose a pane"
            className="min-h-11 w-full"
          >
            {PANE_TABS.map((tab) => (
              <TabsTrigger
                key={tab.pane}
                value={tab.pane}
                id={`${tab.pane}-tab`}
                aria-controls={tab.controls}
                className="min-h-11"
              >
                {tab.pane === "preview" ? "Preview" : tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div ref={setMobileActionsContainer} className="flex shrink-0 items-center gap-1" />
      </div>
    </div>
  );
}

function useDesktopSettings(isWide: boolean) {
  const [settingsSection, setSettingsSection] = useState<DesktopSettingsSection | null>(null);
  const [focusSettingsOnOpen, setFocusSettingsOnOpen] = useState(false);
  const settingsTrigger = useRef<HTMLElement | null>(null);

  function closeSettings() {
    setSettingsSection(null);
    settingsTrigger.current?.focus();
  }

  function toggleSettings(trigger: HTMLElement, fromKeyboard: boolean) {
    settingsTrigger.current = trigger;
    setFocusSettingsOnOpen(fromKeyboard);
    setSettingsSection((current) => (current ? null : "page"));
  }
  const settingsPanel =
    isWide && settingsSection ? (
      <DesktopSettingsPanel
        section={settingsSection}
        onSectionChange={setSettingsSection}
        onClose={closeSettings}
        focusOnOpen={focusSettingsOnOpen}
      />
    ) : null;

  return { settingsPanel, toggleSettings };
}

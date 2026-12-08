import { useEffect, useState } from "react";
import { appConfig } from "@/config/app-config";
import { hydrateDocumentStore, useDocumentPersistenceError } from "@/stores/document-store";
import { EditorPane } from "@/features/editor/components/editor-pane";
import { PreviewPane } from "@/features/preview/components/preview-pane";
import { createMediaQueryHook } from "@/hooks/create-media-query-hook";
import { useHorizontalSwipe } from "@/hooks/use-horizontal-swipe";
import { AppHeader } from "./components/app-header";
import { AppFooter } from "./components/app-footer";
import { MobileWorkspaceBar } from "./components/mobile-workspace-bar";
import { WorkspacePanes, type WorkspacePane } from "./components/workspace-panes";
import { useDesktopSettings } from "./hooks/use-desktop-settings";

const useWideLayout = createMediaQueryHook(appConfig.workspace.desktopMediaQuery);

export default function App() {
  useEffect(() => {
    void hydrateDocumentStore();
  }, []);
  const persistenceError = useDocumentPersistenceError();
  const workspace = useAppWorkspace();
  const { isWide, setPane, pane, setMobileActionsContainer } = workspace;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <AppHeader isWide={isWide} onDocumentOpened={() => setPane("editor")} />

      <AppWorkspace {...workspace} />

      <PersistenceError message={persistenceError} />

      {!isWide && (
        <MobileWorkspaceBar
          pane={pane}
          setPane={setPane}
          setMobileActionsContainer={setMobileActionsContainer}
        />
      )}

      <AppFooter />
    </div>
  );
}

function useAppWorkspace() {
  const isWide = useWideLayout();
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

  return {
    isWide,
    pane,
    setPane,
    settingsPanel,
    toggleSettings,
    swipeHandlers,
    editorHidden,
    previewHidden,
    mobileActionsContainer,
    setMobileActionsContainer,
  };
}

function PersistenceError({ message }: { message: string | null }) {
  return message ? (
    <p
      role="alert"
      className="border-t border-destructive/30 bg-destructive/5 px-4 py-2 text-sm text-destructive"
    >
      {message}
    </p>
  ) : null;
}

type AppWorkspaceProps = Omit<
  ReturnType<typeof useAppWorkspace>,
  "setPane" | "setMobileActionsContainer"
>;
function AppWorkspace({
  isWide,
  pane,
  swipeHandlers,
  editorHidden,
  previewHidden,
  mobileActionsContainer,
  toggleSettings,
  settingsPanel,
}: AppWorkspaceProps) {
  return (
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
  );
}

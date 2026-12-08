import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { WorkspacePane } from "./workspace-panes";

const PANE_TABS = [
  { pane: "editor", label: "Markdown", controls: "editor-pane" },
  { pane: "preview", label: "Document", controls: "preview-pane" },
] as const satisfies readonly {
  pane: WorkspacePane;
  label: string;
  controls: string;
}[];

export function MobileWorkspaceBar({
  pane,
  setPane,
  setMobileActionsContainer,
}: MobileWorkspaceBarProps) {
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
          <WorkspacePaneTabs />
        </Tabs>
        <div ref={setMobileActionsContainer} className="flex shrink-0 items-center gap-1" />
      </div>
    </div>
  );
}

type MobileWorkspaceBarProps = {
  pane: WorkspacePane;
  setPane: (pane: WorkspacePane) => void;
  setMobileActionsContainer: (element: HTMLDivElement | null) => void;
};

function WorkspacePaneTabs() {
  return (
    <TabsList variant="line" activateOnFocus aria-label="Choose a pane" className="min-h-11 w-full">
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
  );
}

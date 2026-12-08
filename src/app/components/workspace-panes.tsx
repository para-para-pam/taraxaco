import { appConfig } from "@/config/app-config";
import { useEffect, useRef, type ReactNode } from "react";
import type { GroupImperativeHandle, Layout } from "react-resizable-panels";
import { cn } from "@/lib/utils";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";

export type WorkspacePane = "editor" | "preview";

export function WorkspacePanes({ isWide, activePane, editor, preview }: WorkspacePanesProps) {
  const group = useRef<GroupImperativeHandle>(null);
  const desktopLayout = useRef<Layout>({ ...appConfig.workspace.initialLayout });

  useEffect(() => {
    if (isWide) group.current?.setLayout(desktopLayout.current);
  }, [isWide]);

  return (
    <div
      className={cn(
        "h-full min-h-0 w-[200%] motion-safe:transition-transform motion-safe:duration-200 lg:w-full lg:translate-x-0",
        activePane === "preview" ? "max-lg:-translate-x-1/2" : "translate-x-0",
      )}
    >
      <ResizablePanelGroup
        id="workspace-panes"
        orientation="horizontal"
        groupRef={group}
        disabled={!isWide}
        defaultLayout={appConfig.workspace.initialLayout}
        resizeTargetMinimumSize={{ coarse: 44, fine: 12 }}
        onLayoutChanged={(layout, { isUserInteraction }) => {
          if (isWide && isUserInteraction) desktopLayout.current = layout;
        }}
      >
        <WorkspacePanelContents isWide={isWide} editor={editor} preview={preview} />
      </ResizablePanelGroup>
    </div>
  );
}

function WorkspacePanel({ id, isWide, minWidthPx, children }: WorkspacePanelProps) {
  return (
    <ResizablePanel
      id={id}
      defaultSize={`${appConfig.workspace.initialLayout[id]}%`}
      minSize={isWide ? `${minWidthPx}px` : "50%"}
      maxSize={isWide ? "100%" : "50%"}
      className="h-full min-h-0 min-w-0"
      style={{ overflow: "hidden" }}
    >
      {children}
    </ResizablePanel>
  );
}

type WorkspacePanesProps = {
  isWide: boolean;
  activePane: WorkspacePane;
  editor: ReactNode;
  preview: ReactNode;
};

type WorkspacePanelProps = {
  id: keyof typeof appConfig.workspace.initialLayout;
  isWide: boolean;
  minWidthPx: number;
  children: ReactNode;
};

function WorkspacePanelContents({
  isWide,
  editor,
  preview,
}: Pick<WorkspacePanesProps, "isWide" | "editor" | "preview">) {
  return (
    <>
      <WorkspacePanel
        id="markdown-panel"
        isWide={isWide}
        minWidthPx={appConfig.workspace.markdownMinWidthPx}
      >
        {editor}
      </WorkspacePanel>
      <ResizableHandle
        withHandle
        disabled={!isWide}
        aria-label="Resize Markdown and preview panes"
        className="max-lg:hidden"
      />
      <WorkspacePanel
        id="preview-panel"
        isWide={isWide}
        minWidthPx={appConfig.workspace.previewMinWidthPx}
      >
        {preview}
      </WorkspacePanel>
    </>
  );
}

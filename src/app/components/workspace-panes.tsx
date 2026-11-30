import { appConfig } from "@/config/app-config";
import { useEffect, useRef, type ReactNode } from "react";
import type { GroupImperativeHandle, Layout } from "react-resizable-panels";
import { cn } from "@/lib/utils";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";

export type WorkspacePane = "editor" | "preview";

export function WorkspacePanes({
  isWide,
  activePane,
  editor,
  preview,
}: {
  isWide: boolean;
  activePane: WorkspacePane;
  editor: ReactNode;
  preview: ReactNode;
}) {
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
        <ResizablePanel
          id="markdown-panel"
          defaultSize={`${appConfig.workspace.initialLayout["markdown-panel"]}%`}
          minSize={isWide ? `${appConfig.workspace.markdownMinWidthPx}px` : "50%"}
          maxSize={isWide ? "100%" : "50%"}
          className="h-full min-h-0 min-w-0"
          style={{ overflow: "hidden" }}
        >
          {editor}
        </ResizablePanel>
        <ResizableHandle
          withHandle
          disabled={!isWide}
          aria-label="Resize Markdown and preview panes"
          className="max-lg:hidden"
        />
        <ResizablePanel
          id="preview-panel"
          defaultSize={`${appConfig.workspace.initialLayout["preview-panel"]}%`}
          minSize={isWide ? `${appConfig.workspace.previewMinWidthPx}px` : "50%"}
          maxSize={isWide ? "100%" : "50%"}
          className="h-full min-h-0 min-w-0"
          style={{ overflow: "hidden" }}
        >
          {preview}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}

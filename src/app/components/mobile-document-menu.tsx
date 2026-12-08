import { appConfig } from "@/config/app-config";
import { useState } from "react";
import {
  MenuIcon,
  FilePlusIcon,
  FolderOpenIcon,
  DownloadIcon,
  InfoIcon,
  MailIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GitHubMarkIcon } from "@/components/icons/github-mark-icon";
import { Dialog } from "@/components/ui/dialog";
import { AboutDialogContent } from "./about-dialog-content";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppTheme } from "@/hooks/use-app-theme";
import { MARKDOWN_ACCEPT } from "@/features/editor/utils/read-markdown-file";
import { useDocumentStore } from "@/stores/document-store";
import { downloadMarkdownSource } from "@/features/editor/utils/download-markdown-source";
import { useMarkdownImport } from "@/features/editor/hooks/use-markdown-import";
import { ImportError } from "@/features/editor/components/import-error";

export function MobileDocumentMenu({ onDocumentOpened }: { onDocumentOpened: () => void }) {
  const [aboutOpen, setAboutOpen] = useState(false);
  const importer = useMarkdownImport(onDocumentOpened);
  const { handleChooseFile, handleNewDocument, errorMessage, dismissError, statusMessage } =
    importer;
  return (
    <>
      <MarkdownFileInput importer={importer} />
      <DocumentDropdown
        onOpen={handleChooseFile}
        onNew={handleNewDocument}
        onAbout={() => setAboutOpen(true)}
      />
      <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <AboutDialogContent />
      </Dialog>
      {errorMessage ? (
        <ImportError
          message={errorMessage}
          onDismiss={dismissError}
          className="absolute inset-x-0 top-full z-20"
        />
      ) : null}
      <div className="sr-only" role="status">
        {statusMessage}
      </div>
    </>
  );
}

function DocumentMenuActions({ onOpen, onNew }: { onOpen: () => void; onNew: () => void }) {
  const hasDocument = useDocumentStore((state) => state.hasDocument);
  const fileName = useDocumentStore((state) => state.fileName);
  const markdown = useDocumentStore((state) => state.markdown);
  return (
    <DropdownMenuGroup>
      <DropdownMenuItem onClick={onOpen}>
        <FolderOpenIcon />
        Open Markdown
      </DropdownMenuItem>
      <DropdownMenuItem onClick={onNew}>
        <FilePlusIcon />
        New document
      </DropdownMenuItem>
      <DropdownMenuItem
        disabled={!hasDocument}
        onClick={() => downloadMarkdownSource(markdown, fileName)}
      >
        <DownloadIcon />
        Download Markdown
      </DropdownMenuItem>
    </DropdownMenuGroup>
  );
}
function AppMenuActions({ onAbout }: { onAbout: () => void }) {
  const [theme, setAppTheme] = useAppTheme();
  return (
    <DropdownMenuGroup>
      <DropdownMenuItem onClick={() => setAppTheme()}>
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        {theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      </DropdownMenuItem>
      <DropdownMenuLinkItem
        href={appConfig.env.githubUrl}
        target="_blank"
        rel="noreferrer"
        closeOnClick
      >
        <GitHubMarkIcon />
        GitHub<span className="sr-only"> (opens in a new tab)</span>
      </DropdownMenuLinkItem>
      <DropdownMenuLinkItem href={`mailto:${appConfig.env.contactEmail}`} closeOnClick>
        <MailIcon />
        Contact
      </DropdownMenuLinkItem>
      <DropdownMenuItem onClick={onAbout}>
        <InfoIcon aria-hidden="true" />
        About &amp; support
      </DropdownMenuItem>
    </DropdownMenuGroup>
  );
}

function DocumentDropdown({
  onOpen,
  onNew,
  onAbout,
}: {
  onOpen: () => void;
  onNew: () => void;
  onAbout: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="secondary" size="icon" aria-label="Menu" />}>
        <MenuIcon strokeWidth={2.25} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DocumentMenuActions onOpen={onOpen} onNew={onNew} />
        <DropdownMenuSeparator />
        <AppMenuActions onAbout={onAbout} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MarkdownFileInput({ importer }: { importer: ReturnType<typeof useMarkdownImport> }) {
  const { fileInputRef, handleFileChange } = importer;
  return (
    <input
      ref={fileInputRef}
      type="file"
      accept={MARKDOWN_ACCEPT}
      onChange={handleFileChange}
      className="hidden"
      tabIndex={-1}
      aria-label="Open Markdown file"
    />
  );
}

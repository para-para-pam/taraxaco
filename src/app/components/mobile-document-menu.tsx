import { BitcoinSupport } from "@/features/support/components/bitcoin-support";
import { appConfig } from "@/config/app-config";
import { useState } from "react";
import {
  MenuIcon,
  FilePlusIcon,
  FolderOpenIcon,
  DownloadIcon,
  HeartIcon,
  MailIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppVersion } from "@/components/app-version";
import { GitHubMarkIcon } from "@/components/icons/github-mark-icon";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  const [theme, setAppTheme] = useAppTheme();
  const [aboutOpen, setAboutOpen] = useState(false);
  const hasDocument = useDocumentStore((state) => state.hasDocument);
  const fileName = useDocumentStore((state) => state.fileName);
  const markdown = useDocumentStore((state) => state.markdown);
  const {
    fileInputRef,
    statusMessage,
    errorMessage,
    dismissError,
    handleChooseFile,
    handleFileChange,
    handleNewDocument,
  } = useMarkdownImport(onDocumentOpened);
  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={MARKDOWN_ACCEPT}
        onChange={handleFileChange}
        className="hidden"
        tabIndex={-1}
        aria-label="Open Markdown file"
      />
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="secondary" size="icon" aria-label="Menu" />}>
          <MenuIcon strokeWidth={2.25} aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={handleChooseFile}>
              <FolderOpenIcon />
              Open Markdown
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleNewDocument}>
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
          <DropdownMenuSeparator />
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
            <DropdownMenuItem onClick={() => setAboutOpen(true)}>
              <HeartIcon />
              About &amp; support
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>About {appConfig.app.name}</DialogTitle>
            <DialogDescription>A free Markdown editor and PDF converter.</DialogDescription>
          </DialogHeader>
          <p className="text-sm">Your data stays on this computer. Nothing is sent to a server.</p>
          <p className="text-sm text-muted-foreground">
            Support the project by sharing it, reporting issues, or contributing on GitHub.
          </p>
          <BitcoinSupport />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href={appConfig.env.githubUrl} target="_blank" rel="noreferrer" />}
            >
              GitHub<span className="sr-only"> (opens in a new tab)</span>
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href={`mailto:${appConfig.env.contactEmail}`} />}
            >
              <MailIcon data-icon="inline-start" />
              Contact
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            © {appConfig.runtime.currentYear} {appConfig.app.copyrightOwner}{" "}
            <span aria-hidden="true">·</span> <AppVersion />
          </p>
        </DialogContent>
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

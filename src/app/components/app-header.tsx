import { InfoIcon, MoonIcon, SunIcon } from "lucide-react";
import { appConfig } from "@/config/app-config";
import { TaraxacoLogo } from "@/components/taraxaco-logo";
import { Button } from "@/components/ui/button";
import { GitHubMarkIcon } from "@/components/icons/github-mark-icon";
import { useDocumentStore } from "@/stores/document-store";
import { useAppTheme } from "@/hooks/use-app-theme";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { AboutDialogContent } from "./about-dialog-content";
import { MobileDocumentMenu } from "./mobile-document-menu";

const headerLinkClassName =
  "text-muted-foreground hover:text-foreground inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-8 sm:px-2";

export function AppHeader({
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
          <Dialog>
            <DialogTrigger render={<Button variant="ghost" size="sm" />}>
              <InfoIcon data-icon="inline-start" aria-hidden="true" />
              About
            </DialogTrigger>
            <AboutDialogContent />
          </Dialog>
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

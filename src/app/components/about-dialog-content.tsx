import { MailIcon } from "lucide-react";
import { appConfig } from "@/config/app-config";
import { AppVersion } from "@/components/app-version";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BitcoinSupport } from "@/features/support/components/bitcoin-support";

export function AboutDialogContent() {
  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>About {appConfig.app.name}</DialogTitle>
        <DialogDescription>A free Markdown editor and PDF converter.</DialogDescription>
      </DialogHeader>
      <p className="text-sm">Your data stays on this computer. Nothing is sent to a server.</p>
      <p className="text-sm text-muted-foreground">
        Support the project by sharing it, reporting issues, or contributing on GitHub.
      </p>
      <p className="text-sm text-muted-foreground">
        Interested in collaborating? If you need bulk conversion, larger PDFs, or custom themes or
        fonts, contact me.
      </p>
      <BitcoinSupport />
      <div className="flex flex-wrap gap-2">
        <a
          className={buttonVariants({ variant: "outline" })}
          href={appConfig.env.githubUrl}
          target="_blank"
          rel="noreferrer"
        >
          GitHub<span className="sr-only"> (opens in a new tab)</span>
        </a>
        <a
          className={buttonVariants({ variant: "outline" })}
          href={`mailto:${appConfig.env.contactEmail}`}
        >
          <MailIcon data-icon="inline-start" />
          Contact
        </a>
      </div>
      <p className="text-xs text-muted-foreground">
        © {appConfig.runtime.currentYear} {appConfig.app.copyrightOwner}{" "}
        <span aria-hidden="true">·</span> <AppVersion />
      </p>
    </DialogContent>
  );
}

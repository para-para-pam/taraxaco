import { appConfig } from "@/config/app-config";
import { AppVersion } from "@/components/app-version";
import { BitcoinSupport } from "@/features/support/components/bitcoin-support";

export function AppFooter() {
  return (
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
  );
}

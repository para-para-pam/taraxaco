import { useState } from "react";
import { CopyIcon, HeartIcon } from "lucide-react";
import { appConfig } from "@/config/app-config";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function BitcoinSupport() {
  const [message, setMessage] = useState("");
  const address = appConfig.env.bitcoinAddress;
  if (!address) return null;

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address);
      setMessage("Address copied.");
    } catch {
      setMessage("Could not copy. Select and copy the address manually.");
    }
  }

  return (
    <Dialog onOpenChange={() => setMessage("")}>
      <DialogTrigger render={<Button variant="outline" className="min-h-11" />}>
        <HeartIcon data-icon="inline-start" />
        Support
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <BitcoinSupportDetails address={address} />
        <div className="grid gap-2">
          <Button onClick={() => void copyAddress()} className="min-h-11">
            <CopyIcon data-icon="inline-start" />
            Copy address
          </Button>
          <a
            href={`bitcoin:${address}`}
            className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
          >
            Open Bitcoin wallet
          </a>
        </div>
        <p role="status" className="text-sm text-muted-foreground" aria-live="polite">
          {message}
        </p>
      </DialogContent>
    </Dialog>
  );
}

function BitcoinSupportDetails({ address }: { address: string }) {
  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle>Support with Bitcoin</DialogTitle>
        <DialogDescription>
          Help keep {appConfig.app.name} free. Support is optional, and every feature stays free.
        </DialogDescription>
      </DialogHeader>
      <img
        src={appConfig.support.bitcoinQrCode}
        alt="Bitcoin donation QR code"
        width={256}
        height={256}
        className="mx-auto aspect-square w-56 max-w-full rounded-lg"
      />
      <p className="text-center text-xs text-muted-foreground">
        Send only Bitcoin (BTC) on the Bitcoin network.
      </p>
      <div className="rounded-lg border bg-muted/50 p-3 font-mono text-xs leading-5 break-all select-text">
        {address}
      </div>
    </>
  );
}

import { appConfig } from "@/config/app-config";
export function AppVersion() {
  return (
    <span className="text-xs text-muted-foreground" title="App version">
      v{appConfig.app.version}
    </span>
  );
}

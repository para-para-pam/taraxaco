import { appConstants } from "./app-constants";

/** One immutable configuration snapshot per module initialization / page load. */
export const appConfig = Object.freeze({
  ...appConstants,
  support: Object.freeze({ bitcoinQrCode: __APP_BUILD_CONFIG__.bitcoinQrCode }),
  app: Object.freeze({
    name: __APP_BUILD_CONFIG__.env.appDisplayName,
    copyrightOwner: __APP_BUILD_CONFIG__.env.copyrightOwner,
    version: __APP_BUILD_CONFIG__.version,
  }),
  preview: Object.freeze({
    ...appConstants.preview,
    updateIntervalMs: __APP_BUILD_CONFIG__.env.previewUpdateIntervalMs,
  }),
  env: Object.freeze({ ...__APP_BUILD_CONFIG__.env }),
  runtime: Object.freeze({ currentYear: String(new Date().getFullYear()) }),
});

export type AppConfig = typeof appConfig;

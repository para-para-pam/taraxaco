/** Public, serializable values supplied by Vite after validation. */
export interface PublicEnvironment {
  readonly bitcoinAddress: string;
  readonly contactEmail: string;
  readonly githubUrl: string;
  readonly appDisplayName: string;
  readonly copyrightOwner: string;
  readonly siteUrl: string;
  readonly previewUpdateIntervalMs: number;
}

export interface AppBuildConfig {
  readonly bitcoinQrCode: string;
  readonly version: string;
  readonly env: PublicEnvironment;
}

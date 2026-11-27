/** Public, serializable values supplied by Vite after validation. */
export interface PublicEnvironment {
  readonly contactEmail: string;
  readonly githubUrl: string;
  readonly appDisplayName: string;
  readonly copyrightOwner: string;
  readonly previewUpdateIntervalMs: number;
}

export interface AppBuildConfig {
  readonly version: string;
  readonly env: PublicEnvironment;
}

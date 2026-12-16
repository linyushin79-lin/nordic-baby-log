/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface AppReleaseBuildMeta {
  version: string;
  releaseDate: string;
  title: string;
  highlights: string[];
  buildId: string;
  buildTime: string;
}

declare const __APP_VERSION__: string;
declare const __APP_BUILD_TIME__: string;
declare const __APP_BUILD_ID__: string;
declare const __APP_RELEASE__: AppReleaseBuildMeta;

/// <reference types="vite/client" />

declare module 'virtual:mortal-avatar-sources' {
  const sources: Readonly<Record<string, string | undefined>>;
  export default sources;
}

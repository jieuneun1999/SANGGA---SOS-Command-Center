// The existing Expo web dependency has no server-rendering types installed.
// This is the only server API used by the isolated presentation tests.
declare module 'react-dom/server' {
  import type { ReactNode } from 'react';
  export function renderToStaticMarkup(node: ReactNode): string;
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * A build points at a loopback API (`http://127.0.0.1:4400`). When the page itself is
 * served from a public host (the demo tunnel), that loopback address would be the
 * visitor's own machine, so the API is reached through the page's own origin instead.
 */
export function resolveApiOrigin(configured: string): string {
  if (typeof window === 'undefined' || !window.location?.hostname) return configured;
  let configuredHost: string;
  try {
    configuredHost = new URL(configured).hostname;
  } catch {
    return configured;
  }
  const pageIsLocal = LOOPBACK_HOSTS.has(window.location.hostname);
  return LOOPBACK_HOSTS.has(configuredHost) && !pageIsLocal ? window.location.origin : configured;
}

/**
 * Recovery for pages left running across a deploy.
 *
 * A browser that loaded the previous build keeps requesting script chunks by
 * their old hashed filenames. Those files are gone once the new build is
 * serving, so the request 404s and the page dies on an error the user can
 * only clear by reloading. Reloading for them is the whole fix, but it has to
 * happen at most once: if the failure is not actually a stale chunk, a reload
 * would loop forever.
 */

const RELOAD_MARKER = "ideologi:stale-build-reload";

/** How long a reload attempt suppresses another one for the same session. */
const RELOAD_COOLDOWN_MS = 60_000;

const STALE_CHUNK_PATTERNS = [
  /ChunkLoadError/i,
  /Loading chunk [\w-]+ failed/i,
  /Loading CSS chunk/i,
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
];

export function isStaleBuildError(error: unknown): boolean {
  if (!error) {
    return false;
  }

  const name = (error as { name?: unknown }).name;
  if (typeof name === "string" && /ChunkLoadError/i.test(name)) {
    return true;
  }

  const message = (error as { message?: unknown }).message;
  const text = typeof message === "string" ? message : String(error);

  return STALE_CHUNK_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Reloads the page when `error` is a stale-build failure and no reload has
 * already been attempted. Returns whether a reload was started, so callers
 * can keep their fallback UI hidden while the page is on its way out.
 */
export function reloadOnceForStaleBuild(error: unknown): boolean {
  if (typeof window === "undefined" || !isStaleBuildError(error)) {
    return false;
  }

  try {
    const previous = Number(window.sessionStorage.getItem(RELOAD_MARKER));

    if (previous && Date.now() - previous < RELOAD_COOLDOWN_MS) {
      return false;
    }

    window.sessionStorage.setItem(RELOAD_MARKER, String(Date.now()));
  } catch {
    // Storage can be unavailable in private modes. Without a marker there is
    // no way to rule out a reload loop, so leave the error on screen.
    return false;
  }

  window.location.reload();
  return true;
}

// Public page routes. Anything not listed here is treated as protected.
// Shared by the middleware and ProtectedLayout, so no server-only imports.

const PUBLIC_EXACT_ROUTES = new Set<string>([
  "/",
  "/hyperlogues",
  "/hyperlogues/posted",
  "/login",
  "/signup",
]);

const PUBLIC_PREFIX_ROUTES = ["/legal"];

function normalizePathname(pathname: string): string {
  if (typeof pathname !== "string" || pathname.length === 0) {
    return "/";
  }

  let path = pathname.replace(/^\/+/, "/");

  if (path.length > 1) {
    path = path.replace(/\/+$/, "");
  }

  return path;
}

function hasTraversalSegment(pathname: string): boolean {
  return pathname
    .split("/")
    .some((segment) => segment === "." || segment === "..");
}

export function isPublicRoute(pathname: string): boolean {
  if (hasTraversalSegment(pathname)) {
    return false;
  }

  const path = normalizePathname(pathname);

  if (PUBLIC_EXACT_ROUTES.has(path)) {
    return true;
  }

  return PUBLIC_PREFIX_ROUTES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}

export function isProtectedRoute(pathname: string): boolean {
  return !isPublicRoute(pathname);
}

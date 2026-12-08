/**
 * Returns the value only if it is a safe same-origin path, otherwise null.
 * A safe path begins with a single "/". Protocol-relative targets ("//host",
 * "/\host"), absolute URLs, and control characters are rejected so a
 * ?redirect= parameter can never bounce the user to an external site.
 */
export function safeRedirectParam(
  value: string | null | undefined
): string | null {
  if (typeof value !== "string") {
    return null;
  }
  if (!value.startsWith("/")) {
    return null;
  }
  if (value.length > 1 && (value[1] === "/" || value[1] === "\\")) {
    return null;
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    return null;
  }
  return value;
}

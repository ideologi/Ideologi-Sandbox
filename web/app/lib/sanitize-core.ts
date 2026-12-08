import sanitizeHtmlLib from "sanitize-html";
import { sanitizeSchema } from "./sanitization";

// Parser-based sanitization for user-authored content. App code should import
// the server-only re-export at app/lib/server/sanitize.ts; this unguarded module
// exists so the logic can be unit-tested with a plain tsx runner. It covers the
// paths that bypass React/rehype: data written to the database and content placed
// into HTML emails (the render path is handled by rehypeSanitizePlugin in
// app/lib/sanitization.ts). Allowed tags mirror sanitizeSchema.tagNames so the
// storage allowlist can never drift wider than the render allowlist.

const ALLOWED_TAGS = ((sanitizeSchema.tagNames as string[] | undefined) ?? []).slice();

const SANITIZE_OPTIONS: sanitizeHtmlLib.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    a: ["href", "target", "rel"],
    img: ["src", "alt", "width", "height", "loading"],
    ol: ["start"],
    code: ["class", "className"],
    pre: ["class", "className"],
    span: ["class", "className"],
    div: ["class", "className", "data-color-mode"],
    input: ["type", "checked", "disabled"],
  },
  // Only these URL schemes survive. javascript:, vbscript:, file:, etc. are dropped.
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: {
    a: ["http", "https", "mailto"],
    img: ["http", "https", "data"],
  },
  allowProtocolRelative: false,
  // Disallowed tags are removed; <script>/<style> contents are discarded entirely
  // (sanitize-html treats them as non-text tags by default).
  disallowedTagsMode: "discard",
};

// Sanitize rich-text HTML before storing it or rendering it outside React: keeps
// a safe subset of formatting tags and strips scripting vectors. Name kept for
// backwards compatibility with existing call sites.
export function sanitizeMarkdown(input: string): string {
  if (!input || typeof input !== "string") {
    return "";
  }
  return sanitizeHtmlLib(input, SANITIZE_OPTIONS).trim();
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_match, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&nbsp;/gi, " ")
    // Ampersand must be decoded last so sequences like &amp;lt; round-trip correctly.
    .replace(/&amp;/gi, "&");
}

function toPlainText(input: string): string {
  if (!input || typeof input !== "string") {
    return "";
  }
  const stripped = sanitizeHtmlLib(input, {
    allowedTags: [],
    allowedAttributes: {},
    disallowedTagsMode: "discard",
  });
  return decodeHtmlEntities(stripped);
}

// Strip all markup from a short field (e.g. a title). Output is not HTML-escaped;
// escape at the output boundary (React does this automatically, or use escapeHtml).
export function sanitizeText(input: string): string {
  return toPlainText(input).trim();
}

// Collapse stored rich text to a single line of plain text for inlining into an
// email. Still pass the result through escapeHtml before placing it in HTML.
export function richTextToPlainText(input: string): string {
  return toPlainText(input).replace(/\s+/g, " ").trim();
}

// Entity-encode a string for safe interpolation into raw HTML (e.g. an email
// template not rendered through React/rehype).
export function escapeHtml(input: string): string {
  if (!input || typeof input !== "string") {
    return "";
  }
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

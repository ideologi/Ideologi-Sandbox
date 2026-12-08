import "server-only";

// Server-only entry point for content sanitization; keeps sanitize-html out of
// client bundles. Implementation is in sanitize-core.ts (testable without the guard).
export {
  sanitizeMarkdown,
  sanitizeText,
  richTextToPlainText,
  escapeHtml,
} from "@/app/lib/sanitize-core";

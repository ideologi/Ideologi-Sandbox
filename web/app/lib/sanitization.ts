/**
 * Client-safe sanitization config for the markdown RENDER path.
 *
 * This module is imported by client components (e.g. MarkdownRenderer), so it
 * must stay free of server-only dependencies. The server-side sanitization of
 * stored / emailed content lives in app/lib/server/sanitize.ts.
 */

import rehypeSanitize, { defaultSchema } from "rehype-sanitize";

/**
 * Custom schema extending default rehype-sanitize schema
 * Allows safe markdown elements while blocking XSS vectors
 */
export const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    // Allow class on code blocks for syntax highlighting
    code: [...(defaultSchema.attributes?.code || []), "className"],
    // Allow data attributes on divs for styling
    div: [...(defaultSchema.attributes?.div || []), "className", "data-color-mode"],
    // Allow target and rel on links (we add these ourselves)
    a: [...(defaultSchema.attributes?.a || []), "target", "rel"],
    // Allow alt, src, width, height on images
    img: [...(defaultSchema.attributes?.img || []), "alt", "src", "width", "height", "loading"],
    // Allow spans with className for styling
    span: [...(defaultSchema.attributes?.span || []), "className"],
    // Allow pre with className for code blocks
    pre: [...(defaultSchema.attributes?.pre || []), "className"],
    // Allow start attribute on ordered lists for proper numbering (e.g., starting from 11 instead of 1)
    ol: [...(defaultSchema.attributes?.ol || []), "start"],
  },
  // Allowed tag names (block dangerous ones)
  tagNames: [
    // Block-level
    "article", "blockquote", "br", "div", "footer", "h1", "h2", "h3", "h4", "h5", "h6",
    "header", "hr", "li", "ol", "p", "pre", "section", "ul",
    // Inline
    "a", "abbr", "b", "bdi", "bdo", "cite", "code", "data", "del", "dfn", "em",
    "i", "ins", "kbd", "mark", "q", "s", "samp", "small", "span", "strong", "sub",
    "sup", "time", "u", "var",
    // Tables
    "table", "tbody", "td", "tfoot", "th", "thead", "tr",
    // Media (safe ones)
    "img",
    // Task lists
    "input",
  ],
  // Allowed protocols for href/src
  protocols: {
    href: ["http", "https", "mailto"],
    src: ["http", "https", "data"],
  },
};

/**
 * Rehype sanitize plugin configured with our custom schema
 * Use this in markdown renderers: rehypePlugins={[rehypeSanitizePlugin]}
 */
export const rehypeSanitizePlugin: [typeof rehypeSanitize, typeof sanitizeSchema] = [rehypeSanitize, sanitizeSchema];

/**
 * Type guard to check if a value is a non-empty string
 */
export function isValidString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

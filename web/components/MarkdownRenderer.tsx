"use client";

import dynamic from "next/dynamic";
import { rehypeSanitizePlugin } from "@/app/lib/sanitization";

// Dynamically import MDEditor.Markdown to avoid SSR issues
const MarkdownPreview = dynamic(
  () => import("@uiw/react-md-editor").then((mod) => mod.default.Markdown),
  {
    ssr: false,
    loading: () => <p>Loading...</p>
  }
);

// Rehype plugin to add target="_blank" to all external links
const rehypeExternalLinks = () => {
  return (tree: any) => {
    const visit = (node: any) => {
      if (node.type === 'element' && node.tagName === 'a') {
        const href = node.properties?.href;
        if (href && (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('//'))) {
          node.properties = node.properties || {};
          node.properties.target = '_blank';
          node.properties.rel = 'noopener noreferrer';
        }
      }
      if (node.children) {
        node.children.forEach(visit);
      }
    };
    visit(tree);
  };
};

interface MarkdownRendererProps {
  source: string;
  style?: React.CSSProperties;
  rehypePlugins?: any[];
  remarkPlugins?: any[];
  openLinksInNewTab?: boolean;
}

export default function MarkdownRenderer({ 
  source, 
  style, 
  rehypePlugins = [], 
  remarkPlugins = [],
  openLinksInNewTab = true
}: MarkdownRendererProps) {
  // Always include sanitization plugin first, then external links, then custom plugins
  const finalRehypePlugins = openLinksInNewTab 
    ? [rehypeSanitizePlugin, rehypeExternalLinks, ...rehypePlugins]
    : [rehypeSanitizePlugin, ...rehypePlugins];

  return (
    <div className="markdown-content" data-color-mode="light">
      <MarkdownPreview
        source={source}
        style={style}
        rehypePlugins={finalRehypePlugins}
        remarkPlugins={remarkPlugins}
      />
    </div>
  );
}
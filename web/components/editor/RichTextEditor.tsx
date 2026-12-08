"use client";

import * as React from "react";
import { useEditor, EditorContent, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import {
  Bold,
  Italic,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Link as LinkIcon,
  Image as ImageIcon,
  Loader2,
  Trash2,
} from "lucide-react";
import clsx from "clsx";
import { useToast } from "@/components/ui/use-toast";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getCsrfHeaders } from "@/app/lib/client/csrf";
import {
  ALLOWED_FILE_SIZE,
  ALLOWED_FILE_TYPES,
  MAX_IMAGE_DIMENSION,
} from "@/app/lib/constants";

// Allowed link protocols; anything else is rejected on input and again server-side.
const ALLOWED_LINK_PROTOCOLS = ["http:", "https:", "mailto:"] as const;

const IMAGE_SIZES = [
  { label: "Small", width: "320" },
  { label: "Medium", width: "560" },
  { label: "Large", width: "800" },
  { label: "Full", width: "100%" },
] as const;

// Controls an editor instance exposes. Omitted ones are dropped from the
// toolbar and disabled in the schema (so paste/markdown can't reintroduce them).
export type EditorFeature =
  | "heading"
  | "bold"
  | "italic"
  | "bulletList"
  | "orderedList"
  | "blockquote"
  | "code"
  | "link"
  | "image";

// Default toolbar: header (single level), bold, italic, lists, link, image.
// Quote, code, multi-level headers and nested lists are intentionally excluded.
const DEFAULT_FEATURES: EditorFeature[] = [
  "heading",
  "bold",
  "italic",
  "bulletList",
  "orderedList",
  "link",
  "image",
];

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => element.getAttribute("width"),
        renderHTML: (attributes) =>
          attributes.width ? { width: attributes.width } : {},
      },
      height: {
        default: null,
        parseHTML: (element) => element.getAttribute("height"),
        renderHTML: (attributes) =>
          attributes.height ? { height: attributes.height } : {},
      },
      alt: {
        default: null,
        parseHTML: (element) => element.getAttribute("alt"),
        renderHTML: (attributes) =>
          attributes.alt ? { alt: attributes.alt } : {},
      },
    };
  },
});

// Checks a URL against the link protocol allowlist before it's used as an href.
export function isAllowedLinkUrl(rawUrl: string): boolean {
  const url = rawUrl.trim();
  if (!url) return false;

  const lowered = url.toLowerCase();
  if (
    lowered.startsWith("javascript:") ||
    lowered.startsWith("data:") ||
    lowered.startsWith("vbscript:") ||
    lowered.startsWith("file:")
  ) {
    return false;
  }

  // mailto: links don't parse as URLs with a base, handle explicitly
  if (lowered.startsWith("mailto:")) {
    return lowered.length > "mailto:".length;
  }

  try {
    // Allow protocol-relative and absolute http(s) URLs.
    const parsed = new URL(url, "https://relative.invalid");
    return (ALLOWED_LINK_PROTOCOLS as readonly string[]).includes(parsed.protocol);
  } catch {
    return false;
  }
}

// Reads an image's pixel dimensions in the browser. Returns null if the file
// can't be decoded (the server check is the authoritative backstop).
function readImageDimensions(
  file: File
): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

// Collapses a visually-empty editor down to "" so it can't pass a required check.
export function normalizeHtml(html: string): string {
  if (!html) return "";

  const stripped = html
    .replace(/<p>\s*<\/p>/gi, "")
    .replace(/<p><br><\/p>/gi, "")
    .replace(/&nbsp;/gi, "")
    .replace(/\u00a0/g, "")
    .replace(/\u200b/g, "")
    .trim();

  return stripped;
}

export interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  title?: string;
  placeholder?: string;
  readOnly?: boolean;
  /** Max visible-text characters allowed. Enforced (typing/paste is blocked
   *  past it) and surfaced via the "N characters left" counter. */
  maxLength?: number;
  /** Formatting controls this instance exposes. Defaults to the full set.
   *  Controls left out are removed from the toolbar and disabled in the schema. */
  features?: EditorFeature[];
  /** Heading levels this instance allows. Restricting to a single level (e.g.
   *  [1]) renders one "Header" button and blocks multi-level headers. */
  headingLevels?: HeadingLevel[];
  /** When false, list items cannot be nested (Tab indentation is blocked). */
  allowNestedLists?: boolean;
}

export default function RichTextEditor({
  value,
  onChange,
  className = "",
  title = "",
  placeholder = "Enter a description",
  readOnly = false,
  maxLength = 5000,
  features = DEFAULT_FEATURES,
  headingLevels = [1],
  allowNestedLists = false,
}: RichTextEditorProps) {
  const { toast } = useToast();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const editorRef = React.useRef<Editor | null>(null);
  const featureSet = React.useMemo(() => new Set(features), [features]);
  const imageEnabled = featureSet.has("image");
  // Refs the once-created editorProps handlers read at runtime.
  const imageEnabledRef = React.useRef(imageEnabled);
  const allowNestedListsRef = React.useRef(allowNestedLists);
  React.useEffect(() => {
    imageEnabledRef.current = imageEnabled;
    allowNestedListsRef.current = allowNestedLists;
  }, [imageEnabled, allowNestedLists]);
  // Last HTML we emitted or pushed in, so external value changes don't fight typing.
  const lastHtmlRef = React.useRef<string>(value ?? "");
  const [isUploading, setIsUploading] = React.useState(false);

  const uploadImageFile = React.useCallback(
    async (file: File): Promise<string> => {
      const formData = new FormData();
      formData.append("file", file, file.name);

      const response = await fetch(
        `/api/upload-image?filename=${encodeURIComponent(file.name)}`,
        {
          method: "POST",
          body: formData,
          headers: { ...getCsrfHeaders() },
        }
      );

      if (!response.ok) {
        let message = `Upload failed (status ${response.status})`;
        try {
          const data = await response.json();
          message = data.details || data.error || message;
        } catch {
          /* ignore parse errors */
        }
        throw new Error(message);
      }

      const { url } = await response.json();
      return url as string;
    },
    []
  );

  const insertImageFiles = React.useCallback(
    async (fileList: FileList | File[] | null | undefined) => {
      const editor = editorRef.current;
      if (!editor || isUploading || !fileList) return;

      const allFiles = Array.from(fileList);
      const images = allFiles.filter((file) =>
        file.type.startsWith("image/")
      );
      if (images.length === 0) {
        if (allFiles.length > 0) {
          toast({
            title: "No image found",
            description: "Please choose a JPEG, PNG, or WebP image file.",
            variant: "destructive",
          });
        }
        return;
      }

      setIsUploading(true);
      try {
        for (const file of images) {
          if (file.size === 0) {
            toast({
              title: "Empty file",
              description: `${file.name} is empty (0 bytes) and was skipped.`,
              variant: "destructive",
            });
            continue;
          }

          if (!ALLOWED_FILE_TYPES.includes(file.type)) {
            toast({
              title: "Invalid file type",
              description: `${file.name} is not an allowed image type (JPEG, PNG, or WebP).`,
              variant: "destructive",
            });
            continue;
          }

          if (file.size > ALLOWED_FILE_SIZE) {
            toast({
              title: "File too large",
              description: `${file.name} exceeds the ${(
                ALLOWED_FILE_SIZE /
                (1024 * 1024)
              ).toFixed(0)}MB limit (${(file.size / (1024 * 1024)).toFixed(
                2
              )}MB).`,
              variant: "destructive",
            });
            continue;
          }

          const dimensions = await readImageDimensions(file);
          if (
            dimensions &&
            (dimensions.width > MAX_IMAGE_DIMENSION ||
              dimensions.height > MAX_IMAGE_DIMENSION)
          ) {
            toast({
              title: "Image too large",
              description: `${file.name} is ${dimensions.width}x${dimensions.height}px; the maximum is ${MAX_IMAGE_DIMENSION}x${MAX_IMAGE_DIMENSION}px.`,
              variant: "destructive",
            });
            continue;
          }

          const url = await uploadImageFile(file);
          editor
            .chain()
            .focus()
            .insertContent({
              type: "image",
              attrs: { src: url, alt: file.name, width: "100%" },
            })
            .run();
        }

        toast({
          title: "Image uploaded",
          description: "Your image has been added to the editor.",
        });
      } catch (error) {
        toast({
          title: "Upload failed",
          description:
            error instanceof Error ? error.message : "Unknown error.",
          variant: "destructive",
        });
      } finally {
        setIsUploading(false);
      }
    },
    [isUploading, toast, uploadImageFile]
  );

  const insertImageFilesRef = React.useRef(insertImageFiles);
  React.useEffect(() => {
    insertImageFilesRef.current = insertImageFiles;
  }, [insertImageFiles]);

  // Pasted screenshots can arrive via items (kind "file") instead of files, so check both.
  const getImageFilesFromDataTransfer = (
    dt: DataTransfer | null | undefined
  ): File[] => {
    if (!dt) return [];

    const fromFiles = (dt.files ? Array.from(dt.files) : []).filter((file) =>
      file.type.startsWith("image/")
    );
    if (fromFiles.length > 0) return fromFiles;

    return (dt.items ? Array.from(dt.items) : [])
      .filter((item) => item.kind === "file")
      .map((item) => item.getAsFile())
      .filter(
        (file): file is File => file !== null && file.type.startsWith("image/")
      );
  };

  const starterKitOptions: NonNullable<
    Parameters<typeof StarterKit.configure>[0]
  > = {
    // Markdown has no native underline; disabling keeps the round-trip clean.
    underline: false,
    heading: featureSet.has("heading") ? { levels: headingLevels } : false,
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: "https",
      protocols: ["mailto"],
      HTMLAttributes: {
        rel: "noopener noreferrer",
        target: "_blank",
      },
      isAllowedUri: (url, ctx) =>
        ctx.defaultValidate(url) && isAllowedLinkUrl(url),
    },
  };
  if (!featureSet.has("blockquote")) starterKitOptions.blockquote = false;
  if (!featureSet.has("code")) {
    starterKitOptions.code = false;
    starterKitOptions.codeBlock = false;
  }
  if (!featureSet.has("bulletList")) starterKitOptions.bulletList = false;
  if (!featureSet.has("orderedList")) starterKitOptions.orderedList = false;

  const editor = useEditor({
    immediatelyRender: false,
    editable: !readOnly,
    content: value ?? "",
    contentType: "markdown",
    extensions: [
      StarterKit.configure(starterKitOptions),
      ResizableImage.configure({ inline: false, allowBase64: false }),
      Placeholder.configure({ placeholder }),
      Markdown,
      CharacterCount.configure({ limit: maxLength }),
    ],
    editorProps: {
      attributes: {
        class: "tiptap-content focus:outline-none",
      },
      handleKeyDown: (_view, event) => {
        // Block Tab-driven list nesting when multi-level lists are disabled.
        if (
          !allowNestedListsRef.current &&
          event.key === "Tab" &&
          !event.shiftKey &&
          editorRef.current?.isActive("listItem")
        ) {
          event.preventDefault();
          return true;
        }
        return false;
      },
      handlePaste: (_view, event) => {
        if (!imageEnabledRef.current) return false;
        const files = getImageFilesFromDataTransfer(event.clipboardData);
        if (files.length > 0) {
          void insertImageFilesRef.current(files);
          return true;
        }
        return false;
      },
      handleDrop: (_view, event) => {
        if (!imageEnabledRef.current) return false;
        const files = getImageFilesFromDataTransfer(
          (event as DragEvent).dataTransfer
        );
        if (files.length > 0) {
          event.preventDefault();
          void insertImageFilesRef.current(files);
          return true;
        }
        return false;
      },
    },
    onCreate: ({ editor }) => {
      editorRef.current = editor;
    },
    onUpdate: ({ editor }) => {
      const html = normalizeHtml(editor.getHTML());
      lastHtmlRef.current = html;
      onChange(html);
    },
  });

  // Push external value changes (form reset, draft load) in without emitting an update.
  React.useEffect(() => {
    if (!editor) return;
    const incoming = value ?? "";
    if (incoming !== lastHtmlRef.current) {
      lastHtmlRef.current = incoming;
      editor.commands.setContent(incoming, {
        emitUpdate: false,
        contentType: "markdown",
      });
    }
  }, [value, editor]);

  const handleFileInputChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    // Copy the files before resetting the input; the reset empties the FileList.
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    await insertImageFiles(files);
  };

  return (
    <div
      className={clsx(
        "ideologi-rte w-full rounded-md border border-[#D1D5DB] bg-background",
        className
      )}
    >
      {title && (
        <h3 className="text-lg font-semibold px-4 pt-4">{title}</h3>
      )}

      {!readOnly && (
        <EditorToolbar
          editor={editor}
          isUploading={isUploading}
          onImageClick={() => fileInputRef.current?.click()}
          features={featureSet}
          headingLevels={headingLevels}
        />
      )}

      <div className="p-3">
        {editor ? (
          <EditorContent editor={editor} />
        ) : (
          <EditorSkeleton />
        )}
      </div>

      {!readOnly && (
        <CharacterCounter editor={editor} maxLength={maxLength} />
      )}

      {imageEnabled && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFileInputChange}
        />
      )}

      <style jsx global>{`
        .ideologi-rte .tiptap-content {
          min-height: 200px;
          color: #111827;
          font-size: 20px;
          line-height: 1.5;
          word-break: break-word;
          overflow-wrap: anywhere;
        }
        .ideologi-rte .tiptap-content :first-child {
          margin-top: 0;
        }
        .ideologi-rte .tiptap-content p {
          margin: 0.5em 0;
        }
        .ideologi-rte .tiptap-content h1 {
          font-size: 1.75em;
          font-weight: 700;
          margin: 0.6em 0 0.3em;
        }
        .ideologi-rte .tiptap-content h2 {
          font-size: 1.4em;
          font-weight: 700;
          margin: 0.6em 0 0.3em;
        }
        .ideologi-rte .tiptap-content h3 {
          font-size: 1.2em;
          font-weight: 600;
          margin: 0.6em 0 0.3em;
        }
        .ideologi-rte .tiptap-content ul {
          list-style: disc;
          padding-left: 1.6em;
          margin: 0.5em 0;
        }
        .ideologi-rte .tiptap-content ol {
          list-style: decimal;
          padding-left: 1.6em;
          margin: 0.5em 0;
        }
        .ideologi-rte .tiptap-content li {
          margin: 0.2em 0;
        }
        .ideologi-rte .tiptap-content blockquote {
          border-left: 3px solid #d1d5db;
          padding-left: 1em;
          color: #4b5563;
          margin: 0.6em 0;
        }
        .ideologi-rte .tiptap-content code {
          background: #f3f4f6;
          border-radius: 4px;
          padding: 0.1em 0.3em;
          font-size: 0.9em;
        }
        .ideologi-rte .tiptap-content pre {
          background: #f3f4f6;
          border-radius: 6px;
          padding: 0.8em 1em;
          overflow-x: auto;
          margin: 0.6em 0;
        }
        .ideologi-rte .tiptap-content pre code {
          background: transparent;
          padding: 0;
        }
        .ideologi-rte .tiptap-content a {
          color: #2563eb;
          text-decoration: underline;
        }
        .ideologi-rte .tiptap-content img {
          display: block;
          max-width: 100%;
          height: auto;
          margin: 1em 0;
          border-radius: 6px;
        }
        .ideologi-rte .tiptap-content img.ProseMirror-selectednode {
          outline: 3px solid #2563eb;
          outline-offset: 3px;
        }
        .ideologi-rte .tiptap-content p.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          color: #4b5563;
          float: left;
          height: 0;
          pointer-events: none;
        }
      `}</style>
    </div>
  );
}

interface EditorToolbarProps {
  editor: Editor | null;
  isUploading: boolean;
  onImageClick: () => void;
  features: Set<EditorFeature>;
  headingLevels: HeadingLevel[];
}

const HEADING_ICONS: Record<number, React.ComponentType<{ className?: string }>> = {
  1: Heading1,
  2: Heading2,
  3: Heading3,
};

function EditorToolbar({
  editor,
  isUploading,
  onImageClick,
  features,
  headingLevels,
}: EditorToolbarProps) {
  const editorState = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) {
        return {
          bold: false,
          italic: false,
          headings: {} as Record<number, boolean>,
          bulletList: false,
          orderedList: false,
          blockquote: false,
          code: false,
          link: false,
          image: false,
          imageAttrs: {},
        };
      }
      return {
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        headings: {
          1: e.isActive("heading", { level: 1 }),
          2: e.isActive("heading", { level: 2 }),
          3: e.isActive("heading", { level: 3 }),
        } as Record<number, boolean>,
        bulletList: e.isActive("bulletList"),
        orderedList: e.isActive("orderedList"),
        blockquote: e.isActive("blockquote"),
        code: e.isActive("code"),
        link: e.isActive("link"),
        image: e.isActive("image"),
        imageAttrs: e.getAttributes("image"),
      };
    },
  });

  const state = editorState ?? {
    bold: false,
    italic: false,
    headings: {} as Record<number, boolean>,
    bulletList: false,
    orderedList: false,
    blockquote: false,
    code: false,
    link: false,
    image: false,
    imageAttrs: {},
  };

  const disabled = !editor;
  const singleHeading = headingLevels.length === 1;

  return (
    <div className="flex flex-wrap items-center gap-1 border-b p-2">
      {features.has("bold") && (
        <ToolbarButton
          label="Bold"
          active={state.bold}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
      )}
      {features.has("italic") && (
        <ToolbarButton
          label="Italic"
          active={state.italic}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>
      )}

      {features.has("heading") && headingLevels.length > 0 && (
        <>
          <ToolbarDivider />
          {headingLevels.map((level) => {
            const Icon = HEADING_ICONS[level] ?? Heading1;
            return (
              <ToolbarButton
                key={level}
                label={singleHeading ? "Heading" : `Heading ${level}`}
                active={state.headings[level] ?? false}
                disabled={disabled}
                onClick={() =>
                  editor?.chain().focus().toggleHeading({ level }).run()
                }
              >
                <Icon className="h-4 w-4" />
              </ToolbarButton>
            );
          })}
        </>
      )}

      {(features.has("bulletList") ||
        features.has("orderedList") ||
        features.has("blockquote") ||
        features.has("code")) && <ToolbarDivider />}

      {features.has("bulletList") && (
        <ToolbarButton
          label="Bullet list"
          active={state.bulletList}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
      )}
      {features.has("orderedList") && (
        <ToolbarButton
          label="Numbered list"
          active={state.orderedList}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
      )}
      {features.has("blockquote") && (
        <ToolbarButton
          label="Quote"
          active={state.blockquote}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-4 w-4" />
        </ToolbarButton>
      )}
      {features.has("code") && (
        <ToolbarButton
          label="Inline code"
          active={state.code}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleCode().run()}
        >
          <Code className="h-4 w-4" />
        </ToolbarButton>
      )}

      {(features.has("link") || features.has("image")) && <ToolbarDivider />}

      {features.has("link") && (
        <LinkButton editor={editor} active={state.link} disabled={disabled} />
      )}

      {features.has("image") && (
        <ToolbarButton
          label="Insert image"
          disabled={disabled || isUploading}
          onClick={onImageClick}
        >
          {isUploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ImageIcon className="h-4 w-4" />
          )}
        </ToolbarButton>
      )}

      {features.has("image") && state.image && (
        <>
          <ToolbarDivider />
          <ImageControls editor={editor} attrs={state.imageAttrs} />
        </>
      )}
    </div>
  );
}

interface ToolbarButtonProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function ToolbarButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        "rounded-md p-2 text-gray-500 transition-colors hover:bg-gray-100",
        active && "bg-gray-200",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      {children}
    </button>
  );
}

function ToolbarDivider() {
  return <span className="mx-1 h-5 w-px bg-gray-200" aria-hidden="true" />;
}

interface CharacterCounterProps {
  editor: Editor | null;
  maxLength: number;
}

function CharacterCounter({ editor, maxLength }: CharacterCounterProps) {
  const used =
    useEditorState({
      editor,
      selector: ({ editor: e }) =>
        e?.storage.characterCount?.characters() ?? 0,
    }) ?? 0;

  const remaining = Math.max(0, maxLength - used);

  return (
    <div
      className="px-4 pb-3"
      style={{
        color: "#4B5563",
        fontSize: "14px",
        lineHeight: "21px",
        fontFamily: "Figtree",
        fontWeight: 400,
      }}
    >
      {remaining} characters left
    </div>
  );
}

interface ImageControlsProps {
  editor: Editor | null;
  attrs: Record<string, unknown>;
}

function ImageControls({ editor, attrs }: ImageControlsProps) {
  const [altText, setAltText] = React.useState("");

  React.useEffect(() => {
    setAltText(typeof attrs.alt === "string" ? attrs.alt : "");
  }, [attrs.alt]);

  const setImageWidth = (width: string) => {
    editor?.chain().focus().updateAttributes("image", { width, height: null }).run();
  };

  const applyAltText = () => {
    editor
      ?.chain()
      .focus()
      .updateAttributes("image", { alt: altText.trim() || null })
      .run();
  };

  const removeImage = () => {
    editor?.chain().focus().deleteSelection().run();
  };

  return (
    <div className="flex flex-wrap items-center gap-1">
      {IMAGE_SIZES.map((size) => (
        <button
          key={size.width}
          type="button"
          className={clsx(
            "rounded px-2 py-1 text-xs font-medium text-gray-800 transition-colors hover:bg-gray-100",
            attrs.width === size.width && "bg-gray-200"
          )}
          onClick={() => setImageWidth(size.width)}
        >
          {size.label}
        </button>
      ))}

      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="rounded px-2 py-1 text-xs font-medium text-gray-800 transition-colors hover:bg-gray-100"
          >
            Alt text
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-80 max-w-[calc(100vw-2rem)] space-y-2" align="start">
          <Input
            value={altText}
            placeholder="Describe this image"
            onChange={(event) => setAltText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyAltText();
              }
            }}
          />
          <div className="flex justify-end">
            <Button type="button" size="sm" onClick={applyAltText}>
              Apply
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <button
        type="button"
        aria-label="Remove image"
        title="Remove image"
        className="rounded p-1.5 text-gray-800 transition-colors hover:bg-red-50 hover:text-red-600"
        onClick={removeImage}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

interface LinkButtonProps {
  editor: Editor | null;
  active: boolean;
  disabled: boolean;
}

function LinkButton({ editor, active, disabled }: LinkButtonProps) {
  const [open, setOpen] = React.useState(false);
  const [url, setUrl] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const handleOpenChange = (next: boolean) => {
    if (next && editor) {
      setUrl(editor.getAttributes("link").href ?? "");
      setError(null);
    }
    setOpen(next);
  };

  const applyLink = () => {
    if (!editor) return;
    const trimmed = url.trim();

    if (trimmed === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setOpen(false);
      return;
    }

    if (!isAllowedLinkUrl(trimmed)) {
      setError("Enter a valid http(s) or mailto link.");
      return;
    }

    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: trimmed })
      .run();
    setOpen(false);
  };

  const removeLink = () => {
    if (!editor) return;
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Add link"
          aria-pressed={active}
          title="Add link"
          disabled={disabled}
          className={clsx(
            "rounded p-2 text-gray-800 transition-colors hover:bg-gray-100",
            active && "bg-gray-200",
            disabled && "cursor-not-allowed opacity-50"
          )}
        >
          <LinkIcon className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)] space-y-2" align="start">
        <Input
          type="url"
          placeholder="https://example.com"
          value={url}
          autoFocus
          onChange={(e) => {
            setUrl(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              applyLink();
            }
          }}
        />
        {error && <p className="text-xs text-red-500">{error}</p>}
        <div className="flex justify-between gap-2">
          {active ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={removeLink}
            >
              Remove
            </Button>
          ) : (
            <span />
          )}
          <Button type="button" size="sm" onClick={applyLink}>
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function EditorSkeleton() {
  return (
    <div className="min-h-[200px] animate-pulse space-y-2 py-1">
      <div className="h-4 w-3/4 rounded bg-gray-200" />
      <div className="h-4 w-1/2 rounded bg-gray-200" />
      <div className="h-4 w-5/6 rounded bg-gray-200" />
    </div>
  );
}

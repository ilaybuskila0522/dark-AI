import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, Download, Play, X } from "lucide-react";

interface CodeBlockProps {
  language: string;
  code: string;
}

export function CodeBlock({ language, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const normalizedLang = (language || "").toLowerCase();
  const canPreview =
    (normalizedLang === "html" || normalizedLang === "htm") &&
    (code.includes("<html") || code.includes("<body") || code.includes("<canvas") || code.includes("<script") || code.includes("<div"));

  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewOpen]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in some contexts
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "drak-creation.html";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div
        dir="ltr"
        className="animate-pop my-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-neutral-100 overflow-hidden text-left shadow-[0_12px_30px_-18px_rgba(0,0,0,0.45)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-neutral-800 text-xs text-neutral-400">
          <span className="font-mono lowercase">{language || "code"}</span>
          <div className="flex items-center gap-2">
            {canPreview && (
              <>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="btn-shine inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white text-black text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>הרץ חי</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
                  aria-label="הורד קובץ HTML"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">הורד</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label="העתק קוד"
            >
              {copied ? <Check className="w-3.5 h-3.5 animate-pop" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "הועתק" : "העתק"}</span>
            </button>
          </div>
        </div>
        <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed font-mono max-h-[380px]">
          <code>{code}</code>
        </pre>
      </div>

      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="תצוגה חיה"
        >
          <div
            className="animate-fade-in absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setPreviewOpen(false)}
          />
          <div className="animate-zoom-modal relative w-full max-w-5xl h-[86dvh] rounded-3xl border border-neutral-800 bg-black overflow-hidden flex flex-col shadow-2xl">
            <div className="px-4 py-3 border-b border-neutral-800 bg-neutral-950 text-white flex items-center justify-between gap-3 shrink-0">
              <span className="font-display text-sm font-semibold">תצוגה חיה · DRAK</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-neutral-700 text-xs font-medium text-neutral-200 hover:border-white hover:text-white transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>הורד HTML</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  aria-label="סגור תצוגה חיה"
                  className="h-9 w-9 rounded-xl bg-white text-black inline-flex items-center justify-center hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <iframe
              title="תצוגה חיה"
              sandbox="allow-scripts allow-downloads"
              srcDoc={code}
              className="flex-1 w-full bg-white border-0"
            />
          </div>
        </div>
      )}
    </>
  );
}

function renderInline(text: string): ReactNode[] {
  // Split inline code first so markdown inside backticks stays literal
  const segments = text.split(/(`[^`]+`)/g);
  return segments.map((seg, i) => {
    if (seg.startsWith("`") && seg.endsWith("`") && seg.length > 2) {
      return (
        <code
          key={i}
          dir="ltr"
          className="inline-block px-1.5 py-0.5 mx-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-mono text-[0.86em]"
        >
          {seg.slice(1, -1)}
        </code>
      );
    }

    // Handle **bold** segments
    const boldParts = seg.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={i}>
        {boldParts.map((part, j) => {
          if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
            return (
              <strong key={j} className="font-semibold text-neutral-950 dark:text-white">
                {part.slice(2, -2)}
              </strong>
            );
          }
          // Handle *italic* safely
          const italicParts = part.split(/(\*[^*\n]+\*)/g);
          return (
            <span key={j}>
              {italicParts.map((sub, k) => {
                if (sub.startsWith("*") && sub.endsWith("*") && sub.length > 2) {
                  return <em key={k}>{sub.slice(1, -1)}</em>;
                }
                return sub;
              })}
            </span>
          );
        })}
      </span>
    );
  });
}

interface MarkdownTextProps {
  content: string;
  streaming?: boolean;
}

export function MarkdownText({ content, streaming }: MarkdownTextProps) {
  if (!content && streaming) {
    return (
      <div className="inline-flex items-center gap-3 py-1.5 text-sm text-neutral-500 dark:text-neutral-400">
        <span className="inline-flex items-center gap-1 h-4" aria-hidden="true">
          <span className="wave-bar" style={{ animationDelay: "0ms" }} />
          <span className="wave-bar" style={{ animationDelay: "140ms" }} />
          <span className="wave-bar" style={{ animationDelay: "280ms" }} />
          <span className="wave-bar" style={{ animationDelay: "420ms" }} />
        </span>
        <span>מכין תשובה...</span>
      </div>
    );
  }

  const parts = content.split(/(```[\s\S]*?```)/g);
  const nodes: ReactNode[] = [];

  parts.forEach((part, idx) => {
    if (part.startsWith("```") && part.endsWith("```")) {
      const inner = part.slice(3, -3);
      const newlineIdx = inner.indexOf("\n");
      const language = newlineIdx === -1 ? "" : inner.slice(0, newlineIdx).trim();
      const code = newlineIdx === -1 ? inner.trim() : inner.slice(newlineIdx + 1).replace(/\n$/, "");
      nodes.push(<CodeBlock key={`code-${idx}`} language={language} code={code} />);
      return;
    }

    // Handle trailing unclosed code block during live streaming
    if (part.startsWith("```") && streaming) {
      const inner = part.slice(3);
      const newlineIdx = inner.indexOf("\n");
      const language = newlineIdx === -1 ? "" : inner.slice(0, newlineIdx).trim();
      const code = newlineIdx === -1 ? "" : inner.slice(newlineIdx + 1);
      nodes.push(<CodeBlock key={`code-stream-${idx}`} language={language} code={code} />);
      return;
    }

    const lines = part.split("\n");
    let listItems: { ordered: boolean; text: string }[] = [];

    const flushList = (keySuffix: string) => {
      if (listItems.length === 0) return;
      const ordered = listItems[0].ordered;
      const ListTag = ordered ? "ol" : "ul";
      nodes.push(
        <ListTag
          key={`list-${idx}-${keySuffix}`}
          className={`my-3 space-y-1.5 ps-5 ${
            ordered ? "list-decimal" : "list-disc"
          } marker:text-neutral-400 dark:marker:text-neutral-500`}
        >
          {listItems.map((item, li) => (
            <li key={li} className="leading-[1.7] text-[15.5px]">
              {renderInline(item.text)}
            </li>
          ))}
        </ListTag>,
      );
      listItems = [];
    };

    lines.forEach((rawLine, lineIdx) => {
      const line = rawLine.trim();
      if (!line) {
        flushList(`empty-${lineIdx}`);
        return;
      }

      const h3Match = line.match(/^###\s+(.*)$/);
      if (h3Match) {
        flushList(`h3-${lineIdx}`);
        nodes.push(
          <h4
            key={`h3-${idx}-${lineIdx}`}
            className="mt-5 mb-2 text-[15.5px] font-semibold text-neutral-950 dark:text-white"
          >
            {renderInline(h3Match[1])}
          </h4>,
        );
        return;
      }

      const h2Match = line.match(/^##\s+(.*)$/);
      if (h2Match) {
        flushList(`h2-${lineIdx}`);
        nodes.push(
          <h3
            key={`h2-${idx}-${lineIdx}`}
            className="mt-6 mb-2 text-lg font-semibold text-neutral-950 dark:text-white"
          >
            {renderInline(h2Match[1])}
          </h3>,
        );
        return;
      }

      const h1Match = line.match(/^#\s+(.*)$/);
      if (h1Match) {
        flushList(`h1-${lineIdx}`);
        nodes.push(
          <h2
            key={`h1-${idx}-${lineIdx}`}
            className="mt-6 mb-2.5 text-xl font-semibold text-neutral-950 dark:text-white"
          >
            {renderInline(h1Match[1])}
          </h2>,
        );
        return;
      }

      const ulMatch = line.match(/^[-*•]\s+(.*)$/);
      if (ulMatch) {
        if (listItems.length > 0 && listItems[0].ordered) flushList(`ul-switch-${lineIdx}`);
        listItems.push({ ordered: false, text: ulMatch[1] });
        return;
      }

      const olMatch = line.match(/^\d+[.)]\s+(.*)$/);
      if (olMatch) {
        if (listItems.length > 0 && !listItems[0].ordered) flushList(`ol-switch-${lineIdx}`);
        listItems.push({ ordered: true, text: olMatch[1] });
        return;
      }

      if (/^---+$/.test(line)) {
        flushList(`hr-${lineIdx}`);
        nodes.push(
          <hr
            key={`hr-${idx}-${lineIdx}`}
            className="my-5 border-neutral-200 dark:border-neutral-800"
          />,
        );
        return;
      }

      flushList(`p-${lineIdx}`);
      nodes.push(
        <p key={`p-${idx}-${lineIdx}`} className="my-2.5 leading-[1.72] text-[15.5px]">
          {renderInline(line)}
        </p>,
      );
    });

    flushList("end");
  });

  return (
    <div className="text-neutral-800 dark:text-neutral-200 break-words">
      {nodes}
      {streaming && content && <span className="stream-cursor" aria-hidden="true" />}
    </div>
  );
}

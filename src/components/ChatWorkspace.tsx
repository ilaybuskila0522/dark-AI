import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import {
  ArrowUp,
  Check,
  Copy,
  ImagePlus,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import type { ChatMessage, ImageAttachmentData } from "../types.ts";
import { MarkdownText } from "./MarkdownText.tsx";

import { DAILY_REQUEST_LIMIT, RATE_LIMIT_MESSAGE } from "../lib/usage.ts";

interface ChatWorkspaceProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  deepThinking: boolean;
  remainingRequests: number;
  onToggleDeepThinking: () => void;
  onSend: (text: string, attachment?: ImageAttachmentData | null) => void;
  onStop: () => void;
  onRegenerate: (assistantMessageId: string) => void;
}

function readFileAsAttachment(file: File): Promise<ImageAttachmentData> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("ניתן לצרף קבצי תמונה בלבד."));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error("גודל התמונה מוגבל ל-8MB."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const commaIdx = dataUrl.indexOf(",");
      if (commaIdx === -1) {
        reject(new Error("לא ניתן לקרוא את קובץ התמונה."));
        return;
      }
      resolve({
        mimeType: file.type,
        data: dataUrl.slice(commaIdx + 1),
        previewUrl: dataUrl,
        fileName: file.name || "image",
      });
    };
    reader.onerror = () => reject(new Error("אירעה שגיאה בטעינת התמונה."));
    reader.readAsDataURL(file);
  });
}

export function ChatWorkspace({
  messages,
  isStreaming,
  deepThinking,
  remainingRequests,
  onToggleDeepThinking,
  onSend,
  onStop,
  onRegenerate,
}: ChatWorkspaceProps) {
  const requestsExhausted = remainingRequests <= 0;
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<ImageAttachmentData | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: isStreaming ? "auto" : "smooth" });
    }
  }, [messages, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const handleSubmit = () => {
    const trimmed = input.trim();
    if ((!trimmed && !attachment) || isStreaming || requestsExhausted) return;
    setUploadError(null);
    onSend(trimmed, attachment);
    setInput("");
    setAttachment(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setUploadError(null);
      const loaded = await readFileAsAttachment(file);
      setAttachment(loaded);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "שגיאה בצירוף התמונה.");
    }
  };

  const handlePaste = async (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items);
    const imageItem = items.find((item) => item.type.startsWith("image/"));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    try {
      setUploadError(null);
      const loaded = await readFileAsAttachment(file);
      setAttachment(loaded);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "שגיאה בהדבקת התמונה.");
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    try {
      setUploadError(null);
      const loaded = await readFileAsAttachment(file);
      setAttachment(loaded);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "שגיאה בגרירת התמונה.");
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const isEmpty = messages.length === 0;

  const composerNode = (
    <div className="w-full max-w-2xl mx-auto space-y-2.5">
      {requestsExhausted && (
        <div
          role="status"
          className="animate-pop rounded-2xl border border-black dark:border-white bg-neutral-50 dark:bg-neutral-950 px-4 py-3 text-center text-sm text-black dark:text-white leading-relaxed"
        >
          {RATE_LIMIT_MESSAGE}
        </div>
      )}

      <div
        className={`composer-shell w-full rounded-2xl border bg-white dark:bg-[#0A0A0A] ${
          isDragging
            ? "border-black dark:border-white scale-[1.01]"
            : "border-neutral-200 dark:border-neutral-800 focus-within:border-black dark:focus-within:border-white"
        }`}
      >
      {attachment && (
        <div className="px-4 pt-3 flex items-center gap-3 animate-pop">
          <div className="relative inline-block">
            <img
              src={attachment.previewUrl}
              alt={attachment.fileName}
              className="h-14 w-14 rounded-lg object-cover border border-neutral-200 dark:border-neutral-800 grayscale"
            />
            <button
              type="button"
              onClick={() => setAttachment(null)}
              className="absolute -top-1.5 -start-1.5 h-5 w-5 rounded-full bg-black dark:bg-white text-white dark:text-black flex items-center justify-center cursor-pointer"
              aria-label="הסר תמונה"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <span className="text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-[220px]">
            {attachment.fileName}
          </span>
        </div>
      )}

      {uploadError && (
        <div className="px-4 pt-2.5 text-xs text-black dark:text-white underline animate-pop">
          {uploadError}
        </div>
      )}

      <div className="px-4 pt-3.5 pb-2">
        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          disabled={requestsExhausted}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={requestsExhausted ? "המכסה היומית הסתיימה — חזור מחר..." : "שאל את DRAK כל דבר..."}
          aria-label="הודעה לבינה מלאכותית"
          className="w-full resize-none bg-transparent text-[16px] sm:text-[15.5px] leading-relaxed text-black dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none max-h-[180px] disabled:opacity-50"
        />
      </div>

      <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={requestsExhausted}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center h-10 w-10 rounded-xl text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-all active:scale-95 cursor-pointer disabled:opacity-40"
            aria-label="צרף תמונה"
            title="צרף תמונה"
          >
            <ImagePlus className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={onToggleDeepThinking}
            className={`h-9 px-3 rounded-xl text-xs font-medium transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
              deepThinking
                ? "bg-black text-white dark:bg-white dark:text-black"
                : "text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900"
            }`}
            aria-pressed={deepThinking}
          >
            {deepThinking ? "חשיבה מעמיקה" : "מהיר"}
          </button>

          <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500 ps-1 whitespace-nowrap">
            {remainingRequests}/{DAILY_REQUEST_LIMIT} היום
          </span>
        </div>

        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            className="btn-shine inline-flex items-center justify-center h-10 w-10 rounded-xl bg-black text-white dark:bg-white dark:text-black cursor-pointer shrink-0"
            aria-label="עצור תשובה"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={(!input.trim() && !attachment) || requestsExhausted}
            className="btn-shine inline-flex items-center justify-center h-10 w-10 rounded-xl bg-black text-white dark:bg-white dark:text-black disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer shrink-0"
            aria-label="שלח הודעה"
          >
            <ArrowUp className="w-[18px] h-[18px]" />
          </button>
        )}
      </div>
      </div>
    </div>
  );

  return (
    <div
      className="flex flex-col flex-1 min-h-0"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      {isEmpty ? (
        /* Ultra-clean monochrome centered AI panel ONLY with cool orbital motion */
        <div className="relative flex-1 flex flex-col items-center justify-center px-4 sm:px-6 md:px-10 py-6 sm:py-10 overflow-hidden overflow-y-auto">
          {/* Subtle rotating monochrome orbital rings */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <div className="hero-ring-outer absolute w-[320px] h-[320px] sm:w-[460px] sm:h-[460px] rounded-full border border-black/[0.06] dark:border-white/[0.08]" />
            <div className="hero-ring-mid absolute w-[220px] h-[220px] sm:w-[320px] sm:h-[320px] rounded-full border border-dashed border-black/[0.08] dark:border-white/[0.1]" />
            <div className="hero-ring-inner absolute w-[140px] h-[140px] sm:w-[200px] sm:h-[200px] rounded-full border border-black/[0.05] dark:border-white/[0.06]" />
            <div className="hero-pulse-halo absolute w-[200px] h-[200px] sm:w-[280px] sm:h-[280px] rounded-full bg-black/[0.03] dark:bg-white/[0.04] blur-3xl" />
          </div>

          <div className="relative z-10 w-full max-w-2xl flex flex-col items-center text-center gap-5 sm:gap-6">
            <h1 className="animate-wordmark font-display text-[clamp(2.4rem,9vw,3.9rem)] font-bold tracking-[0.12em] brand-gradient leading-none">
              DRAK
            </h1>
            <p
              style={{ animationDelay: "110ms" }}
              className="animate-rise text-[15px] text-neutral-500 dark:text-neutral-400"
            >
              AI אחד שעושה הכול. במה אוכל לעזור?
            </p>
            <div style={{ animationDelay: "200ms, 720ms" }} className="animate-rise-float w-full">
              {composerNode}
            </div>
            <p className="sm:hidden text-[11px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500 animate-rise" style={{ animationDelay: "260ms" }}>
              נותרו {remainingRequests} מתוך {DAILY_REQUEST_LIMIT} בקשות להיום
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-2xl mx-auto px-5 md:px-8 py-8 md:py-10 space-y-7">
              {messages.map((msg, idx) => {
                const isUser = msg.role === "user";
                const isLast = idx === messages.length - 1;
                const showStreamingCursor = !isUser && isLast && isStreaming;

                if (isUser) {
                  return (
                    <div key={msg.id} className="msg-enter flex flex-col items-start">
                      <div className="max-w-[88%] rounded-2xl bg-neutral-100 dark:bg-neutral-900 px-5 py-3 text-[15.5px] leading-[1.68] text-black dark:text-white whitespace-pre-wrap break-words">
                        {msg.attachmentPreview?.previewUrl && (
                          <img
                            src={msg.attachmentPreview.previewUrl}
                            alt={msg.attachmentPreview.fileName || "תמונה מצורפת"}
                            referrerPolicy="no-referrer"
                            className="mb-3 max-h-60 w-auto rounded-lg object-contain border border-neutral-200 dark:border-neutral-800"
                          />
                        )}
                        {msg.attachmentPreview && !msg.attachmentPreview.previewUrl && (
                          <div className="mb-2 text-xs text-neutral-500">
                            קובץ מצורף: {msg.attachmentPreview.fileName}
                          </div>
                        )}
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className="msg-enter pb-6 border-b border-neutral-200/80 dark:border-neutral-800/80 last:border-b-0"
                  >
                    <div className="mb-2 text-xs font-semibold tracking-wider text-neutral-500 dark:text-neutral-400">
                      DRAK
                    </div>

                    {msg.error ? (
                      <div className="space-y-3">
                        <p className="text-[14.5px] text-black dark:text-white underline leading-relaxed">
                          {msg.error}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRegenerate(msg.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>נסה שוב</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <MarkdownText content={msg.content} streaming={showStreamingCursor} />

                        {!showStreamingCursor && msg.content && (
                          <div className="mt-4 flex items-center gap-4 text-xs text-neutral-500 dark:text-neutral-400">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.content)}
                              className="inline-flex items-center gap-1.5 hover:text-black dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {copiedId === msg.id ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedId === msg.id ? "הועתק" : "העתקה"}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onRegenerate(msg.id)}
                              disabled={isStreaming}
                              className="inline-flex items-center gap-1.5 hover:text-black dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>יצירה מחדש</span>
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
          </div>

          <div className="px-3 sm:px-5 md:px-8 pt-2 pb-3 sm:pb-4 bg-transparent">{composerNode}</div>
        </>
      )}
    </div>
  );
}

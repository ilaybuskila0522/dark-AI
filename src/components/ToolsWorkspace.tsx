import { useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import type {
  CodeTask,
  CodeToolResult,
  RewriteResult,
  RewriteTone,
  SummarizeResult,
} from "../types.ts";
import { runCodeTool, runRewriteTool, runSummarizeTool } from "../lib/api.ts";
import { CodeBlock } from "./MarkdownText.tsx";

interface ToolsWorkspaceProps {
  mode: "write" | "analyze" | "code";
}

const TONE_OPTIONS: Array<{ id: RewriteTone; label: string }> = [
  { id: "formal", label: "רשמי ומקצועי" },
  { id: "casual", label: "קליל וטבעי" },
  { id: "concise", label: "תמציתי וקצר" },
  { id: "persuasive", label: "בהיר ומשכנע" },
];

const CODE_TASKS: Array<{ id: CodeTask; label: string }> = [
  { id: "review", label: "סקירת קוד" },
  { id: "explain", label: "הסבר" },
  { id: "refactor", label: "ניקוי ושיפור" },
];

const MODE_COPY = {
  write: {
    title: "כתיבה ועריכה",
    subtitle: "הדבק טיוטה, בחר את הסגנון הרצוי וקבל ניסוח חד וטבעי בעברית.",
    placeholder: "הדבק כאן מייל, פסקה, הודעה או טיוטה שברצונך לשפר...",
    actionLabel: "שכתב טקסט",
  },
  analyze: {
    title: "סיכום וניתוח",
    subtitle: "הפוך טקסטים ארוכים, מאמרים או פרוטוקולים לתמצית בהירה עם צעדים הבאים.",
    placeholder: "הדבק כאן את הטקסט, המאמר או סיכום הפגישה...",
    actionLabel: "סכם ונתח",
  },
  code: {
    title: "עזרה בקוד",
    subtitle: "קבל סקירה מדויקת, הסבר ברור או גרסה נקייה ומשופרת לקטע קוד.",
    placeholder: "Paste your code snippet here...",
    actionLabel: "נתח קוד",
  },
};

export function ToolsWorkspace({ mode }: ToolsWorkspaceProps) {
  const [inputText, setInputText] = useState("");
  const [tone, setTone] = useState<RewriteTone>("formal");
  const [codeTask, setCodeTask] = useState<CodeTask>("review");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [rewriteRes, setRewriteRes] = useState<RewriteResult | null>(null);
  const [summaryRes, setSummaryRes] = useState<SummarizeResult | null>(null);
  const [codeRes, setCodeRes] = useState<CodeToolResult | null>(null);

  const copy = MODE_COPY[mode];

  const handleRun = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    setCopied(false);

    try {
      if (mode === "write") {
        const res = await runRewriteTool(trimmed, tone);
        setRewriteRes(res);
      } else if (mode === "analyze") {
        const res = await runSummarizeTool(trimmed);
        setSummaryRes(res);
      } else {
        const res = await runCodeTool(trimmed, codeTask);
        setCodeRes(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "אירעה שגיאה בעת העיבוד.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const currentResult =
    mode === "write" ? rewriteRes : mode === "analyze" ? summaryRes : codeRes;

  return (
    <div className="flex-1 overflow-y-auto">
      <div key={mode} className="animate-view max-w-5xl mx-auto px-6 md:px-10 py-8 md:py-12">
        <div className="mb-8">
          <h1 className="text-[clamp(1.75rem,3vw,2.4rem)] font-semibold tracking-[-0.02em] text-[#111111] dark:text-[#F4F4F5]">
            {copy.title}
          </h1>
          <p className="mt-2 text-[15.5px] text-neutral-600 dark:text-neutral-400 max-w-2xl">
            {copy.subtitle}
          </p>
        </div>

        {/* Interactive segmented control row */}
        {mode === "write" && (
          <div className="mb-6 inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900">
            {TONE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTone(opt.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tone === opt.id
                    ? "bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-sm"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {mode === "code" && (
          <div className="mb-6 inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900">
            {CODE_TASKS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCodeTask(opt.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  codeTask === opt.id
                    ? "bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-sm"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Input side */}
          <div className="flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-5">
            <div className="flex items-center justify-between mb-3">
              <label
                htmlFor={`tool-input-${mode}`}
                className="text-xs font-medium text-neutral-500 dark:text-neutral-400"
              >
                {mode === "code" ? "קוד מקור" : "טקסט מקור"}
              </label>
              <span className="text-xs font-mono tabular-nums text-neutral-400 dark:text-neutral-500">
                {inputText.length} תווים
              </span>
            </div>

            <textarea
              id={`tool-input-${mode}`}
              dir={mode === "code" ? "ltr" : "rtl"}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={copy.placeholder}
              className={`flex-1 min-h-[260px] w-full resize-none bg-transparent leading-relaxed text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none ${
                mode === "code" ? "font-mono text-[13.5px] text-left" : "text-[15.5px]"
              }`}
            />

            <div className="mt-4 pt-4 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setInputText("");
                  setError(null);
                  if (mode === "write") setRewriteRes(null);
                  if (mode === "analyze") setSummaryRes(null);
                  if (mode === "code") setCodeRes(null);
                }}
                disabled={!inputText && !currentResult}
                className="px-3 py-2 text-xs font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors disabled:opacity-30 cursor-pointer whitespace-nowrap"
              >
                ניקוי
              </button>

              <button
                type="button"
                onClick={handleRun}
                disabled={!inputText.trim() || loading}
                className="btn-shine inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-black dark:bg-white text-white dark:text-black text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{loading ? "מעבד..." : copy.actionLabel}</span>
              </button>
            </div>
          </div>

          {/* Output side */}
          <div className="flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#111113] p-5 min-h-[340px]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                תוצאה
              </span>
              {mode === "write" && rewriteRes?.result && (
                <button
                  type="button"
                  onClick={() => handleCopyText(rewriteRes.result)}
                  className="inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "הועתק" : "העתקה"}</span>
                </button>
              )}
              {mode === "analyze" && summaryRes && (
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      [
                        summaryRes.headline,
                        summaryRes.summary,
                        ...summaryRes.keyPoints.map((p) => `- ${p}`),
                        ...(summaryRes.actionItems.length
                          ? ["צעדים הבאים:", ...summaryRes.actionItems.map((a) => `- ${a}`)]
                          : []),
                      ].join("\n\n"),
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "הועתק" : "העתקה"}</span>
                </button>
              )}
            </div>

            {error && (
              <div className="my-auto text-sm font-medium text-neutral-950 dark:text-white border border-neutral-900 dark:border-neutral-200 rounded-xl px-4 py-3 leading-relaxed">
                {error}
              </div>
            )}

            {!error && loading && (
              <div className="space-y-3 py-4">
                <div className="shimmer-box h-4 w-3/4 rounded bg-neutral-200 dark:bg-neutral-800" />
                <div className="shimmer-box h-4 w-full rounded bg-neutral-200 dark:bg-neutral-800" />
                <div className="shimmer-box h-4 w-5/6 rounded bg-neutral-200 dark:bg-neutral-800" />
                <div className="shimmer-box h-4 w-2/3 rounded bg-neutral-200 dark:bg-neutral-800" />
              </div>
            )}

            {!error && !loading && !currentResult && (
              <div className="my-auto text-center px-6">
                <p className="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  התוצאה המעובדת תופיע כאן מיד לאחר הלחיצה על «{copy.actionLabel}».
                </p>
              </div>
            )}

            {!error && !loading && mode === "write" && rewriteRes && (
              <div className="flex flex-col gap-5 msg-enter">
                <p className="text-[15.5px] leading-[1.75] text-neutral-950 dark:text-neutral-100 whitespace-pre-wrap">
                  {rewriteRes.result}
                </p>
                {rewriteRes.notes.length > 0 && (
                  <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
                    <h3 className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
                      מה השתפר
                    </h3>
                    <ul className="space-y-1.5 text-[13.5px] text-neutral-600 dark:text-neutral-400 list-disc ps-5">
                      {rewriteRes.notes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {!error && !loading && mode === "analyze" && summaryRes && (
              <div className="flex flex-col gap-5 msg-enter">
                <div>
                  <h3 className="text-lg font-semibold text-neutral-950 dark:text-white leading-snug">
                    {summaryRes.headline}
                  </h3>
                  <p className="mt-2 text-[15px] leading-[1.72] text-neutral-700 dark:text-neutral-300">
                    {summaryRes.summary}
                  </p>
                </div>

                {summaryRes.keyPoints.length > 0 && (
                  <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
                    <h4 className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2.5">
                      נקודות מרכזיות
                    </h4>
                    <ul className="space-y-2 text-[14.5px] text-neutral-800 dark:text-neutral-200 list-disc ps-5">
                      {summaryRes.keyPoints.map((pt, i) => (
                        <li key={i} className="leading-relaxed">
                          {pt}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {summaryRes.actionItems.length > 0 && (
                  <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
                    <h4 className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2.5">
                      צעדים הבאים
                    </h4>
                    <ol className="space-y-2 text-[14.5px] text-neutral-800 dark:text-neutral-200 list-decimal ps-5">
                      {summaryRes.actionItems.map((item, i) => (
                        <li key={i} className="leading-relaxed">
                          {item}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            )}

            {!error && !loading && mode === "code" && codeRes && (
              <div className="flex flex-col gap-4 msg-enter">
                <p className="text-[15px] leading-[1.7] text-neutral-800 dark:text-neutral-200">
                  {codeRes.summary}
                </p>

                {codeRes.improvedCode && (
                  <CodeBlock language={codeRes.language} code={codeRes.improvedCode} />
                )}

                {codeRes.notes.length > 0 && (
                  <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800">
                    <h4 className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
                      הערות ודגשים
                    </h4>
                    <ul className="space-y-1.5 text-[13.5px] text-neutral-600 dark:text-neutral-400 list-disc ps-5">
                      {codeRes.notes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

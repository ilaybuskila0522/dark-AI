import { useEffect, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { CreationKind, SavedCreation } from "../types.ts";
import { generateInteractiveCreation } from "../lib/api.ts";
import { loadCreations, saveCreations } from "../lib/storage.ts";

interface CreationStudioProps {
  mode: "games" | "studio";
}

const GAME_STARTERS = [
  {
    title: "סנייק זוהר",
    prompt: "משחק סנייק מודרני ומהנה עם צבעים יפים, ניקוד, שיא אישי, וכפתורי חצים גם על המסך למובייל",
  },
  {
    title: "זיכרון חיות חמוד",
    prompt: "משחק זיכרון עם אימוג׳י של חיות חמודות, אנימציית היפוך קלפים, ספירת מהלכים והודעת ניצחון שמחה",
  },
  {
    title: "תפיסת כוכבים",
    prompt: "משחק שבו מזיזים סל כדי לתפוס כוכבים נופלים ולהתחמק ממטאורים, עם 3 חיים וניקוד שעולה מהר",
  },
  {
    title: "איקס עיגול חכם",
    prompt: "משחק איקס עיגול מעוצב נגד המחשב או שני שחקנים עם אנימציה מגניבה בקו הניצחון",
  },
];

const STUDIO_KINDS: Array<{ id: CreationKind; label: string }> = [
  { id: "website", label: "אתר / דף נחיתה" },
  { id: "quiz", label: "חידון טריוויה" },
  { id: "flashcards", label: "כרטיסיות לימוד" },
  { id: "tool", label: "כלי / מחשבון" },
  { id: "other", label: "חופשי לגמרי" },
];

const STUDIO_STARTERS: Array<{ title: string; kind: CreationKind; prompt: string }> = [
  {
    title: "חידון חלל וגלקסיות",
    kind: "quiz",
    prompt: "חידון טריוויה כיפי בן 6 שאלות על מערכת השמש והחלל עם הסבר קצר אחרי כל תשובה",
  },
  {
    title: "כרטיסיות באנגלית",
    kind: "flashcards",
    prompt: "8 כרטיסיות לימוד אינטראקטיביות למילים שימושיות באנגלית עם תרגום והיפוך תלת-ממדי",
  },
  {
    title: "טיימר פומודורו יפה",
    kind: "tool",
    prompt: "טיימר ריכוז פומודורו (25/5 דקות) עם עיגול התקדמות מונפש, התחלה, השהייה ואיפוס",
  },
  {
    title: "אתר לפיצרייה שכונתית",
    kind: "website",
    prompt: "דף נחיתה נקי ומזמין לפיצרייה איטלקית חמה עם תפריט אינטראקטיבי והוספה לעגלה",
  },
];

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function CreationStudio({ mode }: CreationStudioProps) {
  const isGames = mode === "games";
  const [kind, setKind] = useState<CreationKind>(isGames ? "game" : "website");
  const [prompt, setPrompt] = useState("");
  const [tweakText, setTweakText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allCreations, setAllCreations] = useState<SavedCreation[]>(() => loadCreations());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    setKind(isGames ? "game" : "website");
    setError(null);
    setShowCode(false);
    setFullscreen(false);
  }, [isGames]);

  useEffect(() => {
    saveCreations(allCreations);
  }, [allCreations]);

  const filteredList = allCreations.filter((c) =>
    isGames ? c.kind === "game" : c.kind !== "game",
  );
  const activeCreation =
    filteredList.find((c) => c.id === activeId) || filteredList[0] || null;

  const handleCreate = async (overridePrompt?: string, overrideKind?: CreationKind) => {
    const finalPrompt = (overridePrompt ?? prompt).trim();
    const finalKind = overrideKind ?? (isGames ? "game" : kind);
    if (!finalPrompt || loading) return;

    setLoading(true);
    setError(null);
    setShowCode(false);

    try {
      const res = await generateInteractiveCreation({
        prompt: finalPrompt,
        kind: finalKind,
      });
      const created: SavedCreation = {
        id: makeId(),
        kind: finalKind,
        title: res.title,
        description: res.description,
        prompt: finalPrompt,
        html: res.html,
        createdAt: Date.now(),
      };
      setAllCreations((prev) => [created, ...prev]);
      setActiveId(created.id);
      setIframeKey((k) => k + 1);
      if (!overridePrompt) setPrompt("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "משהו השתבש בדרך. נסה שוב!");
    } finally {
      setLoading(false);
    }
  };

  const handleTweak = async () => {
    const text = tweakText.trim();
    if (!text || !activeCreation || loading) return;

    setLoading(true);
    setError(null);
    try {
      const res = await generateInteractiveCreation({
        prompt: activeCreation.prompt,
        kind: activeCreation.kind,
        previousHtml: activeCreation.html,
        tweak: text,
      });
      setAllCreations((prev) =>
        prev.map((c) =>
          c.id === activeCreation.id
            ? {
                ...c,
                title: res.title || c.title,
                description: res.description || c.description,
                html: res.html,
                createdAt: Date.now(),
              }
            : c,
        ),
      );
      setTweakText("");
      setIframeKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "לא הצלחנו לשדרג כרגע. נסה שוב!");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!activeCreation) return;
    const blob = new Blob([activeCreation.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeCreation.title.replace(/[^\u0590-\u05FFa-zA-Z0-9_-]+/g, "_") || "drak-creation"}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyCode = async () => {
    if (!activeCreation) return;
    try {
      await navigator.clipboard.writeText(activeCreation.html);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDelete = (id: string) => {
    setAllCreations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) setActiveId(null);
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div key={mode} className="animate-view max-w-6xl mx-auto px-5 md:px-10 py-7 md:py-10 space-y-6">
        {/* Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-[clamp(1.8rem,3.2vw,2.6rem)] font-semibold tracking-[-0.025em] text-[#111111] dark:text-white">
              {isGames ? "יוצר המשחקים של DRAK" : "אתרים, חידונים וכלים"}
            </h1>
            <p className="mt-2 text-[15px] text-neutral-600 dark:text-neutral-400 max-w-2xl">
              {isGames
                ? "תאר לי איזה משחק בא לך לשחק, ותוך רגע נבנה לך אותו חי, צבעוני ומוכן למשחק!"
                : "בנה אתרים, חידוני טריוויה, כרטיסיות לימוד, מחשבונים או כל רעיון מגניב שעולה לך בראש."}
            </p>
          </div>
        </div>

        {/* Creator input card */}
        <div className="composer-shell rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#141416]/95 backdrop-blur-md p-4 md:p-5 space-y-4">
          {!isGames && (
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900">
              {STUDIO_KINDS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setKind(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    kind === opt.id
                      ? "bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-sm"
                      : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleCreate();
                }
              }}
              placeholder={
                isGames
                  ? "למשל: משחק חללית שיורה במטאורים עם ניקוד ושלבים..."
                  : "למשל: חידון כדורגל מגניב, אתר לקונדיטוריה, מחשבון טיפים..."
              }
              className="flex-1 h-12 px-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-black dark:focus:border-white transition-colors"
            />
            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={!prompt.trim() || loading}
              className="btn-shine h-12 px-6 rounded-xl bg-black text-white dark:bg-white dark:text-black text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)] dark:shadow-[0_10px_24px_-10px_rgba(255,255,255,0.2)]"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? "בונה לך..." : isGames ? "בנה משחק!" : "צור עכשיו!"}</span>
            </button>
          </div>

          {error && (
            <p className="text-sm font-medium text-neutral-950 dark:text-white border border-neutral-900 dark:border-neutral-200 rounded-xl px-4 py-2.5 animate-pop">{error}</p>
          )}
        </div>

        {/* Starter cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {(isGames ? GAME_STARTERS : STUDIO_STARTERS).map((item, idx) => (
            <button
              key={item.title}
              type="button"
              disabled={loading}
              style={{ animationDelay: `${idx * 60}ms` }}
              onClick={() => {
                const targetKind: CreationKind = isGames
                  ? "game"
                  : "kind" in item && typeof item.kind === "string"
                    ? (item.kind as CreationKind)
                    : "website";
                setPrompt(item.prompt);
                void handleCreate(item.prompt, targetKind);
              }}
              className="animate-rise studio-card text-start p-4 rounded-2xl border border-neutral-200/90 dark:border-neutral-800/90 bg-white/85 dark:bg-[#141416]/85 hover:border-black dark:hover:border-white cursor-pointer disabled:opacity-50"
            >
              <div className="text-sm font-semibold text-neutral-950 dark:text-white">
                {item.title}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400 line-clamp-2">
                {item.prompt}
              </p>
            </button>
          ))}
        </div>

        {/* Orbital generation state */}
        {loading && (
          <div className="animate-pop rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white/85 dark:bg-[#141416]/85 p-12 flex flex-col items-center justify-center text-center">
            <div className="relative h-16 w-16 mb-5">
              <div className="orbit-outer absolute inset-0 rounded-full border-2 border-transparent border-t-black border-e-neutral-400 dark:border-t-white dark:border-e-neutral-500" />
              <div className="orbit-inner absolute inset-2.5 rounded-full border-2 border-transparent border-b-black border-s-neutral-300 dark:border-b-white dark:border-s-neutral-600" />
            </div>
            <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
              {isGames ? "מכין את המשחק שלך..." : "בונה את היצירה שלך..."}
            </h3>
            <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
              כבר מעצב, מוסיף אנימציות ובודק שהכול עובד חלק!
            </p>
          </div>
        )}

        {/* Saved creations strip */}
        {filteredList.length > 0 && !loading && (
          <div className="space-y-2.5">
            <h2 className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              היצירות השמורות שלך ({filteredList.length})
            </h2>
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {filteredList.map((item) => {
                const selected = activeCreation?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`group flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                      selected
                        ? "border-black dark:border-white bg-black text-white dark:bg-white dark:text-black"
                        : "border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] text-neutral-700 dark:text-neutral-300 hover:border-neutral-400"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(item.id);
                        setIframeKey((k) => k + 1);
                      }}
                      className="cursor-pointer"
                    >
                      {item.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`מחק ${item.title}`}
                      className={selected ? "text-white/70 hover:text-white dark:text-black/60 dark:hover:text-black cursor-pointer" : "text-neutral-400 hover:text-black dark:hover:text-white cursor-pointer"}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Live playable preview */}
        {activeCreation && !loading && (
          <div
            className={`animate-pop rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] overflow-hidden shadow-[0_24px_60px_-28px_rgba(17,17,17,0.2)] dark:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.75)] ${
              fullscreen ? "animate-zoom-modal fixed inset-3 z-50 flex flex-col" : ""
            }`}
          >
            {/* Preview toolbar */}
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 bg-neutral-50/80 dark:bg-[#101012]">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
                  {activeCreation.title}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-md">
                  {activeCreation.description}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIframeKey((k) => k + 1)}
                  className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                  title="הפעל מחדש"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">הפעל מחדש</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCode((s) => !s)}
                  className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                >
                  {showCode ? <Play className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{showCode ? "תצוגה" : "קוד"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">הורד HTML</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFullscreen((f) => !f)}
                  className="h-8 w-8 rounded-lg bg-black text-white dark:bg-white dark:text-black inline-flex items-center justify-center hover:opacity-90 cursor-pointer transition-transform active:scale-90"
                  aria-label={fullscreen ? "צא ממסך מלא" : "מסך מלא"}
                  title={fullscreen ? "צא ממסך מלא" : "מסך מלא"}
                >
                  {fullscreen ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Sandboxed live frame or code view */}
            <div className={fullscreen ? "flex-1 min-h-0 bg-white" : "h-[520px] bg-white"}>
              {showCode ? (
                <div dir="ltr" className="h-full flex flex-col bg-neutral-950 text-neutral-100">
                  <div className="px-4 py-2 border-b border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
                    <span className="font-mono">index.html</span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1.5 text-neutral-300 hover:text-white cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode ? "הועתק" : "העתק קוד"}</span>
                    </button>
                  </div>
                  <pre className="flex-1 overflow-auto p-4 text-[12.5px] font-mono leading-relaxed">
                    <code>{activeCreation.html}</code>
                  </pre>
                </div>
              ) : (
                <iframe
                  key={`${activeCreation.id}-${iframeKey}`}
                  title={activeCreation.title}
                  sandbox="allow-scripts"
                  srcDoc={activeCreation.html}
                  className="w-full h-full border-0"
                />
              )}
            </div>

            {/* Live upgrade / tweak bar */}
            {!fullscreen && (
              <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#101012] flex items-center gap-2">
                <input
                  type="text"
                  value={tweakText}
                  onChange={(e) => setTweakText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleTweak();
                    }
                  }}
                  placeholder="רוצה לשנות משהו? למשל: תוסיף רמות קושי, תשנה צבעים, תגדיל את הטקסט..."
                  className="flex-1 h-10 px-3.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-black dark:focus:border-white"
                />
                <button
                  type="button"
                  onClick={() => void handleTweak()}
                  disabled={!tweakText.trim() || loading}
                  className="btn-shine h-10 px-4 rounded-xl bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-xs font-medium disabled:opacity-35 cursor-pointer whitespace-nowrap"
                >
                  שדרג
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

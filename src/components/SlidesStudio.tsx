import { useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { SlideDeck, SlideTheme } from "../types.ts";
import { generateSlideDeck } from "../lib/api.ts";
import { loadDecks, saveDecks } from "../lib/storage.ts";
import { buildStandaloneDeckHtml } from "../lib/exportDeck.ts";

const THEME_STYLES: Record<
  SlideTheme,
  {
    label: string;
    swatch: string;
    stage: string;
    kicker: string;
    stat: string;
    bulletDot: string;
    title: string;
    body: string;
  }
> = {
  mono: {
    label: "לבן נקי",
    swatch: "bg-white border border-black",
    stage: "bg-white text-black",
    kicker: "text-neutral-500",
    stat: "text-black",
    bulletDot: "bg-black",
    title: "text-black",
    body: "text-neutral-600",
  },
  dark: {
    label: "שחור מלא",
    swatch: "bg-black border border-neutral-500",
    stage: "bg-black text-white",
    kicker: "text-neutral-400",
    stat: "text-white",
    bulletDot: "bg-white",
    title: "text-white",
    body: "text-neutral-400",
  },
  silver: {
    label: "אפור מינימלי",
    swatch: "bg-neutral-300 border border-neutral-500",
    stage: "bg-neutral-100 text-neutral-950",
    kicker: "text-neutral-500",
    stat: "text-neutral-950",
    bulletDot: "bg-neutral-950",
    title: "text-neutral-950",
    body: "text-neutral-600",
  },
  contrast: {
    label: "ניגודיות חדה",
    swatch: "bg-gradient-to-l from-black to-white border border-black",
    stage: "bg-gradient-to-br from-white via-neutral-50 to-neutral-200 text-black",
    kicker: "text-neutral-600",
    stat: "text-black",
    bulletDot: "bg-black",
    title: "text-black",
    body: "text-neutral-700",
  },
};

const SLIDE_STARTERS = [
  "ההיסטוריה של החלל והמסע לירח",
  "איך לשמור על ריכוז וללמוד חכם יותר",
  "בינה מלאכותית בעולם היומיום",
  "שמירה על איכות הסביבה ואנרגיה ירוקה",
];

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function SlidesStudio() {
  const [topic, setTopic] = useState("");
  const [slideCount, setSlideCount] = useState(6);
  const [theme, setTheme] = useState<SlideTheme>("mono");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [decks, setDecks] = useState<SlideDeck[]>(() => loadDecks());
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    saveDecks(decks);
  }, [decks]);

  const activeDeck = decks.find((d) => d.id === activeDeckId) || decks[0] || null;
  const totalSlides = activeDeck?.slides.length || 0;
  const currentSlide = activeDeck?.slides[Math.min(slideIdx, Math.max(0, totalSlides - 1))] || null;
  const activeStyle = THEME_STYLES[activeDeck?.theme || theme];

  const goNext = () => {
    if (!activeDeck || slideIdx >= activeDeck.slides.length - 1) return;
    setDirection("next");
    setSlideIdx((i) => i + 1);
  };

  const goPrev = () => {
    if (!activeDeck || slideIdx <= 0) return;
    setDirection("prev");
    setSlideIdx((i) => i - 1);
  };

  useEffect(() => {
    if (!activeDeck) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.key === "ArrowLeft") goNext();
      if (e.key === "ArrowRight") goPrev();
      if (e.key === "Escape" && fullscreen) setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleCreate = async (overrideTopic?: string) => {
    const finalTopic = (overrideTopic ?? topic).trim();
    if (!finalTopic || loading) return;

    setLoading(true);
    setError(null);
    try {
      const res = await generateSlideDeck({
        topic: finalTopic,
        slideCount,
        theme,
      });
      const deck: SlideDeck = {
        id: makeId(),
        deckTitle: res.deckTitle,
        subtitle: res.subtitle,
        theme: res.theme,
        slides: res.slides,
        createdAt: Date.now(),
      };
      setDecks((prev) => [deck, ...prev]);
      setActiveDeckId(deck.id);
      setSlideIdx(0);
      setDirection("next");
      if (!overrideTopic) setTopic("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "לא הצלחנו להכין את המצגת כרגע.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!activeDeck) return;
    const html = buildStandaloneDeckHtml(activeDeck);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeDeck.deckTitle.replace(/[^\u0590-\u05FFa-zA-Z0-9_-]+/g, "_") || "drak-slides"}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    if (!activeDeck) return;
    const text = [
      activeDeck.deckTitle,
      activeDeck.subtitle,
      "",
      ...activeDeck.slides.map((s, i) =>
        [
          `שקופית ${i + 1}: ${s.title}`,
          s.body,
          ...s.bullets.map((b) => `- ${b}`),
        ]
          .filter(Boolean)
          .join("\n"),
      ),
    ].join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="animate-view max-w-6xl mx-auto px-5 md:px-10 py-7 md:py-10 space-y-6">
        <div>
          <h1 className="text-[clamp(1.8rem,3.2vw,2.6rem)] font-semibold tracking-[-0.025em] text-[#111111] dark:text-white">
            יוצר המצגות של DRAK
          </h1>
          <p className="mt-2 text-[15px] text-neutral-600 dark:text-neutral-400 max-w-2xl">
            כתוב לי את נושא המצגת, בחר סגנון וכמות שקופיות — ואכין לך מצגת מלאה, מעוצבת ומוכנה להצגה או להורדה!
          </p>
        </div>

        {/* Prompt & options card */}
        <div className="composer-shell rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#141416]/95 backdrop-blur-md p-4 md:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleCreate();
                }
              }}
              placeholder="למשל: המסע של האינטרנט, אנרגיה סולארית, עבודה בצוות..."
              className="flex-1 h-12 px-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-black dark:focus:border-white"
            />
            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={!topic.trim() || loading}
              className="btn-shine h-12 px-6 rounded-xl bg-black dark:bg-white text-white dark:text-black text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)] dark:shadow-[0_10px_24px_-10px_rgba(255,255,255,0.2)]"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? "מכין מצגת..." : "הכן מצגת!"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Theme swatches */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(THEME_STYLES) as SlideTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                    theme === t
                      ? "border-black dark:border-white bg-neutral-100 dark:bg-neutral-900 text-neutral-950 dark:text-white"
                      : "border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${THEME_STYLES[t].swatch}`} />
                  <span>{THEME_STYLES[t].label}</span>
                </button>
              ))}
            </div>

            {/* Slide count selector */}
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 text-xs">
              {[4, 6, 8, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setSlideCount(num)}
                  className={`px-2.5 py-1 rounded-lg font-mono tabular-nums font-medium transition-colors cursor-pointer ${
                    slideCount === num
                      ? "bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-sm"
                      : "text-neutral-500 dark:text-neutral-400"
                  }`}
                >
                  {num} שק׳
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-sm font-medium text-neutral-950 dark:text-white border border-neutral-900 dark:border-neutral-200 rounded-xl px-4 py-2.5 animate-pop">{error}</p>}
        </div>

        {/* Quick starter topics */}
        <div className="flex flex-wrap items-center gap-2">
          {SLIDE_STARTERS.map((item) => (
            <button
              key={item}
              type="button"
              disabled={loading}
              onClick={() => {
                setTopic(item);
                void handleCreate(item);
              }}
              className="studio-card px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/80 dark:bg-[#141416]/80 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:border-black dark:hover:border-white hover:text-black dark:hover:text-white cursor-pointer"
            >
              {item}
            </button>
          ))}
        </div>

        {loading && (
          <div className="animate-pop rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white/85 dark:bg-[#141416]/85 p-12 flex flex-col items-center justify-center text-center">
            <div className="relative h-16 w-16 mb-5">
              <div className="orbit-outer absolute inset-0 rounded-full border-2 border-transparent border-t-black border-e-neutral-400 dark:border-t-white dark:border-e-neutral-500" />
              <div className="orbit-inner absolute inset-2.5 rounded-full border-2 border-transparent border-b-black border-s-neutral-300 dark:border-b-white dark:border-s-neutral-600" />
            </div>
            <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
              מעצב את השקופיות שלך...
            </h3>
            <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
              כבר בונים סיפור ברור עם אנימציות מעבר חלקות!
            </p>
          </div>
        )}

        {/* Saved decks bar */}
        {decks.length > 0 && !loading && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {decks.map((d) => {
              const selected = activeDeck?.id === d.id;
              return (
                <div
                  key={d.id}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                    selected
                      ? "border-black dark:border-white bg-black text-white dark:bg-white dark:text-black"
                      : "border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] text-neutral-700 dark:text-neutral-300"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDeckId(d.id);
                      setSlideIdx(0);
                    }}
                    className="cursor-pointer"
                  >
                    {d.deckTitle}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDecks((prev) => prev.filter((item) => item.id !== d.id));
                      if (activeDeckId === d.id) {
                        setActiveDeckId(null);
                        setSlideIdx(0);
                      }
                    }}
                    aria-label={`מחק מצגת ${d.deckTitle}`}
                    className={selected ? "text-white/70 hover:text-white dark:text-black/60 dark:hover:text-black cursor-pointer" : "text-neutral-400 hover:text-black dark:hover:text-white cursor-pointer"}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Interactive animated slide viewer */}
        {activeDeck && currentSlide && !loading && (
          <div
            className={
              fullscreen
                ? "animate-zoom-modal fixed inset-0 z-50 bg-neutral-950/95 p-4 md:p-8 flex flex-col justify-center items-center gap-5"
                : "space-y-4"
            }
          >
            {/* Stage */}
            <div
              className={`relative w-full max-w-4xl mx-auto aspect-[16/9] rounded-3xl overflow-hidden shadow-[0_32px_70px_-28px_rgba(15,23,42,0.28)] border border-black/5 dark:border-white/10 ${activeStyle.stage}`}
            >
              {/* Top progress bar */}
              <div className="absolute top-0 inset-x-0 h-1 bg-black/5 dark:bg-white/10">
                <div
                  className={`h-full transition-all duration-500 ease-out ${activeStyle.bulletDot}`}
                  style={{ width: `${((slideIdx + 1) / totalSlides) * 100}%` }}
                />
              </div>

              <div
                key={`${activeDeck.id}-${slideIdx}`}
                className={`h-full w-full p-7 sm:p-12 md:p-16 flex flex-col justify-center ${
                  direction === "next" ? "animate-slide-next" : "animate-slide-prev"
                }`}
              >
                {currentSlide.kicker && (
                  <div className={`text-xs sm:text-sm font-semibold mb-3 ${activeStyle.kicker}`}>
                    {currentSlide.kicker}
                  </div>
                )}

                <h2
                  className={`font-display font-bold leading-[1.12] tracking-[-0.02em] ${
                    currentSlide.layout === "cover" || currentSlide.layout === "closing"
                      ? "text-[clamp(1.75rem,4vw,3.3rem)]"
                      : "text-[clamp(1.4rem,3vw,2.5rem)]"
                  } ${activeStyle.title}`}
                >
                  {currentSlide.title}
                </h2>

                {currentSlide.layout === "stat" && currentSlide.highlightStat && (
                  <div
                    className={`mt-4 font-display font-bold text-[clamp(2.6rem,6vw,5rem)] leading-none tabular-nums ${activeStyle.stat}`}
                  >
                    {currentSlide.highlightStat}
                  </div>
                )}

                {currentSlide.body && (
                  <p className={`mt-4 text-[clamp(0.92rem,1.8vw,1.2rem)] leading-relaxed max-w-2xl ${activeStyle.body}`}>
                    {currentSlide.body}
                  </p>
                )}

                {currentSlide.bullets.length > 0 && (
                  <ul className="mt-5 grid gap-2.5 sm:gap-3 max-w-2xl">
                    {currentSlide.bullets.map((bullet, bi) => (
                      <li
                        key={bi}
                        style={{ animationDelay: `${bi * 70}ms` }}
                        className={`animate-rise flex items-start gap-3 text-[clamp(0.85rem,1.5vw,1.08rem)] leading-snug ${activeStyle.title}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-2 h-2 w-2 rounded-full shrink-0 ${activeStyle.bulletDot}`}
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className={`mt-auto pt-4 flex items-center justify-between text-xs opacity-60 ${activeStyle.body}`}>
                  <span>{activeDeck.deckTitle}</span>
                  <span className="font-mono tabular-nums">
                    {slideIdx + 1} / {totalSlides}
                  </span>
                </div>
              </div>
            </div>

            {/* Controls bar */}
            <div className="w-full max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={slideIdx === 0}
                  className="btn-shine h-10 px-4 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#141416] text-xs font-medium text-neutral-900 dark:text-white inline-flex items-center gap-1.5 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>הקודם</span>
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={slideIdx >= totalSlides - 1}
                  className="btn-shine h-10 px-4 rounded-xl bg-black dark:bg-white text-white dark:text-black text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-35 cursor-pointer"
                >
                  <span>הבא</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#141416] text-xs font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1.5 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{copied ? "הועתק" : "העתק טקסט"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#141416] text-xs font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1.5 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">הורד מצגת</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreen((f) => !f)}
                  className="h-10 w-10 rounded-xl bg-[#111111] dark:bg-white text-white dark:text-[#111111] inline-flex items-center justify-center cursor-pointer transition-transform active:scale-90"
                  aria-label={fullscreen ? "סגור מסך מלא" : "הצג במסך מלא"}
                >
                  {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Thumbnail strip */}
            {!fullscreen && (
              <div className="w-full max-w-4xl mx-auto flex items-center gap-2 overflow-x-auto pb-2">
                {activeDeck.slides.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setDirection(i >= slideIdx ? "next" : "prev");
                      setSlideIdx(i);
                    }}
                    className={`studio-card shrink-0 w-36 p-2.5 rounded-xl border text-start cursor-pointer transition-all ${
                      i === slideIdx
                        ? "border-black dark:border-white bg-neutral-100 dark:bg-neutral-900"
                        : "border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] opacity-75 hover:opacity-100"
                    }`}
                  >
                    <div className="text-[10px] font-mono tabular-nums text-neutral-400">
                      {i + 1}
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-medium text-neutral-900 dark:text-neutral-100 truncate">
                      {s.title}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Check, Clock, Crown, Minus, Sparkles, X } from "lucide-react";
import {
  DAILY_LIMIT_SECONDS,
  formatRemainingTime,
  formatTimeUntilMidnight,
} from "../lib/usage.ts";

const COMPARISON_ROWS: Array<{
  feature: string;
  free: string | boolean;
  pro: string | boolean;
}> = [
  { feature: "מגבלת בקשות AI יומית", free: "5 בקשות ביום", pro: "ללא הגבלה" },
  { feature: "מגבלת שימוש יומית", free: "שעה ביום", pro: "ללא הגבלה" },
  { feature: "תזכורת מחירון", free: "כל 10 דקות", pro: "ללא תזכורות" },
  { feature: "שיחה מהירה עם DRAK", free: true, pro: true },
  { feature: "שמירת היסטוריית שיחות וחיפוש", free: true, pro: true },
  { feature: "כתיבה, סיכום ועזרה בקוד", free: true, pro: true },
  { feature: "יוצר משחקים, אתרים וחידונים", free: "בסיסי", pro: "ללא הגבלה" },
  { feature: "יוצר מצגות אינטראקטיביות", free: "בסיסי", pro: "מורחב + הורדה מלאה" },
  { feature: "סטודיו וידאו ואדיטים", free: "בסיסי", pro: "ייצוא איכותי ועדיפות" },
  { feature: "מצב חשיבה עמוקה מתקדם", free: false, pro: true },
  { feature: "עדיפות במהירות התגובה", free: false, pro: true },
];

const FREE_FEATURES = [
  "עד 5 בקשות AI בכל יום",
  "עד שעה אחת של שימוש ביום",
  "תזכורת מסלול כל 10 דקות",
  "גישה בסיסית למשחקים, מצגות ווידאו",
];

const PRO_FEATURES = [
  "שימוש חופשי ללא מגבלת שעה יומית",
  "ללא חלון מחירון קופץ כל 10 דקות",
  "משחקים, אתרים וחידונים ללא הגבלה",
  "מצגות מתקדמות וייצוא מלא",
  "סטודיו וידאו ואדיטים באיכות מלאה",
];

function PlanCards({
  onContinueFree,
  limitReached = false,
}: {
  onContinueFree?: () => void;
  limitReached?: boolean;
}) {
  const [selectedPlan, setSelectedPlan] = useState<"free" | "ultra-pro">("ultra-pro");
  const [requested, setRequested] = useState(false);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
      {/* Free Tier */}
      <div
        onClick={() => setSelectedPlan("free")}
        className={`animate-rise studio-card rounded-3xl border p-6 md:p-7 flex flex-col cursor-pointer transition-all ${
          selectedPlan === "free"
            ? "border-black dark:border-white bg-neutral-50/70 dark:bg-neutral-900/50"
            : "border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a] hover:border-neutral-400 dark:hover:border-neutral-600"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-black dark:text-white">חינם</h2>
          <Sparkles className="w-4 h-4 text-neutral-400" />
        </div>

        <div className="mt-4 flex items-baseline gap-1.5">
          <span className="font-display text-4xl md:text-5xl font-bold tracking-tight text-black dark:text-white tabular-nums">
            ₪0
          </span>
          <span className="text-sm text-neutral-500 dark:text-neutral-400">/ לחודש</span>
        </div>

        <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
          גישה יומית של עד שעה ביום לכל הכלים הבסיסיים של DRAK.
        </p>

        <ul className="mt-5 space-y-2.5 text-sm text-neutral-800 dark:text-neutral-200 flex-1">
          {FREE_FEATURES.map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <Check className="w-4 h-4 shrink-0 text-black dark:text-white" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          disabled={limitReached}
          onClick={(e) => {
            e.stopPropagation();
            if (limitReached) return;
            setSelectedPlan("free");
            setRequested(false);
            onContinueFree?.();
          }}
          className="mt-7 w-full h-11 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm font-medium text-black dark:text-white hover:border-black dark:hover:border-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {limitReached
            ? "השעה היומית הסתיימה"
            : onContinueFree
              ? "המשך בחינם"
              : selectedPlan === "free"
                ? "המסלול הנוכחי"
                : "בחר חינם"}
        </button>
      </div>

      {/* Ultra Pro Tier — ₪50 */}
      <div
        onClick={() => setSelectedPlan("ultra-pro")}
        style={{ animationDelay: "70ms" }}
        className="animate-rise studio-card rounded-3xl border border-black dark:border-white bg-black text-white dark:bg-white dark:text-black p-6 md:p-7 flex flex-col cursor-pointer shadow-[0_28px_60px_-24px_rgba(0,0,0,0.45)] dark:shadow-[0_28px_60px_-24px_rgba(255,255,255,0.18)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4" />
            <h2 className="text-lg font-semibold">אוולטה פרו</h2>
          </div>
          <span className="text-[11px] font-medium tracking-wide opacity-80">
            מומלץ
          </span>
        </div>

        <div className="mt-4 flex items-baseline gap-1.5">
          <span className="font-display text-4xl md:text-5xl font-bold tracking-tight tabular-nums">
            ₪50
          </span>
          <span className="text-sm opacity-70">/ לחודש</span>
        </div>

        <p className="mt-3 text-sm opacity-80 leading-relaxed">
          חבילת הפרו המלאה ליוצרים — בלי מגבלת שעה יומית ובלי תזכורות קופצות.
        </p>

        <ul className="mt-5 space-y-2.5 text-sm flex-1">
          {PRO_FEATURES.map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <Check className="w-4 h-4 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedPlan("ultra-pro");
            setRequested(true);
          }}
          className="btn-shine mt-7 w-full h-11 rounded-xl bg-white text-black dark:bg-black dark:text-white text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
        >
          {requested ? "אוולטה פרו נבחר · ₪50/חודש" : "בחר אוולטה פרו — ₪50"}
        </button>

        {requested && (
          <p className="animate-pop mt-3 text-center text-xs opacity-75 leading-relaxed">
            התשלום המקוון עדיין לא חובר כאן. המסלול אוולטה פרו מוגדר במחיר ₪50 לחודש.
          </p>
        )}
      </div>
    </div>
  );
}

export function PlansView({ remainingSeconds = DAILY_LIMIT_SECONDS }: { remainingSeconds?: number }) {
  const limitReached = remainingSeconds <= 0;
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="animate-view max-w-4xl mx-auto px-5 md:px-10 py-10 md:py-14 space-y-10">
        <div className="text-center space-y-3">
          <h1 className="text-[clamp(2rem,4vw,3rem)] font-bold tracking-[-0.03em] text-black dark:text-white">
            מסלולי DRAK
          </h1>
          <p className="text-[15.5px] text-neutral-600 dark:text-neutral-400 max-w-lg mx-auto leading-relaxed">
            התחל בחינם (עד שעה ביום), או שדרג אל{" "}
            <span className="font-semibold text-black dark:text-white">אוולטה פרו</span> ב-₪50 לחודש.
          </p>
          <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {limitReached
                ? `הגעת למגבלה היומית · מתאפס בעוד ${formatTimeUntilMidnight()}`
                : `זמן יומי שנותר היום: ${formatRemainingTime(remainingSeconds)}`}
            </span>
          </div>
        </div>

        <PlanCards limitReached={limitReached} />

        {/* Clean monochrome comparison table */}
        <div className="animate-rise rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a] overflow-hidden">
          <div className="grid grid-cols-3 px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            <div>מה כלול</div>
            <div className="text-center">חינם (₪0)</div>
            <div className="text-center text-black dark:text-white">אוולטה פרו (₪50)</div>
          </div>

          <div className="divide-y divide-neutral-100 dark:divide-neutral-900">
            {COMPARISON_ROWS.map((row) => (
              <div
                key={row.feature}
                className="grid grid-cols-3 px-5 py-3.5 text-sm items-center gap-2"
              >
                <div className="text-neutral-900 dark:text-neutral-100 text-[13.5px]">
                  {row.feature}
                </div>

                <div className="flex justify-center text-xs text-neutral-500 dark:text-neutral-400">
                  {row.free === true ? (
                    <Check className="w-4 h-4 text-black dark:text-white" />
                  ) : row.free === false ? (
                    <Minus className="w-4 h-4 text-neutral-300 dark:text-neutral-700" />
                  ) : (
                    <span>{row.free}</span>
                  )}
                </div>

                <div className="flex justify-center text-xs font-medium text-black dark:text-white">
                  {row.pro === true ? (
                    <Check className="w-4 h-4" />
                  ) : row.pro === false ? (
                    <Minus className="w-4 h-4 text-neutral-400" />
                  ) : (
                    <span>{row.pro}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PlansModal({
  onClose,
  onOpenFullComparison,
  remainingSeconds,
  limitReached,
}: {
  onClose: () => void;
  onOpenFullComparison?: () => void;
  remainingSeconds: number;
  limitReached: boolean;
}) {
  useEffect(() => {
    if (limitReached) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, limitReached]);

  const usedPercent = Math.min(
    100,
    Math.max(0, ((DAILY_LIMIT_SECONDS - remainingSeconds) / DAILY_LIMIT_SECONDS) * 100),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="מחירון DRAK"
    >
      {/* Backdrop */}
      <div
        className="animate-fade-in absolute inset-0 bg-black/65 backdrop-blur-sm"
        onClick={limitReached ? undefined : onClose}
      />

      {/* Modal card */}
      <div className="animate-zoom-modal relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#050505] p-6 md:p-8 shadow-2xl space-y-6">
        {!limitReached && (
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור מחירון"
            className="absolute top-4 start-4 h-9 w-9 rounded-xl border border-neutral-200 dark:border-neutral-800 inline-flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:border-black dark:hover:border-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="text-center space-y-2.5 pt-2">
          <div className="font-display text-sm font-bold tracking-[0.14em] text-neutral-500 dark:text-neutral-400">
            DRAK
          </div>
          <h2 className="text-[clamp(1.65rem,3vw,2.35rem)] font-bold tracking-[-0.03em] text-black dark:text-white">
            {limitReached ? "נגמרה השעה היומית שלך" : "בחר את המסלול שלך"}
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
            {limitReached ? (
              <>
                ניצלת את השעה החינמית להיום. המגבלה תתאפס בעוד{" "}
                <span className="font-semibold text-black dark:text-white">
                  {formatTimeUntilMidnight()}
                </span>
                , או שדרג ל<span className="font-semibold text-black dark:text-white">אוולטה פרו</span> ב-₪50 לחודש.
              </>
            ) : (
              <>
                שימוש חינמי מוגבל לשעה ביום (תזכורת כל 10 דקות), או{" "}
                <span className="font-semibold text-black dark:text-white">אוולטה פרו</span> ללא הגבלה ב-₪50 לחודש.
              </>
            )}
          </p>

          {/* Minimal monochrome daily time bar */}
          <div className="max-w-xs mx-auto pt-1 space-y-1.5">
            <div className="h-1.5 w-full rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
              <div
                className="h-full bg-black dark:bg-white transition-all duration-500"
                style={{ width: `${usedPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
              <Clock className="w-3 h-3" />
              <span>
                {limitReached
                  ? "00:00 נותרו היום"
                  : `${formatRemainingTime(remainingSeconds)} נותרו מהשעה היומית`}
              </span>
            </div>
          </div>
        </div>

        <PlanCards
          onContinueFree={limitReached ? undefined : onClose}
          limitReached={limitReached}
        />

        {!limitReached && (
          <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-xs">
            {onOpenFullComparison && (
              <>
                <button
                  type="button"
                  onClick={onOpenFullComparison}
                  className="text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  השוואה מלאה בין המסלולים
                </button>
                <span className="text-neutral-300 dark:text-neutral-700">|</span>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white cursor-pointer"
            >
              סגור והמשך לאתר
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

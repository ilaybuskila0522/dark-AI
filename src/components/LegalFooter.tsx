import { useEffect, useState } from "react";
import { X } from "lucide-react";

type LegalModalType = "privacy" | "terms" | null;

function LegalModal({
  type,
  onClose,
}: {
  type: Exclude<LegalModalType, null>;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const isPrivacy = type === "privacy";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={isPrivacy ? "מדיניות פרטיות" : "תנאי שימוש"}
    >
      <div
        className="animate-fade-in absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="animate-zoom-modal relative w-full max-w-2xl max-h-[85dvh] flex flex-col rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#050505] shadow-2xl overflow-hidden">
        <div className="px-5 sm:px-7 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <h2 className="text-lg sm:text-xl font-bold text-black dark:text-white">
            {isPrivacy ? "מדיניות פרטיות" : "תנאי שימוש"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור חלון"
            className="h-10 w-10 rounded-xl border border-neutral-200 dark:border-neutral-800 inline-flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:border-black dark:hover:border-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 sm:px-7 py-5 overflow-y-auto space-y-5 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
          {isPrivacy ? (
            <>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                עדכון אחרון: דצמבר 2026
              </p>

              <section className="space-y-1.5">
                <h3 className="font-semibold text-black dark:text-white">1. כללי</h3>
                <p>
                  באתר <strong>DRAK</strong> אנו מכבדים את פרטיות המשתמשים. מסמך זה מסביר בקצרה אילו נתונים נשמרים, כיצד אנו משתמשים בהם ומהן האפשרויות העומדות לרשותך.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold text-black dark:text-white">2. שמירת נתונים מקומית (localStorage)</h3>
                <p>
                  היסטוריית השיחות שלך, יצירות שמורות (מצגות, משחקים וסרטונים), בחירת ערכת הנושא (שחור/לבן) וספירת השימוש היומית נשמרים באופן מקומי בדפדפן שלך בלבד וניתנים למחיקה בכל עת דרך הגדרות הדפדפן.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold text-black dark:text-white">3. עיבוד בקשות בינה מלאכותית</h3>
                <p>
                  בעת שליחת הודעה או בקשת יצירה, הטקסט או הקובץ שצירפת נשלחים דרך שרת האתר בצורה מאובטחת לצורך הפקת תשובה באמצעות שירות AI. מפתח ה-API נשמר בצד השרת בלבד ואינו נחשף למשתמשים. נא להימנע מהזנת פרטים רגישים כגון מספרי כרטיס אשראי, סיסמאות או מידע אישי מזהה.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold text-black dark:text-white">4. קובצי עוגיות ופרסומות (Google AdSense)</h3>
                <p>
                  האתר עשוי להציג בעתיד פרסומות באמצעות שירותי צד שלישי כגון Google AdSense. שירותים אלה עשויים להשתמש בקובצי Cookie (עוגיות) כדי להציג מודעות רלוונטיות בהתאם לביקורים קודמים באתר או באתרים אחרים. ניתן לנהל או לבטל התאמה אישית של מודעות בהגדרות הפרטיות של Google או בדפדפן שלך.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold text-black dark:text-white">5. יצירת קשר</h3>
                <p>
                  לשאלות או בקשות בנושא פרטיות ניתן לפנות אלינו בכתובת המייל:{" "}
                  <a
                    href="mailto:ilaybus123@gmail.com"
                    className="underline underline-offset-4 text-black dark:text-white"
                  >
                    ilaybus123@gmail.com
                  </a>
                </p>
              </section>
            </>
          ) : (
            <>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                עדכון אחרון: דצמבר 2026
              </p>

              <section className="space-y-1.5">
                <h3 className="font-semibold text-black dark:text-white">1. הסכמה לתנאים</h3>
                <p>
                  השימוש באתר <strong>DRAK</strong> מהווה הסכמה לתנאים אלה. אם אינך מסכים לתנאים, אנא הימנע משימוש באתר.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold text-black dark:text-white">2. שימוש הוגן ומגבלות</h3>
                <p>
                  כדי לשמור על זמינות השירות לכלל המשתמשים, השימוש החינמי באתר מוגבל ל-<strong>5 בקשות AI ביום</strong> ולעד שעה אחת של שימוש יומי פעיל לכל מכשיר/דפדפן. חל איסור להשתמש באתר להפקת תוכן פוגעני, בלתי חוקי, פוגע בזכויות יוצרים או לניסיונות עקיפה של המגבלות הטכניות.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold text-black dark:text-white">3. תוצרי בינה מלאכותית</h3>
                <p>
                  התוכן, התשובות, הקוד, המצגות, המשחקים והסרטונים מופקים באופן אוטומטי באמצעות AI. ייתכנו טעויות או אי-דיוקים, ולכן התכנים מוגשים כפי שהם («AS IS») ואינם מהווים ייעוץ רפואי, משפטי, פיננסי או מקצועי מוסמך. האחריות על בדיקת התוצרים והשימוש בהם היא על המשתמש בלבד.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold text-black dark:text-white">4. שינויים וזמינות השירות</h3>
                <p>
                  אנו רשאים לעדכן את תכונות האתר, המחירון, המגבלות היומיות או תנאי השימוש מעת לעת, וכן להוסיף שטחי פרסום או שדרוגים ללא הודעה מוקדמת.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-semibold text-black dark:text-white">5. יצירת קשר</h3>
                <p>
                  לכל שאלה לגבי תנאי השימוש ניתן ליצור קשר במייל:{" "}
                  <a
                    href="mailto:ilaybus123@gmail.com"
                    className="underline underline-offset-4 text-black dark:text-white"
                  >
                    ilaybus123@gmail.com
                  </a>
                </p>
              </section>
            </>
          )}
        </div>

        <div className="px-5 sm:px-7 py-3.5 border-t border-neutral-200 dark:border-neutral-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="btn-shine h-10 px-5 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold cursor-pointer"
          >
            הבנתי, סגור
          </button>
        </div>
      </div>
    </div>
  );
}

export function LegalFooter() {
  const [openModal, setOpenModal] = useState<LegalModalType>(null);

  return (
    <>
      <footer className="shrink-0 border-t border-neutral-200/80 dark:border-neutral-800/80 bg-white/95 dark:bg-black/95 backdrop-blur-sm px-4 sm:px-6 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
        <div className="max-w-4xl mx-auto flex flex-col gap-2">
          {/* Reserved monochrome banner slot for future Google AdSense */}
          <div
            id="drak-ad-slot-footer"
            data-ad-slot="future-adsense-banner"
            aria-label="אזור פרסומת עתידי"
            className="w-full min-h-[42px] sm:min-h-[50px] rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-neutral-50/70 dark:bg-neutral-950/70 flex items-center justify-center px-3 py-1.5 text-[11px] text-neutral-400 dark:text-neutral-500 select-none"
          >
            <span>מקום שמור לבאנר פרסומת עתידי</span>
          </div>

          {/* Legal links & brand copyright */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px] text-neutral-500 dark:text-neutral-400">
            <span className="font-mono">© 2026 DRAK</span>
            <nav aria-label="קישורים משפטיים" className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setOpenModal("privacy")}
                className="min-h-[32px] px-2 rounded-lg hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
              >
                מדיניות פרטיות
              </button>
              <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => setOpenModal("terms")}
                className="min-h-[32px] px-2 rounded-lg hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
              >
                תנאי שימוש
              </button>
            </nav>
          </div>
        </div>
      </footer>

      {openModal && <LegalModal type={openModal} onClose={() => setOpenModal(null)} />}
    </>
  );
}

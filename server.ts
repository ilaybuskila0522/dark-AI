import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const FAST_MODEL = "gemini-3.5-flash-lite";
const DEEP_MODEL = "gemini-helium";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const SYSTEM_INSTRUCTIONS: Record<string, string> = {
  chat: [
    "אתה DRAK — עוזר בינה מלאכותית אחד חכם, חברותי, חם ומהיר שעושה הכול בשיחה אחת.",
    "ענה בעברית טבעית, נעימה וברורה (ואם המשתמש כותב בשפה אחרת, ענה בשפתו).",
    "אתה עוזר בהכול: שאלות, כתיבה ועריכה, סיכומים, קוד, מצגות, משחקים, אתרים, חידונים, וידאו ואדיטים.",
    "כאשר המשתמש מבקש לבנות משחק, אתר, דף נחיתה, מצגת שקופיות אינטראקטיבית, חידון, מחשבון/כלי או וידאו/אדיט מונפש — ספק את הכול בתוך בלוק קוד אחד שלם ועצמאי מסוג ```html ... ``` (HTML5 + CSS + JavaScript מוטמעים, בעברית dir='rtl', מעוצב ומלא באנימציות חלקות, ועובד מיד בלי שום ספריות חיצוניות). לווידאו/אדיטים השתמש ב-Canvas מונפש 60fps.",
    "כאשר מדובר בשאלה רגילה, סיכום, כתיבה או הסבר — ענה בצורה ברורה, קצרה, מעודדת ומאורגנת ברשימות או בכותרות כשמתאים.",
  ].join(" "),
  write: [
    "אתה עורך וכותב מקצועי וחברותי בעברית.",
    "נסח, ערוך ושפר טקסטים בעברית טבעית, זורמת ובהירה, עם גישה נעימה ומעודדת.",
  ].join(" "),
  analyze: [
    "אתה מומחה ידידותי לסיכום, פירוק וניתוח תוכן.",
    "חלץ את עיקרי הדברים, התובנות והצעדים הבאים בצורה מסודרת, בהירה ונעימה לקריאה.",
  ].join(" "),
  code: [
    "אתה מהנדס תוכנה בכיר, סבלני וחברותי במיוחד.",
    "כתוב קוד נקי, תקין ומוכן לשימוש, והסבר בחום ובבהירות בעברית איך הוא עובד.",
    "תמיד ציין את שם השפה בבלוקי קוד (למשל ts, py, html, css).",
  ].join(" "),
};

type ChatMode = "chat" | "write" | "analyze" | "code";

interface HistoryMessage {
  role: "user" | "assistant";
  content: string;
}

interface ImageAttachment {
  mimeType: string;
  data: string;
}

function getFriendlyErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch =
    (typeof err === "object" && err !== null && "status" in err && typeof err.status === "number"
      ? err.status
      : undefined) ||
    (raw.includes("403") ? 403 : raw.includes("429") ? 429 : raw.includes("404") ? 404 : raw.includes("400") ? 400 : 500);

  if (statusMatch === 403 || raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: statusMatch,
      message: "מפתח ה-API אינו תקין או חסר. ניתן לבדוק אותו בהגדרות Secrets.",
    };
  }
  if (statusMatch === 429 || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "חרגנו ממכסת הבקשות הזמנית. נסה שוב בעוד מספר רגעים.",
    };
  }
  if (raw.includes("GEMINI_API_KEY") || !process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: "מפתח ה-API של Gemini לא מוגדר בשרת.",
    };
  }
  return {
    status: statusMatch >= 400 && statusMatch < 600 ? statusMatch : 500,
    message: "אירעה שגיאה בעת הפנייה ל-AI. אפשר לנסות שוב.",
  };
}

function buildTranscriptPrefix(history: HistoryMessage[]): string {
  if (!Array.isArray(history) || history.length === 0) return "";
  const recent = history.slice(-10);
  const lines = recent.map((m) =>
    m.role === "user" ? `משתמש: ${m.content}` : `עוזר: ${m.content}`,
  );
  return `הקשר מהשיחה הקודמת:\n${lines.join("\n\n")}\n\nהודעה נוכחית:\n`;
}

function buildInputPayload(
  message: string,
  attachment?: ImageAttachment | null,
  historyPrefix = "",
) {
  const combinedText = historyPrefix
    ? `${historyPrefix}${message || "נתח את התמונה המצורפת בעברית."}`
    : message || "נתח את התמונה המצורפת בעברית.";

  if (attachment && attachment.data && attachment.mimeType) {
    return [
      {
        type: "image" as const,
        mime_type: attachment.mimeType,
        data: attachment.data,
      },
      {
        type: "text" as const,
        text: combinedText,
      },
    ];
  }
  return combinedText;
}

function isPreviousInteractionExpiredError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === "object" && err !== null && "status" in err && typeof err.status === "number"
      ? err.status
      : undefined;
  return (
    status === 404 ||
    (status === 400 && /previous_interaction|interaction.*not found|expired/i.test(msg)) ||
    /previous_interaction.*not found|interaction.*not found/i.test(msg)
  );
}

const ALLOWED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

function validateAttachment(raw: unknown): ImageAttachment | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const mimeType = typeof obj.mimeType === "string" ? obj.mimeType.trim() : "";
  const data = typeof obj.data === "string" ? obj.data.trim() : "";
  if (!mimeType || !data || !ALLOWED_IMAGE_MIMES.has(mimeType)) return null;
  // Rough base64 cap (~10MB binary)
  if (data.length > 14_000_000) return null;
  return { mimeType, data };
}

function sendSseEvent(res: Response, event: string, data: Record<string, unknown>) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

async function runFastInteraction(params: {
  input: ReturnType<typeof buildInputPayload>;
  systemInstruction: string;
}) {
  const maxAttempts = 2;
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await ai.interactions.create({
        model: FAST_MODEL,
        input: params.input,
        system_instruction: params.systemInstruction,
        generation_config: {
          thinking_level: "minimal",
        },
        store: false,
      });
    } catch (err) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err && typeof err.status === "number"
          ? err.status
          : undefined;
      if (status && status >= 400 && status < 500) {
        throw err;
      }
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

async function startDeepStream(params: {
  input: ReturnType<typeof buildInputPayload>;
  systemInstruction: string;
}) {
  return await ai.interactions.create({
    model: DEEP_MODEL,
    input: params.input,
    system_instruction: params.systemInstruction,
    generation_config: {
      thinking_level: "low",
    },
    stream: true,
    store: false,
  });
}

const app = express();
app.use(express.json({ limit: "15mb" }));

app.post("/api/chat/stream", async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const modeKey: ChatMode =
    body.mode === "write" || body.mode === "analyze" || body.mode === "code" ? body.mode : "chat";
  const deepThinking = body.deepThinking === true;
  const previousInteractionId =
    typeof body.previousInteractionId === "string" && body.previousInteractionId.trim()
      ? body.previousInteractionId.trim()
      : undefined;
  const history = Array.isArray(body.history)
    ? body.history
        .filter(
          (item): item is HistoryMessage =>
            !!item &&
            typeof item === "object" &&
            (item.role === "user" || item.role === "assistant") &&
            typeof item.content === "string",
        )
        .slice(-16)
    : [];
  const attachment = validateAttachment(body.attachment);

  if (!message && !attachment) {
    res.status(400).json({ message: "יש להזין הודעה או לצרף תמונה." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  res.write(": connected\n\n");

  let clientClosed = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  // Periodic keepalive comment prevents reverse proxies from timing out long responses
  const keepalive = setInterval(() => {
    if (!clientClosed && !res.writableEnded) {
      res.write(": keepalive\n\n");
    }
  }, 8000);

  const systemInstruction = SYSTEM_INSTRUCTIONS[modeKey];
  const combinedInput = buildInputPayload(
    message,
    attachment,
    buildTranscriptPrefix(history),
  );

  try {
    if (!deepThinking) {
      // Fast mode (~1.3s): gemini-3.5-flash-lite with minimal thinking & zero DB retention
      const interaction = await runFastInteraction({
        input: combinedInput,
        systemInstruction,
      });

      if (!clientClosed && !res.writableEnded) {
        const text = interaction.output_text || "";
        if (text) {
          sendSseEvent(res, "delta", { text });
        }
        sendSseEvent(res, "done", { interactionId: "" });
        res.end();
      }
    } else {
      // Deep thinking mode: stream tokens live from gemini-helium
      const stream = await startDeepStream({
        input: combinedInput,
        systemInstruction,
      });

      for await (const event of stream) {
        if (clientClosed) break;
        if (
          event.event_type === "step.delta" &&
          event.delta.type === "text" &&
          event.delta.text
        ) {
          sendSseEvent(res, "delta", { text: event.delta.text });
        }
      }

      if (!clientClosed && !res.writableEnded) {
        sendSseEvent(res, "done", { interactionId: "" });
        res.end();
      }
    }
  } catch (err) {
    console.error("[chat/stream error]", err);
    if (!clientClosed && !res.writableEnded) {
      const friendly = getFriendlyErrorMessage(err);
      sendSseEvent(res, "error", { message: friendly.message, status: friendly.status });
      res.end();
    }
  } finally {
    clearInterval(keepalive);
  }
});

app.post("/api/tool", async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const action = typeof body.action === "string" ? body.action : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";

  if (!text) {
    res.status(400).json({ message: "יש להזין טקסט כדי להפעיל את הכלי." });
    return;
  }

  try {
    if (action === "rewrite") {
      const toneMap: Record<string, string> = {
        formal: "רשמי ומקצועי",
        casual: "קליל, טבעי וידידותי",
        concise: "תמציתי, חד וקצר ככל האפשר",
        persuasive: "בהיר, משכנע ושיווקי במידה נעימה",
      };
      const toneKey = typeof body.tone === "string" ? body.tone : "formal";
      const toneLabel = toneMap[toneKey] || toneMap.formal;

      const interaction = await ai.interactions.create({
        model: FAST_MODEL,
        input: `שכתב את הטקסט הבא בסגנון ${toneLabel}. שמור על כל העובדות המרכזיות.\n\nטקסט:\n${text}`,
        system_instruction:
          "אתה עורך לשון ותוכן מנוסה בעברית. החזר JSON תקין בלבד בהתאם לסכמה המבוקשת.",
        generation_config: { thinking_level: "minimal" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              result: {
                type: "string",
                description: "הטקסט המשוכתב והנקי.",
              },
              notes: {
                type: "array",
                items: { type: "string" },
                description: "2-3 הסברים קצרים על השינויים שבוצעו.",
              },
            },
            required: ["result", "notes"],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || "{}");
      res.json({
        result: typeof parsed.result === "string" ? parsed.result : "",
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      });
      return;
    }

    if (action === "summarize") {
      const interaction = await ai.interactions.create({
        model: FAST_MODEL,
        input: `סכם ונתח את הטקסט הבא בצורה נקייה ושימושית:\n\n${text}`,
        system_instruction:
          "אתה מומחה לסיכום וניתוח טקסטים בעברית. החזר JSON תקין בלבד בהתאם לסכמה המבוקשת.",
        generation_config: { thinking_level: "minimal" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              headline: {
                type: "string",
                description: "כותרת תמציתית בת משפט אחד.",
              },
              summary: {
                type: "string",
                description: "סיכום נקי בן 2-4 משפטים.",
              },
              keyPoints: {
                type: "array",
                items: { type: "string" },
                description: "3-5 נקודות עיקריות קצרות.",
              },
              actionItems: {
                type: "array",
                items: { type: "string" },
                description: "צעדים מומלצים או משימות לביצוע (עד 4 פריטים, או רשימה ריקה אם אין).",
              },
            },
            required: ["headline", "summary", "keyPoints", "actionItems"],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || "{}");
      res.json({
        headline: typeof parsed.headline === "string" ? parsed.headline : "",
        summary: typeof parsed.summary === "string" ? parsed.summary : "",
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
        actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
      });
      return;
    }

    if (action === "code") {
      const taskMap: Record<string, string> = {
        explain: "הסבר בצורה ברורה ומסודרת מה הקוד עושה ואיך הוא עובד.",
        review: "בצע סקירת קוד, מצא באגים או נקודות תורפה והצע גרסה משופרת.",
        refactor: "שכתב את הקוד כך שיהיה נקי, קריא, יעיל ומתוחזק יותר.",
      };
      const taskKey = typeof body.task === "string" ? body.task : "review";
      const taskLabel = taskMap[taskKey] || taskMap.review;

      const interaction = await ai.interactions.create({
        model: FAST_MODEL,
        input: `${taskLabel}\n\nקוד:\n${text}`,
        system_instruction:
          "אתה מהנדס תוכנה בכיר. ענה בעברית ברורה והחזר JSON תקין בלבד בהתאם לסכמה.",
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              summary: {
                type: "string",
                description: "הסבר קצר ומדויק בעברית.",
              },
              language: {
                type: "string",
                description: "שם שפת התכנות (למשל typescript, python, javascript).",
              },
              improvedCode: {
                type: "string",
                description: "גרסת הקוד המשופרת או דוגמה נקייה.",
              },
              notes: {
                type: "array",
                items: { type: "string" },
                description: "2-4 הערות חשובות או המלצות.",
              },
            },
            required: ["summary", "language", "improvedCode", "notes"],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || "{}");
      res.json({
        summary: typeof parsed.summary === "string" ? parsed.summary : "",
        language: typeof parsed.language === "string" ? parsed.language : "code",
        improvedCode: typeof parsed.improvedCode === "string" ? parsed.improvedCode : "",
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      });
      return;
    }

    res.status(400).json({ message: "פעולה לא נתמכת." });
  } catch (err) {
    console.error("[tool error]", err);
    const friendly = getFriendlyErrorMessage(err);
    res.status(friendly.status).json({ message: friendly.message });
  }
});

app.post("/api/create/html", async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const kind = typeof body.kind === "string" ? body.kind : "game";
  const previousHtml = typeof body.previousHtml === "string" ? body.previousHtml.trim() : "";
  const tweak = typeof body.tweak === "string" ? body.tweak.trim() : "";

  if (!prompt && !tweak) {
    res.status(400).json({ message: "ספר לי מה תרצה שניצור ונכין את זה יחד!" });
    return;
  }

  const kindLabelMap: Record<string, string> = {
    game: "משחק דפדפן כיפי, אינטראקטיבי, צבעוני ומלא באנימציות (עם ניקוד, צלילי Web Audio עדינים אופציונליים, מצב ניצחון/הפסד, וכפתור התחלה מחדש, תומך גם בעכבר/מקלדת וגם במגע)",
    website: "אתר / דף נחיתה מעוצב, נקי, רספונסיבי ומלא אנימציות עם אינטראקציות אמיתיות",
    quiz: "חידון טריוויה אינטראקטיבי ומהנה עם שאלות מעניינות, מד התקדמות, אנימציות תשובה נכונה/שגויה, סיכום ציון וכפתור לשחק שוב",
    flashcards: "מערכת כרטיסיות לימוד (Flashcards) עם אנימציית היפוך תלת-ממדית חלקה, מעבר בין כרטיסיות, מעקב ידע ואפשרות לערבב",
    tool: "כלי אינטראקטיבי / מחשבון שימושי עם עיצוב נקי, אנימציות חלקות וחישוב מיידי",
    other: "אפליקציית ווב אינטראקטיבית, יצירתית ומלאת אנימציות לפי בקשת המשתמש",
  };
  const kindDescription = kindLabelMap[kind] || kindLabelMap.other;

  const userTask = previousHtml && tweak
    ? `שדרג ועדכן את קוד ה-HTML הקיים בהתאם לבקשת השיפור של המשתמש.\n\nבקשת שיפור: ${tweak}\n\nהקוד הקיים:\n${previousHtml.slice(0, 28000)}`
    : `בנה ${kindDescription} בנושא/בקשה: "${prompt}".`;

  try {
    const interaction = await ai.interactions.create({
      model: FAST_MODEL,
      input: userTask,
      system_instruction: [
        "אתה מפתח ויוצר משחקים ואתרים יצירתי ומקצועי במיוחד.",
        "החזר JSON תקין בלבד בהתאם לסכמה.",
        "השדה html חייב להיות מסמך HTML5 מלא, עצמאי לחלוטין (כולל <!DOCTYPE html>, <html lang=\"he\" dir=\"rtl\">, <style> ו-<script> בתוך הקובץ), ללא שום ספריות חיצוניות או קישורי CDN.",
        "הקפד על עיצוב מודרני, אנימציות CSS חלקות, ניגודיות גבוהה, טקסטים מלאים בעברית, ופונקציונליות מלאה שעובדת מיד בפתיחה בלי שגיאות JavaScript.",
        "השתמש במשחקים בגודל מותאם לחלון (min-height: 100vh) עם מרכז ברור ואפשרות לשחק גם עם מקלדת וגם עם לחיצה/מגע.",
      ].join(" "),
      generation_config: { thinking_level: "minimal" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string", description: "שם קצר וכיפי ליצירה בעברית." },
            description: { type: "string", description: "משפט חם ונחמד בעברית שמסביר מה יצרנו ואיך משחקים/משתמשים." },
            html: { type: "string", description: "מסמך HTML5 מלא ועצמאי כולל CSS ו-JS." },
          },
          required: ["title", "description", "html"],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || "{}");
    const html = typeof parsed.html === "string" ? parsed.html.trim() : "";
    if (!html) {
      throw new Error("לא התקבל קוד תקין מהמודל.");
    }
    res.json({
      title: typeof parsed.title === "string" ? parsed.title : "היצירה החדשה שלך",
      description: typeof parsed.description === "string" ? parsed.description : "מוכן לשימוש! תהנה.",
      html,
    });
  } catch (err) {
    console.error("[create/html error]", err);
    const friendly = getFriendlyErrorMessage(err);
    res.status(friendly.status).json({ message: friendly.message });
  }
});

app.post("/api/create/slides", async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const topic = typeof body.topic === "string" ? body.topic.trim() : "";
  const rawCount = typeof body.slideCount === "number" ? body.slideCount : 6;
  const slideCount = Math.min(Math.max(Math.round(rawCount), 4), 10);
  const rawTheme = typeof body.theme === "string" ? body.theme : "mono";
  const theme =
    rawTheme === "dark" || rawTheme === "silver" || rawTheme === "contrast"
      ? rawTheme
      : "mono";

  if (!topic) {
    res.status(400).json({ message: "כתוב לי על איזה נושא תרצה שנכין מצגת!" });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: FAST_MODEL,
      input: `בנה מצגת מרתקת, ברורה ואיכותית בעברית בת ${slideCount} שקופיות בדיוק על הנושא: "${topic}".
השקופית הראשונה תהיה layout="cover", השקופית האחרונה layout="closing", וביניהן שלב שקופיות מסוג "points" ו-"stat" (עם נתון מרשים קצר ב-highlightStat כשמתאים).`,
      system_instruction:
        "אתה מומחה לבניית מצגות מרתקות, נקיות ומעוררות השראה בעברית. החזר JSON תקין בלבד בהתאם לסכמה. שמור על טקסטים קצרים, חדים ונוחים לקריאה על שקופית.",
      generation_config: { thinking_level: "minimal" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            deckTitle: { type: "string", description: "כותרת ראשית קליטה למצגת." },
            subtitle: { type: "string", description: "כותרת משנה קצרה ומעניינת." },
            slides: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  kicker: { type: "string", description: "תווית קצרצרה בת 1-2 מילים." },
                  title: { type: "string", description: "כותרת השקופית." },
                  body: { type: "string", description: "פסקה קצרה של 1-2 משפטים." },
                  bullets: {
                    type: "array",
                    items: { type: "string" },
                    description: "2-4 נקודות קצרות וברורות.",
                  },
                  highlightStat: {
                    type: "string",
                    description: "נתון בולט קצר (למשל '85%', '1969', 'x3') או מחרוזת ריקה.",
                  },
                  layout: {
                    type: "string",
                    description: "אחד מהערכים: cover, points, stat, closing.",
                  },
                },
                required: ["kicker", "title", "body", "bullets", "highlightStat", "layout"],
              },
            },
          },
          required: ["deckTitle", "subtitle", "slides"],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || "{}");
    const slides = Array.isArray(parsed.slides)
      ? parsed.slides.map((s: Record<string, unknown>, i: number, arr: unknown[]) => ({
          kicker: typeof s?.kicker === "string" ? s.kicker : "",
          title: typeof s?.title === "string" ? s.title : `שקופית ${i + 1}`,
          body: typeof s?.body === "string" ? s.body : "",
          bullets: Array.isArray(s?.bullets) ? s.bullets.map(String) : [],
          highlightStat: typeof s?.highlightStat === "string" ? s.highlightStat : "",
          layout:
            i === 0
              ? "cover"
              : i === arr.length - 1
                ? "closing"
                : s?.layout === "stat"
                  ? "stat"
                  : "points",
        }))
      : [];

    res.json({
      deckTitle: typeof parsed.deckTitle === "string" ? parsed.deckTitle : topic,
      subtitle: typeof parsed.subtitle === "string" ? parsed.subtitle : "",
      theme,
      slides,
    });
  } catch (err) {
    console.error("[create/slides error]", err);
    const friendly = getFriendlyErrorMessage(err);
    res.status(friendly.status).json({ message: friendly.message });
  }
});

app.post("/api/create/video", async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const aspect = body.aspect === "9:16" ? "9:16" : "16:9";
  const rawDur = typeof body.durationSec === "number" ? body.durationSec : 8;
  const durationSec = Math.min(Math.max(Math.round(rawDur), 4), 20);
  const previousHtml = typeof body.previousHtml === "string" ? body.previousHtml.trim() : "";
  const tweak = typeof body.tweak === "string" ? body.tweak.trim() : "";

  if (!prompt && !tweak) {
    res.status(400).json({ message: "תאר לי איזה וידאו או אדיט תרצה שניצור!" });
    return;
  }

  const width = aspect === "9:16" ? 540 : 960;
  const height = aspect === "9:16" ? 960 : 540;

  const userTask =
    previousHtml && tweak
      ? `שדרג את סצנת הווידאו/האדיט ב-Canvas לפי הבקשה: "${tweak}". שמור על כפתורי השליטה וההקלטה ל-WebM.\n\nקוד קודם:\n${previousHtml.slice(0, 28000)}`
      : `צור סצנת וידאו מונפש / אדיט קולנועי ב-HTML5 Canvas בגודל לוגי ${width}x${height} (${aspect}) באורך לולאה של ${durationSec} שניות בנושא: "${prompt}".
חייב לכלול:
1. אלמנט <canvas id="stage" width="${width}" height="${height}"> עם אנימציה חלקה ב-60fps (requestAnimationFrame) המבוססת על ציר זמן לולאתי (t = 0..${durationSec}s).
2. לפחות 3 סצנות/ביטים מתחלפים עם טקסט טיפוגרפי קינטי בעברית, מעברי זום/פייד/סריקה/חלקיקים/גלים דינמיים.
3. מומלץ עיצוב שחור-לבן מונוכרומטי דרמטי וקולנועי (אלא אם המשתמש ביקש במפורש צבעים).
4. סרגל שליטה מינימלי בתחתית המסך עם: כפתור ניגון/השהייה, הפעלה מחדש, סרגל התקדמות, וכפתור "הורד וידאו (WEBM)" שמשתמש ב-canvas.captureStream(30) + MediaRecorder להקלטת ${durationSec} שניות והורדת קובץ .webm אמיתי!
5. הכל בתוך מסמך HTML5 עצמאי אחד ללא ספריות חיצוניות או CDN.`;

  try {
    const interaction = await ai.interactions.create({
      model: FAST_MODEL,
      input: userTask,
      system_instruction: [
        "אתה עורך וידאו ויוצר מושן-גרפיקס מדהים.",
        "החזר JSON תקין בלבד בהתאם לסכמה.",
        "השדה html חייב להיות מסמך HTML5 מלא ועצמאי לחלוטין (כולל <!DOCTYPE html>, <html lang=\"he\" dir=\"rtl\">, <style> ו-<script>), ללא ספריות חיצוניות, שעובד חלק מיד בלי שגיאות JS.",
        "הקפד על התאמה רספונסיבית של ה-canvas כך שייכנס במלואו למסך עם object-fit: contain ורקע שחור נקי.",
      ].join(" "),
      generation_config: { thinking_level: "minimal" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string", description: "שם קצר לאדיט/וידאו בעברית." },
            description: { type: "string", description: "משפט חברותי קצר שמסביר מה רואים באדיט." },
            html: { type: "string", description: "מסמך HTML5 מלא עם Canvas אנימציית וידאו והקלטת WebM." },
          },
          required: ["title", "description", "html"],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || "{}");
    const html = typeof parsed.html === "string" ? parsed.html.trim() : "";
    if (!html) {
      throw new Error("לא התקבל קוד וידאו תקין.");
    }
    res.json({
      title: typeof parsed.title === "string" ? parsed.title : "הווידאו החדש שלך",
      description: typeof parsed.description === "string" ? parsed.description : "אפשר לנגן ולהוריד כקובץ וידאו.",
      html,
    });
  } catch (err) {
    console.error("[create/video error]", err);
    const friendly = getFriendlyErrorMessage(err);
    res.status(friendly.status).json({ message: friendly.message });
  }
});

app.post("/api/create/edit-preset", async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";

  if (!prompt) {
    res.status(400).json({ message: "תאר לי איזה סגנון עריכה בא לך!" });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: FAST_MODEL,
      input: `המר את בקשת העריכה הבאה לפרמטרים מדויקים של עורך וידאו ותמונה:\n"${prompt}"`,
      system_instruction:
        "אתה עורך צבע ווידאו מקצועי. החזר JSON תקין בלבד עם ערכי פילטר הגיוניים וכותרת אדיט קצרה בעברית.",
      generation_config: { thinking_level: "minimal" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            name: { type: "string", description: "שם קצר ללוק העריכה בעברית." },
            note: { type: "string", description: "משפט חברותי קצר שמסביר את האווירה שיצרנו." },
            grayscale: { type: "number", description: "0 עד 100" },
            contrast: { type: "number", description: "50 עד 200 (100 רגיל)" },
            brightness: { type: "number", description: "50 עד 160 (100 רגיל)" },
            saturate: { type: "number", description: "0 עד 200 (100 רגיל)" },
            sepia: { type: "number", description: "0 עד 100" },
            blur: { type: "number", description: "0 עד 8" },
            vignette: { type: "number", description: "0 עד 100" },
            speed: { type: "number", description: "0.5 עד 2 (1 רגיל)" },
            zoom: { type: "number", description: "1 עד 1.35 (1 רגיל)" },
            overlayTitle: { type: "string", description: "כותרת קצרה שתופיע על הווידאו/תמונה או מחרוזת ריקה." },
            overlaySubtitle: { type: "string", description: "כותרת משנה קצרה או מחרוזת ריקה." },
          },
          required: [
            "name",
            "note",
            "grayscale",
            "contrast",
            "brightness",
            "saturate",
            "sepia",
            "blur",
            "vignette",
            "speed",
            "zoom",
            "overlayTitle",
            "overlaySubtitle",
          ],
        },
      },
    });

    const p = JSON.parse(interaction.output_text?.trim() || "{}");
    const clamp = (v: unknown, min: number, max: number, fallback: number) =>
      typeof v === "number" && Number.isFinite(v) ? Math.min(Math.max(v, min), max) : fallback;

    res.json({
      name: typeof p.name === "string" ? p.name : "עריכה מותאמת",
      note: typeof p.note === "string" ? p.note : "החלתי את העריכה שביקשת!",
      grayscale: clamp(p.grayscale, 0, 100, 100),
      contrast: clamp(p.contrast, 50, 200, 120),
      brightness: clamp(p.brightness, 50, 160, 100),
      saturate: clamp(p.saturate, 0, 200, 0),
      sepia: clamp(p.sepia, 0, 100, 0),
      blur: clamp(p.blur, 0, 8, 0),
      vignette: clamp(p.vignette, 0, 100, 35),
      speed: clamp(p.speed, 0.5, 2, 1),
      zoom: clamp(p.zoom, 1, 1.35, 1),
      overlayTitle: typeof p.overlayTitle === "string" ? p.overlayTitle : "",
      overlaySubtitle: typeof p.overlaySubtitle === "string" ? p.overlaySubtitle : "",
    });
  } catch (err) {
    console.error("[create/edit-preset error]", err);
    const friendly = getFriendlyErrorMessage(err);
    res.status(friendly.status).json({ message: friendly.message });
  }
});

async function start() {
  const isProd = process.env.NODE_ENV === "production";
  const distDir = path.resolve(__dirname, "dist");

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

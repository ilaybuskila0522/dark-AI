import type {
  CodeTask,
  CodeToolResult,
  CreationKind,
  ImageAttachmentData,
  RewriteResult,
  RewriteTone,
  SlideItem,
  SlideTheme,
  SummarizeResult,
  VideoEditPreset,
  WorkspaceView,
} from "../types.ts";
import {
  RATE_LIMIT_MESSAGE,
  consumeAiRequest,
  hasRemainingRequests,
  refundAiRequest,
} from "./usage.ts";

function reserveAiQuota(): void {
  if (!hasRemainingRequests()) {
    throw new Error(RATE_LIMIT_MESSAGE);
  }
  consumeAiRequest();
}

async function fetchWithQuota(
  url: string,
  init: RequestInit,
  fallbackError: string,
): Promise<Response> {
  reserveAiQuota();
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (err) {
    refundAiRequest();
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new Error("לא הצלחנו להתחבר לשרת. בדוק את החיבור ונסה שוב.");
  }

  if (response.status >= 500) {
    refundAiRequest();
  }

  if (!response.ok) {
    let errorMsg = fallbackError;
    try {
      const data = await response.json();
      if (data?.message) errorMsg = data.message;
    } catch {
      // Keep fallback message
    }
    throw new Error(errorMsg);
  }

  return response;
}

interface StreamChatParams {
  message: string;
  mode: WorkspaceView;
  deepThinking: boolean;
  previousInteractionId?: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  attachment?: ImageAttachmentData | null;
  signal: AbortSignal;
  onMeta?: (interactionId: string) => void;
  onDelta: (text: string) => void;
}

export async function streamChat(params: StreamChatParams): Promise<{ interactionId: string }> {
  const response = await fetchWithQuota(
    "/api/chat/stream",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: params.signal,
      body: JSON.stringify({
        message: params.message,
        mode: params.mode,
        deepThinking: params.deepThinking,
        previousInteractionId: params.previousInteractionId,
        history: params.history,
        attachment: params.attachment
          ? {
              mimeType: params.attachment.mimeType,
              data: params.attachment.data,
            }
          : undefined,
      }),
    },
    "אירעה שגיאה בחיבור לשרת.",
  );

  if (!response.body) {
    throw new Error("לא התקבל זרם תשובה מהשרת.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let interactionId = "";

  const processEventBlock = (block: string) => {
    const lines = block.split("\n");
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(dataLines.join("\n"));
    } catch {
      return;
    }

    if (eventName === "meta" && typeof payload.interactionId === "string") {
      interactionId = payload.interactionId;
      params.onMeta?.(interactionId);
    } else if (eventName === "delta" && typeof payload.text === "string") {
      params.onDelta(payload.text);
    } else if (eventName === "done" && typeof payload.interactionId === "string") {
      interactionId = payload.interactionId;
    } else if (eventName === "error") {
      throw new Error(
        typeof payload.message === "string"
          ? payload.message
          : "אירעה שגיאה בעת הפקת התשובה.",
      );
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf("\n\n");
    while (sepIndex !== -1) {
      const block = buffer.slice(0, sepIndex).trim();
      buffer = buffer.slice(sepIndex + 2);
      if (block) processEventBlock(block);
      sepIndex = buffer.indexOf("\n\n");
    }
  }

  if (buffer.trim()) {
    processEventBlock(buffer.trim());
  }

  return { interactionId };
}

export async function runRewriteTool(text: string, tone: RewriteTone): Promise<RewriteResult> {
  const response = await fetchWithQuota(
    "/api/tool",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rewrite", text, tone }),
    },
    "לא ניתן היה לשכתב את הטקסט.",
  );
  return (await response.json()) as RewriteResult;
}

export async function runSummarizeTool(text: string): Promise<SummarizeResult> {
  const response = await fetchWithQuota(
    "/api/tool",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "summarize", text }),
    },
    "לא ניתן היה לסכם את הטקסט.",
  );
  return (await response.json()) as SummarizeResult;
}

export async function runCodeTool(code: string, task: CodeTask): Promise<CodeToolResult> {
  const response = await fetchWithQuota(
    "/api/tool",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "code", text: code, task }),
    },
    "לא ניתן היה לנתח את הקוד.",
  );
  return (await response.json()) as CodeToolResult;
}

export async function generateInteractiveCreation(params: {
  prompt: string;
  kind: CreationKind;
  previousHtml?: string;
  tweak?: string;
}): Promise<{ title: string; description: string; html: string }> {
  const response = await fetchWithQuota(
    "/api/create/html",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    },
    "לא הצלחנו לבנות את היצירה הפעם. נסה שוב!",
  );
  return (await response.json()) as { title: string; description: string; html: string };
}

export async function generateSlideDeck(params: {
  topic: string;
  slideCount: number;
  theme: SlideTheme;
}): Promise<{ deckTitle: string; subtitle: string; theme: SlideTheme; slides: SlideItem[] }> {
  const response = await fetchWithQuota(
    "/api/create/slides",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    },
    "לא הצלחנו להכין את המצגת הפעם. נסה שוב!",
  );
  return (await response.json()) as {
    deckTitle: string;
    subtitle: string;
    theme: SlideTheme;
    slides: SlideItem[];
  };
}

export async function generateVideoScene(params: {
  prompt: string;
  aspect: "16:9" | "9:16";
  durationSec: number;
  previousHtml?: string;
  tweak?: string;
}): Promise<{ title: string; description: string; html: string }> {
  const response = await fetchWithQuota(
    "/api/create/video",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    },
    "לא הצלחנו להכין את הווידאו הפעם. נסה שוב!",
  );
  return (await response.json()) as { title: string; description: string; html: string };
}

export async function generateEditPreset(prompt: string): Promise<VideoEditPreset> {
  const response = await fetchWithQuota(
    "/api/create/edit-preset",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    },
    "לא הצלחנו להכין את פרופיל העריכה. נסה שוב!",
  );
  return (await response.json()) as VideoEditPreset;
}

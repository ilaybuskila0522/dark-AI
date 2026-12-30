/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from "react";
import { Menu, PanelRightOpen, Plus } from "lucide-react";
import type {
  ChatMessage,
  Conversation,
  ImageAttachmentData,
} from "./types.ts";
import { streamChat } from "./lib/api.ts";
import {
  loadConversations,
  loadTheme,
  saveConversations,
  saveTheme,
} from "./lib/storage.ts";
import {
  DAILY_LIMIT_SECONDS,
  DAILY_REQUEST_LIMIT,
  USAGE_UPDATED_EVENT,
  formatTimeUntilMidnight,
  getTodayKey,
  loadDailyRequestsUsed,
  loadDailyUsageSeconds,
  saveDailyUsageSeconds,
} from "./lib/usage.ts";
import { ChatWorkspace } from "./components/ChatWorkspace.tsx";
import { HistorySidebar } from "./components/HistorySidebar.tsx";
import { LegalFooter } from "./components/LegalFooter.tsx";

function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function deriveTitle(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "שיחה עם תמונה";
  return clean.length > 44 ? `${clean.slice(0, 44)}...` : clean;
}

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => loadTheme());
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [deepThinking, setDeepThinking] = useState(false);
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [secondsUsedToday, setSecondsUsedToday] = useState<number>(() =>
    loadDailyUsageSeconds(),
  );
  const [requestsUsedToday, setRequestsUsedToday] = useState<number>(() =>
    loadDailyRequestsUsed(),
  );
  const [isStreaming, setIsStreaming] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const secondsUsedRef = useRef(secondsUsedToday);
  const dateKeyRef = useRef(getTodayKey());

  const remainingSeconds = Math.max(0, DAILY_LIMIT_SECONDS - secondsUsedToday);
  const remainingRequests = Math.max(0, DAILY_REQUEST_LIMIT - requestsUsedToday);
  const limitReached = remainingSeconds <= 0;

  useEffect(() => {
    secondsUsedRef.current = secondsUsedToday;
  }, [secondsUsedToday]);

  // Keep daily AI request count synchronized across all tools and tabs
  useEffect(() => {
    const syncUsage = () => {
      setRequestsUsedToday(loadDailyRequestsUsed());
      setSecondsUsedToday(loadDailyUsageSeconds());
    };
    window.addEventListener(USAGE_UPDATED_EVENT, syncUsage);
    window.addEventListener("storage", syncUsage);
    return () => {
      window.removeEventListener(USAGE_UPDATED_EVENT, syncUsage);
      window.removeEventListener("storage", syncUsage);
    };
  }, []);

  // Daily 1-hour active usage tracker
  useEffect(() => {
    const persist = () => saveDailyUsageSeconds(secondsUsedRef.current);

    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;

      const currentDateKey = getTodayKey();
      if (currentDateKey !== dateKeyRef.current) {
        dateKeyRef.current = currentDateKey;
        secondsUsedRef.current = 0;
        setSecondsUsedToday(0);
        setRequestsUsedToday(0);
        saveDailyUsageSeconds(0);
        return;
      }

      if (secondsUsedRef.current >= DAILY_LIMIT_SECONDS) {
        return;
      }

      const nextUsed = Math.min(secondsUsedRef.current + 1, DAILY_LIMIT_SECONDS);
      secondsUsedRef.current = nextUsed;
      setSecondsUsedToday(nextUsed);

      if (nextUsed % 5 === 0 || nextUsed >= DAILY_LIMIT_SECONDS) {
        saveDailyUsageSeconds(nextUsed);
      }

      if (nextUsed >= DAILY_LIMIT_SECONDS) {
        handleStopStreaming();
      }
    }, 1000);

    window.addEventListener("beforeunload", persist);
    window.addEventListener("visibilitychange", persist);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("beforeunload", persist);
      window.removeEventListener("visibilitychange", persist);
      persist();
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  const activeConversation = conversations.find((c) => c.id === activeId) || null;
  const activeMessages = activeConversation?.messages || [];

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const handleNewChat = () => {
    handleStopStreaming();
    setActiveId(null);
  };

  const runAssistantTurn = async (params: {
    conversationId: string;
    promptText: string;
    history: Array<{ role: "user" | "assistant"; content: string }>;
    previousInteractionId?: string;
    attachment?: ImageAttachmentData | null;
    assistantMsgId: string;
  }) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    try {
      const { interactionId } = await streamChat({
        message: params.promptText,
        mode: "chat",
        deepThinking,
        previousInteractionId: params.previousInteractionId,
        history: params.history,
        attachment: params.attachment,
        signal: controller.signal,
        onMeta: (id) => {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === params.conversationId ? { ...c, lastInteractionId: id } : c,
            ),
          );
        },
        onDelta: (chunk) => {
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== params.conversationId) return c;
              return {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) =>
                  m.id === params.assistantMsgId
                    ? { ...m, content: m.content + chunk }
                    : m,
                ),
              };
            }),
          );
        },
      });

      if (interactionId) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === params.conversationId ? { ...c, lastInteractionId: interactionId } : c,
          ),
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      const message =
        err instanceof Error ? err.message : "אירעה שגיאה בעת קבלת התשובה.";
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== params.conversationId) return c;
          return {
            ...c,
            messages: c.messages.map((m) =>
              m.id === params.assistantMsgId ? { ...m, error: message } : m,
            ),
          };
        }),
      );
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleSendMessage = (text: string, attachment?: ImageAttachmentData | null) => {
    if (limitReached || remainingRequests <= 0) return;
    if ((!text.trim() && !attachment) || isStreaming) return;

    const userMsg: ChatMessage = {
      id: createId(),
      role: "user",
      content: text,
      createdAt: Date.now(),
      ...(attachment
        ? {
            attachmentPreview: {
              mimeType: attachment.mimeType,
              previewUrl: attachment.previewUrl,
              fileName: attachment.fileName,
            },
          }
        : {}),
    };

    const assistantMsgId = createId();
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      createdAt: Date.now(),
    };

    let targetConversationId = activeId;
    let priorHistory: Array<{ role: "user" | "assistant"; content: string }> = [];
    let prevInteractionId: string | undefined;

    if (!targetConversationId || !activeConversation) {
      const newConvId = createId();
      const newConv: Conversation = {
        id: newConvId,
        title: deriveTitle(text),
        messages: [userMsg, assistantMsg],
        updatedAt: Date.now(),
        mode: "chat",
      };
      targetConversationId = newConvId;
      setActiveId(newConvId);
      setConversations((prev) => [newConv, ...prev]);
    } else {
      priorHistory = activeConversation.messages
        .filter((m) => !m.error && m.content)
        .map((m) => ({ role: m.role, content: m.content }));
      prevInteractionId = activeConversation.lastInteractionId;

      setConversations((prev) =>
        prev
          .map((c) =>
            c.id === targetConversationId
              ? {
                  ...c,
                  updatedAt: Date.now(),
                  messages: [...c.messages, userMsg, assistantMsg],
                }
              : c,
          )
          .sort((a, b) => b.updatedAt - a.updatedAt),
      );
    }

    void runAssistantTurn({
      conversationId: targetConversationId,
      promptText: text,
      history: priorHistory,
      previousInteractionId: prevInteractionId,
      attachment,
      assistantMsgId,
    });
  };

  const handleRegenerate = (assistantMessageId: string) => {
    if (!activeConversation || isStreaming || remainingRequests <= 0 || limitReached) return;
    const msgIdx = activeConversation.messages.findIndex((m) => m.id === assistantMessageId);
    if (msgIdx <= 0) return;

    const userMsg = activeConversation.messages[msgIdx - 1];
    if (!userMsg || userMsg.role !== "user") return;

    const priorHistory = activeConversation.messages
      .slice(0, msgIdx - 1)
      .filter((m) => !m.error && m.content)
      .map((m) => ({ role: m.role, content: m.content }));

    const nextAssistantId = createId();
    const updatedMessages = [
      ...activeConversation.messages.slice(0, msgIdx),
      {
        id: nextAssistantId,
        role: "assistant" as const,
        content: "",
        createdAt: Date.now(),
      },
    ];

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              updatedAt: Date.now(),
              lastInteractionId: undefined,
              messages: updatedMessages,
            }
          : c,
      ),
    );

    void runAssistantTurn({
      conversationId: activeConversation.id,
      promptText: userMsg.content,
      history: priorHistory,
      assistantMsgId: nextAssistantId,
    });
  };

  const handleDeleteConversation = (id: string) => {
    if (id === activeId) {
      handleStopStreaming();
      setActiveId(null);
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div className="relative h-[100dvh] flex flex-col bg-white text-black dark:bg-black dark:text-white overflow-hidden overflow-x-hidden">
      {/* Pure monochrome animated backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0" aria-hidden="true">
        <div className="ambient-grid absolute inset-0" />
        <div className="ambient-scan" />
        <div className="mono-glow-a absolute -top-36 -end-24 h-[460px] w-[460px] rounded-full bg-black dark:bg-white blur-[120px]" />
        <div className="mono-glow-b absolute bottom-[-150px] start-[14%] h-[480px] w-[480px] rounded-full bg-black dark:bg-white blur-[130px]" />
      </div>

      {/* Compact mobile-only header */}
      <header className="relative z-10 lg:hidden shrink-0 h-14 px-3 border-b border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-black/95 backdrop-blur-md flex items-center justify-between gap-3 pt-[env(safe-area-inset-top)]">
        <button
          type="button"
          onClick={() => setMobileHistoryOpen(true)}
          className="h-11 w-11 rounded-xl inline-flex items-center justify-center text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 active:scale-90 transition-all cursor-pointer"
          aria-label="פתח היסטוריה"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={handleNewChat}
          className="font-display text-lg font-bold tracking-[0.1em] brand-gradient px-3 py-2 cursor-pointer active:scale-95 transition-transform"
        >
          DRAK
        </button>

        <button
          type="button"
          onClick={handleNewChat}
          className="btn-shine h-10 w-10 rounded-xl bg-black text-white dark:bg-white dark:text-black inline-flex items-center justify-center cursor-pointer"
          aria-label="שיחה חדשה"
        >
          <Plus className="w-4 h-4" />
        </button>
      </header>

      <div className="relative z-10 flex-1 min-h-0 flex overflow-hidden">
        <HistorySidebar
          conversations={conversations}
          activeId={activeId}
          remainingSeconds={remainingSeconds}
          remainingRequests={remainingRequests}
          desktopVisible={sidebarVisible}
          mobileOpen={mobileHistoryOpen}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
          onCloseMobile={() => setMobileHistoryOpen(false)}
          onCollapseDesktop={() => setSidebarVisible(false)}
          onSelectConversation={(id) => {
            handleStopStreaming();
            setActiveId(id);
          }}
          onNewChat={handleNewChat}
          onDeleteConversation={handleDeleteConversation}
        />

        {!sidebarVisible && (
          <button
            type="button"
            onClick={() => setSidebarVisible(true)}
            className="hidden lg:inline-flex animate-pop fixed top-4 start-4 z-30 h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-black/95 backdrop-blur-sm items-center gap-2 text-xs font-medium text-black dark:text-white hover:border-black dark:hover:border-white active:scale-95 transition-all cursor-pointer"
            aria-label="פתח היסטוריה"
          >
            <PanelRightOpen className="w-4 h-4" />
            <span>DRAK</span>
          </button>
        )}

        <main className="flex-1 min-w-0 min-h-0 flex flex-col">
          <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
            <div key={`chat-${activeId || "empty"}`} className="animate-view flex-1 min-h-0 flex flex-col">
              <ChatWorkspace
                messages={activeMessages}
                isStreaming={isStreaming}
                deepThinking={deepThinking}
                remainingRequests={remainingRequests}
                onToggleDeepThinking={() => setDeepThinking((prev) => !prev)}
                onSend={handleSendMessage}
                onStop={handleStopStreaming}
                onRegenerate={handleRegenerate}
              />
            </div>
          </div>

          <LegalFooter />
        </main>
      </div>

      {limitReached && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="מגבלת שימוש יומית"
        >
          <div className="animate-fade-in absolute inset-0 bg-black/65 backdrop-blur-sm" />
          <div className="animate-zoom-modal relative w-full max-w-md rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#050505] p-7 text-center shadow-2xl space-y-3">
            <div className="font-display text-sm font-bold tracking-[0.14em] text-neutral-400">
              DRAK
            </div>
            <h2 className="text-xl font-bold text-black dark:text-white">
              הגעת למגבלה היומית
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              ניצלת את השעה היומית להיום. תוכל לחזור ולהמשיך בעוד{" "}
              <span className="font-semibold text-black dark:text-white">
                {formatTimeUntilMidnight()}
              </span>
              .
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

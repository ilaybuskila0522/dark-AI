import { useMemo, useState } from "react";
import {
  Clock,
  Moon,
  PanelRightClose,
  Plus,
  Search,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import type { Conversation } from "../types.ts";
import { formatRelativeDate } from "../lib/storage.ts";
import { DAILY_LIMIT_SECONDS, DAILY_REQUEST_LIMIT, formatRemainingTime } from "../lib/usage.ts";

interface HistorySidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  remainingSeconds: number;
  remainingRequests: number;
  desktopVisible: boolean;
  mobileOpen: boolean;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onCloseMobile: () => void;
  onCollapseDesktop: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
}

interface GroupedConversations {
  label: string;
  items: Conversation[];
}

function groupByDate(conversations: Conversation[]): GroupedConversations[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;

  const today: Conversation[] = [];
  const yesterday: Conversation[] = [];
  const week: Conversation[] = [];
  const older: Conversation[] = [];

  for (const conv of conversations) {
    const ts = conv.updatedAt || 0;
    if (ts >= startOfToday) today.push(conv);
    else if (ts >= startOfYesterday) yesterday.push(conv);
    else if (ts >= startOfWeek) week.push(conv);
    else older.push(conv);
  }

  return [
    { label: "היום", items: today },
    { label: "אתמול", items: yesterday },
    { label: "השבוע", items: week },
    { label: "קודם לכן", items: older },
  ].filter((g) => g.items.length > 0);
}

function SidebarContent({
  conversations,
  activeId,
  remainingSeconds,
  remainingRequests,
  theme,
  onToggleTheme,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onCloseAction,
  isMobile,
}: {
  conversations: Conversation[];
  activeId: string | null;
  remainingSeconds: number;
  remainingRequests: number;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  onCloseAction: () => void;
  isMobile: boolean;
}) {
  const [query, setQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const groups = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const filtered = trimmed
      ? conversations.filter(
          (c) =>
            c.title.toLowerCase().includes(trimmed) ||
            c.messages.some((m) => m.content.toLowerCase().includes(trimmed)),
        )
      : conversations;
    return groupByDate(filtered);
  }, [conversations, query]);

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#050505]">
      {/* Brand header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-2 animate-rise">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            if (isMobile) onCloseAction();
          }}
          className="font-display text-xl font-bold tracking-[0.08em] brand-gradient cursor-pointer hover:scale-[1.03] active:scale-95 transition-transform"
        >
          DRAK
        </button>

        <button
          type="button"
          onClick={onCloseAction}
          className="h-9 w-9 rounded-xl inline-flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 active:scale-90 transition-all cursor-pointer shrink-0"
          aria-label={isMobile ? "סגור תפריט" : "קפל סרגל צד"}
        >
          {isMobile ? <X className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
        </button>
      </div>

      {/* 1. New Chat */}
      <div className="px-4 pb-3 animate-rise" style={{ animationDelay: "50ms" }}>
        <button
          type="button"
          onClick={() => {
            onNewChat();
            if (isMobile) onCloseAction();
          }}
          className="btn-shine group w-full h-10 px-4 rounded-xl bg-black text-white dark:bg-white dark:text-black text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90" />
          <span>שיחה חדשה</span>
        </button>
      </div>

      {/* 2. Search */}
      <div className="px-4 pb-3 border-b border-neutral-200 dark:border-neutral-800 animate-rise" style={{ animationDelay: "100ms" }}>
        <div className="relative search-shell rounded-xl">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none transition-colors" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="חיפוש בשיחות..."
            aria-label="חיפוש בשיחות"
            className="w-full h-9 ps-9 pe-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 text-xs text-black dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-black dark:focus:ring-white transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="נקה חיפוש"
              className="absolute top-1/2 -translate-y-1/2 end-2.5 text-neutral-400 hover:text-black dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Full Conversation History */}
      <div className="px-4 pt-3 pb-1.5 flex items-center justify-between">
        <h2 className="text-[11px] font-semibold tracking-wide text-neutral-500 dark:text-neutral-400">
          היסטוריה
        </h2>
        {conversations.length > 0 && (
          <span className="text-[11px] font-mono tabular-nums text-neutral-400 animate-pop">
            {conversations.length}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
        {groups.length === 0 ? (
          <div className="py-10 px-4 text-center animate-rise">
            <p className="text-xs text-neutral-400 leading-relaxed">
              {conversations.length === 0
                ? "אין עדיין שיחות. התחל שיחה חדשה וכל ההיסטוריה תופיע כאן."
                : "לא נמצאו שיחות התואמות לחיפוש."}
            </p>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.label} className="space-y-1">
              <h3 className="px-2.5 text-[10.5px] font-medium text-neutral-400">
                {group.label}
              </h3>
              <ul className="space-y-0.5">
                {group.items.map((conv, idx) => {
                  const isActive = conv.id === activeId;
                  const isConfirming = confirmDeleteId === conv.id;

                  return (
                    <li
                      key={conv.id}
                      style={{ animationDelay: `${Math.min(idx * 35, 220)}ms` }}
                      className="animate-history-item group relative flex items-center gap-1"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectConversation(conv.id);
                          if (isMobile) onCloseAction();
                        }}
                        className={`nav-item-btn relative flex-1 min-w-0 text-start px-3 py-2.5 rounded-xl cursor-pointer ${
                          isActive
                            ? "bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white"
                            : "hover:bg-neutral-50 dark:hover:bg-neutral-900/60 text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white"
                        }`}
                      >
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="animate-active-bar absolute top-2 bottom-2 start-0 w-[2.5px] rounded-full bg-black dark:bg-white"
                          />
                        )}
                        <div className="text-[13px] font-medium truncate">{conv.title}</div>
                        <div className="mt-0.5 text-[10.5px] text-neutral-400">
                          {conv.messages.length} הודעות · {formatRelativeDate(conv.updatedAt)}
                        </div>
                      </button>

                      {isConfirming ? (
                        <div className="animate-pop flex items-center gap-1 pe-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteConversation(conv.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 rounded-lg bg-black text-white dark:bg-white dark:text-black text-[10.5px] font-medium cursor-pointer active:scale-95 transition-transform"
                          >
                            מחק
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1 py-1 text-[10.5px] text-neutral-500 hover:text-black dark:hover:text-white cursor-pointer"
                          >
                            לא
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(conv.id)}
                          className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-neutral-400 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-all active:scale-90 cursor-pointer shrink-0"
                          aria-label={`מחק שיחה ${conv.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>

      {/* Minimal daily limits & theme toggle */}
      <div className="px-3 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] border-t border-neutral-200 dark:border-neutral-800 space-y-2.5 text-xs text-neutral-500 dark:text-neutral-400">
        <div className="px-1.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span>בקשות AI היום</span>
            <span className="font-mono tabular-nums text-black dark:text-white font-medium">
              {remainingRequests} / {DAILY_REQUEST_LIMIT}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3 h-3" />
              <span>נותרו היום</span>
            </span>
            <span className="font-mono tabular-nums text-black dark:text-white font-medium">
              {formatRemainingTime(remainingSeconds)}
            </span>
          </div>
          <div className="h-1 w-full rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
            <div
              className="h-full bg-black dark:bg-white transition-all duration-500"
              style={{
                width: `${Math.min(100, Math.max(0, ((DAILY_LIMIT_SECONDS - remainingSeconds) / DAILY_LIMIT_SECONDS) * 100))}%`,
              }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-900 hover:text-black dark:hover:text-white transition-all active:scale-95 cursor-pointer"
          >
            {theme === "light" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{theme === "light" ? "שחור" : "לבן"}</span>
          </button>
          <span className="text-[11px] font-mono">DRAK</span>
        </div>
      </div>
    </div>
  );
}

export function HistorySidebar(props: HistorySidebarProps) {
  return (
    <>
      {props.desktopVisible && (
        <aside
          aria-label="היסטוריה וחיפוש"
          className="animate-drawer-rtl hidden lg:flex w-[264px] shrink-0 border-e border-neutral-200 dark:border-neutral-800 flex-col overflow-hidden"
        >
          <SidebarContent
            conversations={props.conversations}
            activeId={props.activeId}
            remainingSeconds={props.remainingSeconds}
            remainingRequests={props.remainingRequests}
            theme={props.theme}
            onToggleTheme={props.onToggleTheme}
            onSelectConversation={props.onSelectConversation}
            onNewChat={props.onNewChat}
            onDeleteConversation={props.onDeleteConversation}
            onCloseAction={props.onCollapseDesktop}
            isMobile={false}
          />
        </aside>
      )}

      {props.mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-start" role="dialog" aria-modal="true">
          <div
            className="animate-fade-in absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            onClick={props.onCloseMobile}
          />
          <aside className="animate-drawer-rtl relative w-[86%] max-w-[300px] h-[100dvh] border-e border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-2xl">
            <SidebarContent
              conversations={props.conversations}
              activeId={props.activeId}
              remainingSeconds={props.remainingSeconds}
              remainingRequests={props.remainingRequests}
              theme={props.theme}
              onToggleTheme={props.onToggleTheme}
              onSelectConversation={props.onSelectConversation}
              onNewChat={props.onNewChat}
              onDeleteConversation={props.onDeleteConversation}
              onCloseAction={props.onCloseMobile}
              isMobile={true}
            />
          </aside>
        </div>
      )}
    </>
  );
}
